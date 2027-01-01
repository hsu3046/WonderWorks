// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';

// Keep the floor irradiance in hall coordinates. One lookup for every path,
// including curved sections. No extra lights or camera-facing flares.
const width = 86,
  depth = 128,
  density = 16;
function spillStamp() {
  const c = document.createElement('canvas');
  c.width = c.height = 4 * density;
  const ctx = c.getContext('2d')!;
  const data = ctx.createImageData(c.width, c.height);
  for (let j = 0; j < c.height; j++) {
    for (let i = 0; i < c.width; i++) {
      const x = (i + 0.5) / density - 2;
      const z = (j + 0.5) / density - 2;
      // Integrate several points on the diffuser. A low, shielded source
      // lights the ground beside the rail, fading out along its ends.
      let power = 0;
      for (let k = -3; k <= 3; k++) {
        const r = Math.hypot(x, (z - k * 0.044) * 1.26);
        power += 0.65 * Math.exp(-r * 4.4) + 0.35 * Math.exp(-r * r * 2.45);
      }
      const idx = 4 * (j * c.width + i);
      data.data[idx] = Math.round((255 * power) / 7);
      data.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

// A rounded gunmetal bed, brushed brass bevel, rubber gasket, then the
// recessed opal diffuser. Consecutive rings share a single instanced mesh.
function fitting() {
  const p: number[] = [],
    tint: number[] = [],
    light: number[] = [],
    indices: number[] = [];
  const half = 0.143,
    segments = 10,
    count = 2 * (segments + 1);
  function ring(radius: number, y: number, color: number, emission = 0) {
    const base = p.length / 3;
    for (let i = 0; i < count; i++) {
      const end = i <= segments ? 1 : -1;
      const a = (Math.PI * (i % (segments + 1))) / segments;
      p.push(end * radius * Math.cos(a), y, end * (half + radius * Math.sin(a)));
      const paint = new T.Color(color).multiplyScalar(1 + 0.11 * end * Math.cos(a));
      tint.push(paint.r, paint.g, paint.b);
      light.push(emission);
      if (base) {
        const j = base + i,
          next = base + ((i + 1) % count);
        indices.push(j - count, j, next, j - count, next, next - count);
      }
    }
  }
  ring(0.06, 0.034, 0x121818);
  ring(0.058, 0.037, 0x382d23);
  ring(0.053, 0.04, 0xa07848);
  ring(0.05, 0.041, 0xd2a05d);
  ring(0.037, 0.041, 0x986d3c);
  ring(0.033, 0.039, 0x423026);
  ring(0.029, 0.038, 0x141b1c);
  ring(0.025, 0.0385, 0x413829, 0.15);
  ring(0.021, 0.039, 0xbdb2a0, 0.84);
  ring(0.014, 0.0396, 0xd5cbb6, 1);
  const center = p.length / 3;
  p.push(0, 0.0396, 0);
  const glass = new T.Color(0xe2daca);
  tint.push(glass.r, glass.g, glass.b);
  light.push(1);
  for (let i = 0; i < count; i++)
    indices.push(center, center - count + ((i + 1) % count), center - count + i);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
  g.setAttribute('lens', new T.Float32BufferAttribute(light, 1));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function markers(night: { value: number }) {
  const canvas = document.createElement('canvas');
  canvas.width = width * density;
  canvas.height = depth * density;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'lighter';
  const stamp = spillStamp();
  // The floor needs one linear intensity channel, shared by wood and sand.
  const pixels = new Uint8Array(canvas.width * canvas.height);
  const map = new T.DataTexture(pixels, canvas.width, canvas.height, T.RedFormat);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  const positions: T.Matrix4[] = [];
  const one = new T.Vector3(1, 1, 1);
  function place(mid: T.Vector3, rotation: T.Quaternion, angle: number) {
    positions.push(new T.Matrix4().compose(mid, rotation, one));
    ctx.setTransform(1, 0, 0, 1, (mid.x + width / 2) * density, (mid.z + depth / 2) * density);
    ctx.rotate(-angle);
    ctx.drawImage(stamp, -stamp.width / 2, -stamp.height / 2);
  }
  function build(scene: T.Scene) {
    const material = new T.MeshPhongMaterial({
      vertexColors: true,
      specular: 0x393127,
      shininess: 12,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.night = night;
      shader.vertexShader =
        'attribute float lens; varying float diffuser;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n diffuser = lens;');
      shader.fragmentShader =
        'varying float diffuser; uniform float night;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          outgoingLight += vec3(1.,.54,.19) * diffuser * (.025 + 2.15 * night * night);
          #include <opaque_fragment>`,
        );
    };
    const fixtures = new T.InstancedMesh(fitting(), material, positions.length);
    fixtures.name = 'Recessed path lights';
    fixtures.receiveShadow = true;
    positions.forEach((m, i) => fixtures.setMatrixAt(i, m));
    scene.add(fixtures);
    const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 0; i < pixels.length; i++) pixels[i] = rgba[i * 4];
    map.needsUpdate = true;
  }
  return { place, build, map };
}
