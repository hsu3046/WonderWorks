// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mesh, random, tex } from './runtime/studio';
import { plane, wash } from './city';
import { step, type Game, type Car } from './physics';

const lampOffset = 0.34,
  lampHeight = 0.515,
  lampFront = 0.935;

function body(police: boolean) {
  const parts: T.BufferGeometry[] = [];
  function panel(color: string, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
    const shape = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d).toNonIndexed();
    const colors = new T.BufferAttribute(new Float32Array(shape.attributes.position.count * 3), 3);
    const paint = new T.Color(color);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, paint.r, paint.g, paint.b);
    shape.setAttribute('color', colors);
    parts.push(shape.translate(x, y, z));
  }
  const paint = police ? '#385287' : '#ffc630',
    roof = police ? '#5672a4' : '#ffd455',
    rubber = '#101427';
  panel(rubber, 0, 0.24, 0, 1.02, 0.28, 1.91, 0.095);
  panel(paint, 0, 0.41, 0, 1.04, 0.39, 1.84, 0.105);
  panel('#17213a', 0, 0.63, -0.05, 0.9, 0.29, 1.11, 0.1);
  panel('#34405b', 0, 0.72, 0.39, 0.73, 0.08, 0.13);
  panel(roof, 0, 0.787, -0.08, 0.79, 0.11, 0.56, 0.05);
  panel(roof, 0, 0.607, 0.67, 0.72, 0.018, 0.34);
  panel(rubber, 0, 0.49, 0.918, 0.41, 0.1, 0.018);
  panel('#ffe4bc', 0, 0.37, -0.93, 0.19, 0.08, 0.035);
  for (const s of [-1, 1]) {
    for (const z of [-0.6, 0.6]) panel(rubber, s * 0.474, 0.225, z, 0.15, 0.34, 0.36);
    panel(paint, s * 0.51, 0.595, 0.21, 0.16, 0.09, 0.12);
    panel('#fff9de', s * lampOffset, lampHeight, lampFront - 0.035, 0.21, 0.17, 0.075);
    panel('#ff3930', s * 0.34, 0.51, -0.9, 0.23, 0.16, 0.093);
    if (police) panel('#cad2e2', s * 0.512, 0.435, 0, 0.042, 0.26, 0.62);
  }
  if (police) panel(rubber, 0, 0.87, 0, 0.84, 0.1, 0.19);
  else panel('#452835', 0, 0.64, -0.79, 0.87, 0.065, 0.087);
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}

