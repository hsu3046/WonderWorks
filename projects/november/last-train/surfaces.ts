// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { material, random, tex } from './runtime/studio';

// While the doors open both sets of lights are active. Skip the specular and
// diffuse work for lights whose cone or range ends before this fragment.
export function limitLighting(scene: T.Scene) {
  const lighting = T.ShaderChunk.lights_fragment_begin.replaceAll(
    'RE_Direct( directLight,',
    'if (directLight.visible) RE_Direct( directLight,',
  );
  const seen = new Set<T.MeshStandardMaterial>();
  scene.traverse((object) => {
    if (!(object instanceof T.Mesh)) return;
    const mat = object.material;
    if (!(mat instanceof T.MeshStandardMaterial) || seen.has(mat)) return;
    seen.add(mat);
    const compile = mat.onBeforeCompile;
    const key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + ':local-lights';
    mat.onBeforeCompile = (shader, renderer) => {
      compile.call(mat, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', lighting);
    };
  });
}

// Cast wall panels share a metre scale even on the narrow pilasters. Keep all the
// small chips, mineral trails and recessed ties in the same colour/relief atlas.
function weatherPanels(c: CanvasRenderingContext2D, rng: () => number) {
  const size = c.canvas.width;
  c.save();
  c.scale(size / 1024, size / 1024);
  for (let row = 0; row < 4; row++) {
    const y = row * 256;
    for (let col = 0; col < 2; col++) {
      const x = col * 512;
      c.fillStyle = rng() < 0.5 ? '#2a1d1636' : '#c2c4bc14';
      c.fillRect(x, y, 512, 256);
      // Rain leaches minerals down from the joint in uneven fans.
      for (let i = 0; i < 14; i++) {
        const u = x + rng() * 512, h = 24 + rng() ** 2 * 213;
        const g = c.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, rng() < 0.72 ? '#120e0b53' : '#d2c8a934');
        g.addColorStop(1, '#463e2d00');
        c.fillStyle = g;
        c.fillRect(u, y, 6 + rng() * 20, h);
        for (let k = 0; k < 6; k++) c.fillRect(u + rng() * 27, y, 1 + rng() * 4, h * rng());
      }
      for (const dx of [56, 256, 456]) {
        for (const dy of [49, 207]) {
          const u = x + dx, v = y + dy;
          c.fillStyle = '#dac4a34a';
          c.beginPath();
          c.arc(u, v + 1.8, 4.7, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#151414df';
          c.beginPath();
          c.arc(u, v, 4.6, 0, Math.PI * 2);
          c.fill();
        }
      }
      for (const vertical of [false, true]) {
        c.save();
        c.translate(x, y);
        if (vertical) c.transform(0, 1, 1, 0, 0, 0);
        const width = vertical ? 256 : 512;
        c.fillStyle = '#181510da';
        c.fillRect(0, 0, width, vertical ? 3 : 5);
        c.fillStyle = '#c4baa762';
        c.fillRect(0, vertical ? 3 : 5, width, 2);
        for (let i = 0; i < 26; i++) {
          c.fillStyle = rng() < 0.7 ? '#130f0da1' : '#c4bda449';
          c.fillRect(rng() * width, 1, 2 + rng() * 9, 2 + rng() ** 3 * 12);
        }
        c.restore();
      }
      let u = x + 110 + rng() * 290;
      c.strokeStyle = '#100e0bbd';
      c.lineWidth = 1.9;
      c.beginPath();
      c.moveTo(u, y);
      for (let i = 1; i <= 17; i++) {
        u += (rng() - 0.55) * 21;
        c.lineTo(u, y + i * 7 + rng() * 6);
      }
      c.stroke();
    }
  }
  c.restore();
}

function projectStone(m: T.MeshStandardMaterial) {
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying float elevation;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
       vec3 panel = position;
       #ifdef USE_INSTANCING
         panel = (instanceMatrix * vec4(position, 1.)).xyz;
       #endif
       elevation = panel.y;
       float across = abs(normal.x) > .5 ? panel.z + panel.x*.31 : panel.x + panel.z*.31;
       vMapUv = vec2(across, panel.y + .32) / 6.4;
       vBumpMapUv = vMapUv;`,
    );
    shader.fragmentShader = 'varying float elevation;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float tide = elevation + .36 * diffuseColor.r + .04 * sin(47. * vMapUv.x);
        float damp = 1. - smoothstep(.35, 1.25, tide);
        diffuseColor.rgb *= mix(vec3(1.), vec3(.39,.47,.49), damp);
        diffuseColor.rgb += vec3(.024,.021,.015) * (1. - smoothstep(.01,.075,abs(tide-.93)));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(.8,.34,damp);`);
  };
}