export function fleet(scene: T.Scene, light: T.Texture) {
  const width = 5.55,
    reach = 5.2;
  // Drop from the lenses onto the snow so the beams stay aligned even in a side view.
  const footprint = new T.PlaneGeometry(width, reach, 1, 12);
  const positions = footprint.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const distance = reach / 2 - positions.getY(i);
    positions.setZ(i, Math.max(0.038, lampHeight - distance * 0.52));
  }
  const beam = tex(192, 256, (c) => {
    const pixels = c.createImageData(192, 256);
    for (let y = 0; y < 256; y++) {
      const t = y / 255;
      const axis = lampOffset + 0.12 * t;
      const spread = 0.18 + 1.62 * t;
      for (let x = 0; x < 192; x++) {
        const u = ((x + 0.5) / 192 - 0.5) * width;
        const left = Math.exp(-2 * ((u + axis) / spread) ** 2);
        const right = Math.exp(-2 * ((u - axis) / spread) ** 2);
        // Blend the two lobes without doubling the brightness where they meet.
        const alpha = (left + right - left * right) * (1 - t * t) ** 2;
        pixels.data.set([221, 231, 255, Math.round(221 * alpha)], (y * 192 + x) * 4);
      }
    }
    c.putImageData(pixels, 0, 0);
  });
  const paint = new T.MeshLambertMaterial({ vertexColors: true });
  const models = [body(false), body(true)];
  const shadow = wash(light, '#080d22', 1, false),
    tail = wash(light, '#ff3922', 0.6);
  const flash = new T.BoxGeometry(0.34, 0.115, 0.165);
  const colors = ['#ff2840', '#326cff'];
  const vehicles = Array.from({ length: 11 }, (_, id) => {
    const root = new T.Group();
    scene.add(root);
    const shell = mesh(root, models[id ? 1 : 0], paint);
    plane(root, shadow, 0.02, 0.032, -0.1, 2.55, 3.94).renderOrder = 4;
    const headlights = mesh(
      root,
      footprint,
      wash(beam, '#ffffff', id ? 0.32 : 1),
      0,
      0,
      lampFront + reach / 2,
    );
    headlights.rotation.x = -Math.PI / 2;
    headlights.renderOrder = 5;
    for (const s of [-1, 1]) plane(root, tail, s * 0.34, 0.54, -1, 0.74, 0.92).renderOrder = 6;
    const flames = plane(root, wash(light, '#70dfff'), 0, 0.19, -1.28, 1.4, 2.9);
    const strobes = id
      ? colors.map((color, i) => {
          const side = i ? 1 : -1;
          const bar = mesh(root, flash, new T.MeshBasicMaterial({ color }), 0.21 * side, 0.964, 0);
          const pool = plane(root, wash(light, color), side * 0.6, 0.04, 0, 9);
          const bloom = plane(root, wash(light, color), side * 0.22, 1.05, 0, 1.68);
          bloom.renderOrder = 6;
          return { pool, bar, bloom };
        })
      : [];
    return (c: Car | undefined, t: number) => {
      root.visible = !!c;
      if (!c) return;
      root.position.set(c.x, 0, c.z);
      root.rotation.y = c.angle;
      shell.rotation.z = -c.yaw * 0.015;
      flames.visible = c.boost > 0;
      strobes.forEach(({ bar, bloom, pool }, i) => {
        const strength = 0.5 + 0.5 * Math.sin(t * 15 + id * 2.4 + i * Math.PI);
        bar.material.color.set(colors[i]).multiplyScalar(0.3 + strength * 2.1);
        pool.material.opacity = 0.1 + strength * 0.91;
        bloom.material.opacity = 0.07 + strength;
      });
    };
  });
  return (game: Game, t: number) => vehicles.forEach((show, i) => show(game.cars[i], t));
}

export function trails(scene: T.Scene) {
  const capacity = 4800,
    geometry = new T.PlaneGeometry(1, 1);
  const birth = new T.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('birth', birth);
  const clock = { value: 0 };
  const tracks = new T.InstancedMesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { clock },
      vertexShader: `attribute float birth; varying float age; varying vec2 coord; uniform float clock;
      void main(){ age=clock-birth; coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 coord; varying float age;
      void main(){
        float edge=1.-smoothstep(.29,.5,abs(coord.x-.5));
        gl_FragColor=vec4(.008,.013,.036,.52*edge*(1.-smoothstep(3.,6.,age)));
        #include <colorspace_fragment>
      }`,
    }),
    capacity,
  );
  tracks.count = 0;
  tracks.frustumCulled = false;
  tracks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(tracks);
  const marker = new T.Object3D(),
    last = new Float32Array(44);
  let index = 0;
  const count = 1100,
    positions = new Float32Array(count * 3),
    velocity = new Float32Array(count * 3);
  const spray = new T.BufferGeometry();
  const attr = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
  spray.setAttribute('position', attr);
  const powder = new T.Points(
    spray,
    new T.PointsMaterial({
      color: '#e2eeff',
      size: 2.4,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
  );
  powder.frustumCulled = false;
  powder.renderOrder = 7;
  scene.add(powder);
  const rng = random(944);
  let cursor = 0;
  function clear() {
    index = cursor = tracks.count = 0;
    positions.fill(-10);
    last.fill(NaN);
    attr.needsUpdate = true;
  }
  clear();
  function advance(game: Game) {
    clock.value = game.ticks * step;
    for (let k = 0; k < positions.length; k += 3) {
      if (positions[k + 1] < 0) continue;
      velocity[k + 1] -= step * 12;
      for (let j = 0; j < 3; j++) positions[k + j] += velocity[k + j] * step;
    }
    for (const [id, c] of game.cars.entries()) {
      const sin = Math.sin(c.angle),
        cos = Math.cos(c.angle);
      for (let j = 0; j < 2; j++) {
        const i = id * 4 + j * 2,
          side = j ? 1 : -1;
        const x = c.x - 0.57 * sin + side * 0.37 * cos,
          z = c.z - 0.57 * cos - side * 0.37 * sin;
        const dx = x - last[i],
          dz = z - last[i + 1],
          d = Math.hypot(dx, dz);
        if (d < 0.127) continue;
        if (Number.isFinite(d)) {
          // Connect successive rear wheel positions, including during sideways motion.
          marker.position.set(x - dx / 2, 0.014, z - dz / 2);
          marker.rotation.set(-Math.PI / 2, Math.atan2(dx, dz), 0, 'YXZ');
          marker.scale.set(0.158 + Math.min(c.slip * 0.009, 0.055), d + 0.006, 1);
          marker.updateMatrix();
          tracks.setMatrixAt(index, marker.matrix);
          birth.setX(index, clock.value);
          index = (index + 1) % capacity;
          tracks.count = Math.min(capacity, tracks.count + 1);
          const n = (id ? 0.56 : 1.45) + c.slip * 0.53 + c.impact * 3 + (c.boost ? 2 : 0);
          for (let b = Math.floor(n + rng()); b > 0; b--) {
            const k = (cursor++ % count) * 3;
            positions[k] = x;
            positions[k + 1] = 0.19;
            positions[k + 2] = z;
            velocity[k] = -c.vx * 0.23 + (rng() - 0.5) * 3.7 + side * cos;
            velocity[k + 1] = 0.5 + rng() * 3.1;
            velocity[k + 2] = -c.vz * 0.23 + (rng() - 0.5) * 3.7 - side * sin;
          }
        }
        last[i] = x;
        last[i + 1] = z;
      }
    }
    attr.needsUpdate = true;
    tracks.instanceMatrix.needsUpdate = true;
    birth.needsUpdate = true;
  }
  return { advance, clear };
}

export function snowfall(scene: T.Scene) {
  const rng = random(541);
  const layers = [1.25, 2.7, 4.1].map((size, j) => {
    const pos = new Float32Array([1300, 450, 125][j] * 3);
    const speeds = new Float32Array(pos.length / 3);
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = rng() * 54 - 27;
      pos[i + 1] = rng() * 14;
      pos[i + 2] = rng() * 36 - 18;
      speeds[i / 3] = 1.5 + rng() * 2.5;
    }
    const geo = new T.BufferGeometry();
    // Seed the three depth layers once. A shared wind displacement preserves
    // continuous gusts while the wrapping is evaluated in the moving camera.
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('speed', new T.BufferAttribute(speeds, 1));
    const drift = { value: new T.Vector3() };
    const centre = { value: new T.Vector2() };
    const snow = new T.PointsMaterial({
      color: '#e2eeff',
      size,
      sizeAttenuation: false,
      transparent: true,
      depthWrite: false,
    });
    snow.onBeforeCompile = (shader) => {
      shader.uniforms.drift = drift;
      shader.uniforms.centre = centre;
      shader.vertexShader = `
        uniform vec3 drift;
        uniform vec2 centre;
        attribute float speed;
        ` + shader.vertexShader.replace('#include <begin_vertex>', `
          vec3 transformed = position + drift * vec3(1., -speed, 1.);
          transformed.x += .13 * sin(position.z + speed * drift.y * .7);
          transformed.y = mod(transformed.y, 14.);
          vec2 span = vec2(54., 36.);
          transformed.xz -= span * floor((transformed.xz - centre) / span + .5);
        `);
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec2 offset = gl_PointCoord - .5;
        diffuseColor.a *= 1. - smoothstep(.075, .33, dot(offset, offset));
        #include <opaque_fragment>
      `);
    };
    const flakes = new T.Points(geo, snow);
    flakes.frustumCulled = false;
    flakes.renderOrder = 8;
    scene.add(flakes);
    return (dt: number, x: number, z: number, t: number) => {
      const gust = (1 + Math.sin(t * 0.38)) * 0.5;
      flakes.material.opacity = 0.52 - j * 0.09 + gust * 0.23;
      centre.value.set(x, z);
      drift.value.x = (drift.value.x + dt * (gust * 2.9 + 0.3) * (1 + j * 0.3)) % 54;
      drift.value.y += dt;
      drift.value.z = (drift.value.z + dt * 0.64) % 36;
    };
  });
  return (dt: number, x: number, z: number, t: number) => layers.forEach((update) => update(dt, x, z, t));
}