// Irregular stains at several scales, with finer scratches following the grain of rolled metal.
export function finish(base: string, seed: number, kind: 'concrete' | 'steel' | 'cloth' | 'paint' | 'vinyl') {
  const rng = random(seed),
    steel = kind === 'steel',
    cloth = kind === 'cloth',
    concrete = kind === 'concrete';
  const size = concrete ? 1024 : 512;
  const map = tex(size, size, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, size, size);
    for (const n of [8, 32, 128, 512]) {
      const patch = document.createElement('canvas');
      patch.width = patch.height = n;
      const ctx = patch.getContext('2d')!;
      const pixels = ctx.createImageData(n, n);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const value = rng() * 255;
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
        pixels.data[i + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      c.globalCompositeOperation = 'overlay';
      c.globalAlpha = (concrete ? 0.33 : steel ? 0.09 : 0.13) * (n === 512 ? 1.5 : 1);
      c.drawImage(patch, 0, 0, size, size);
    }
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    if (cloth) {
      for (let i = 0; i < 512; i += 3) {
        c.fillStyle = '#12191848';
        c.fillRect(i, 0, 1, 512);
        c.fillStyle = '#8bb69226';
        c.fillRect(0, i, 512, 1);
      }
    } else {
      for (let i = 0; i < (steel ? 3600 : 680); i++) {
        const x = rng() * size,
          y = rng() * size;
        c.fillStyle = rng() < 0.46 ? '#100c0745' : '#f7efce36';
        c.globalAlpha = rng() * (concrete ? 1 : 0.54);
        c.fillRect(x, y, steel ? 3 + rng() * 96 : 1 + rng() * 2, concrete ? 1 + rng() ** 5 * 100 : rng());
      }
    }
    c.globalAlpha = 1;
    if (concrete) weatherPanels(c, rng);
    if (steel) {
      const g = c.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, '#170e06a6');
      g.addColorStop(0.08, '#28190919');
      g.addColorStop(0.72, '#19110000');
      g.addColorStop(1, '#140a04ad');
      c.fillStyle = g;
      c.fillRect(0, 0, size, size);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  const m = material('#ffffff', steel ? 0.39 : cloth ? 0.94 : 0.65, steel ? 0.52 : 0.04);
  m.map = m.bumpMap = map;
  m.bumpScale = concrete ? 1.15 : steel ? 0.009 : 0.032;
  if (concrete) projectStone(m);
  return m;
}

export function environment() {
  const map = tex(512, 256, (c) => {
    c.fillStyle = '#101419';
    c.fillRect(0, 0, 512, 256);
    for (const x of [0, 128, 256, 384, 512]) {
      c.fillStyle = '#768389';
      c.fillRect(x - 18, 48, 36, 89);
      c.fillStyle = '#edf5ee';
      c.fillRect(x - 5, 48, 9, 104);
      c.fillStyle = '#946344';
      c.fillRect(x + 27, 80, 3, 50);
    }
    c.fillStyle = '#e7ebdb';
    c.fillRect(0, 55, 512, 11);
  });
  map.mapping = T.EquirectangularReflectionMapping;
  return map;
}

// Batch repeated, rigid fittings in parent space. Moving doors remain independent groups.
// Only opt in flat translucent panes with the same tint and no order-dependent detail.
export function batch(parent: T.Group, panes?: T.Material) {
  const batches = new Map<T.Material, Map<T.BufferGeometry, T.Mesh[]>>();
  for (const obj of parent.children) {
    if (
      !(obj instanceof T.Mesh) ||
      obj instanceof T.InstancedMesh ||
      (obj.material.transparent && obj.material !== panes) ||
      Array.isArray(obj.material)
    )
      continue;
    if (!batches.has(obj.material)) batches.set(obj.material, new Map());
    const byShape = batches.get(obj.material)!;
    if (!byShape.has(obj.geometry)) byShape.set(obj.geometry, []);
    byShape.get(obj.geometry)!.push(obj);
  }
  for (const [mat, shapes] of batches)
    for (const [geometry, objects] of shapes) {
      if (objects.length < 2) continue;
      const group = new T.InstancedMesh(geometry, mat, objects.length);
      objects.forEach((obj, i) => {
        obj.updateMatrix();
        group.setMatrixAt(i, obj.matrix);
        parent.remove(obj);
      });
      parent.add(group);
    }
}

export function glowMap() {
  return tex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, alpha] of [
      [0, 1],
      [0.08, 0.65],
      [0.22, 0.31],
      [0.5, 0.09],
      [1, 0],
    ] as const)
      g.addColorStop(at, `rgba(255,255,255,${alpha})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
