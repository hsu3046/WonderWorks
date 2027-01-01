// SPDX-License-Identifier: GPL-3.0-only
import { bank } from './river.ts';
import * as T from 'three';
import { sandClearance } from './layout.ts';

const smooth = T.MathUtils.smoothstep;
const tau = 2 * Math.PI;

// Fixed seed for stable replays and to avoid reallocating textures on every step.
function generator(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

// Several scales of noise break up both the rim and the centre of a plume.
function dustTexture() {
  const rand = generator(73);
  const values = Float32Array.from({ length: 128 * 128 }, rand);
  const sample = (x: number, y: number) => values[(x & 127) + ((y & 127) << 7)];
  function noise(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y);
    const a = smooth(x - i, 0, 1),
      b = smooth(y - j, 0, 1);
    return (
      (sample(i, j) * (1 - a) + sample(i + 1, j) * a) * (1 - b) +
      (sample(i, j + 1) * (1 - a) + sample(i + 1, j + 1) * a) * b
    );
  }
  const data = new Uint8Array(128 * 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const n =
        0.42 * noise(x / 23, y / 23) +
        0.3 * noise(x / 10, y / 10) +
        0.2 * noise(x / 4, y / 4) +
        0.08 * rand();
      const radius = Math.hypot(x - 63.5, y - 63.5) / 63.5;
      data[y * 128 + x] = 255 * (1 - smooth(radius, 0.06, 0.97)) * smooth(n, 0.19, 0.77);
    }
  const texture = new T.DataTexture(data, 128, 128, T.RedFormat);
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

interface Burst {
  x: number;
  z: number;
  time: number;
  weight: number;
  yaw: number;
  seed: number;
  clearance: number;
}

export function sand(scene: T.Scene, outdoor = false) {
  const bursts: Burst[] = [];
  const capacity = 700;
  const o = new T.Object3D();
  const sheet = new T.PlaneGeometry();
  const alpha = new T.InstancedBufferAttribute(new Float32Array(capacity), 1);
  sheet.setAttribute('density', alpha);
  // Light dust from above even when the camera is at grazing incidence.
  // Use the gallery lights so swirls under the spotlights catch warm highlights.
  const mat = new T.MeshLambertMaterial({ color: 0xd4ab79, transparent: true, depthWrite: false });
  const texture = dustTexture();
  mat.onBeforeCompile = (s) => {
    s.uniforms.soil = { value: texture };
    s.vertexShader =
      'attribute float density; varying float cover; varying vec2 tile;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      cover=density;
      tile=uv;
      vNormal=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));`,
      );
    s.fragmentShader =
      'uniform sampler2D soil; varying float cover; varying vec2 tile;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `diffuseColor.a *= cover * texture2D(soil,tile).r;
      if (diffuseColor.a<0.003) discard;`,
      );
  };
  const haze = new T.InstancedMesh(sheet, mat, capacity);
  const grains = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({ color: 0xb68a55 }),
    capacity,
  );
  for (const mesh of [haze, grains]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count = 0;
    scene.add(mesh);
  }
  haze.name = 'Sand haze';
  grains.name = 'Sand grains';
  function place(mesh: T.InstancedMesh) {
    o.updateMatrix();
    mesh.setMatrixAt(mesh.count++, o.matrix);
  }
  function land(x: number, z: number, time: number, weight: number, front: boolean, yaw: number) {
    const clearance = outdoor ? bank(x, z) - 0.5 : sandClearance(x, z, 2.8);
    if (clearance <= 0.05 * weight) return;
    const seed = Math.round(x * 5011 + z * 3221 + time * 167);
    bursts.push({ x, z, time, seed, weight: weight * (front ? 0.81 : 1), yaw, clearance });
  }
  function update(now: number, life: number, camera: T.Camera) {
    if (!life) bursts.length = 0;
    while (bursts.length && now - bursts[0].time > 1.18) bursts.shift();
    grains.count = haze.count = 0;
    for (const p of bursts) {
      const age = now - p.time;
      const size = p.weight ** 0.82;
      const duration = 0.24 + 0.65 * size;
      if (age < 0 || age > duration) continue;
      const rand = generator(p.seed);
      const spread = Math.min(size, p.clearance / 1.91);
      const density = life * (0.145 + 0.27 * Math.sqrt(size)) * Math.min(1, spread / size);
      const count = Math.round(3 + 6 * size);
      // Air displaced by the pad rolls out first, then disperses and settles.
      for (let k = 0; k < count && haze.count < capacity; k++) {
        const a = p.yaw + tau * ((k + rand() * 0.69) / count);
        const u = (age / duration - 0.045 * rand()) / (0.68 + 0.32 * rand());
        const base = 0.15 + 0.21 * rand(),
          speed = 0.21 + 0.38 * rand();
        const lift = 0.07 + 0.18 * rand(),
          width = 0.63 + 0.54 * rand(),
          angle = rand() - 0.5;
        if (u < 0 || u > 1) continue;
        const drift = 1 - Math.exp(-3.65 * u);
        const r = spread * (base + speed * drift);
        const w = spread * width * (0.33 + 1.16 * drift);
        const h = spread * (0.04 + lift * (1 - Math.exp(-5 * u)) * (1 - 0.43 * u));
        o.position.set(p.x + Math.sin(a) * r, h, p.z + Math.cos(a) * r);
        o.quaternion.copy(camera.quaternion);
        o.rotateZ(angle * (0.24 + u * 0.44));
        o.scale.set(w, w * (0.26 + 0.32 * u + lift * 0.4), 1);
        alpha.setX(haze.count, density * smooth(u, 0, 0.075) * (1 - smooth(u, 0.09, 1)));
        place(haze);
      }
      // Flecks of heavier grit follow short ballistic paths back to the floor.
      if (size < 0.24 || age > 0.4) continue;
      for (let i = 0; i < Math.round(13 * size) && grains.count < capacity; i++) {
        const a = p.yaw + tau * rand(),
          v = (0.43 + rand() * 1.13) * Math.sqrt(spread);
        const y = age * (v - 4.905 * age);
        const r = spread * (0.21 + 0.23 * rand() + age * (0.65 + 1.45 * rand()));
        const radius = (0.005 + rand() * 0.011) * spread;
        if (y <= 0) continue;
        o.position.set(p.x + Math.sin(a) * r, y, p.z + Math.cos(a) * r);
        o.rotation.set(a, age * 16, a + age * 11);
        o.scale.set(radius, radius * 0.68, radius * 1.18);
        place(grains);
      }
    }
    if (haze.count) alpha.needsUpdate = true;
    if (haze.count) haze.instanceMatrix.needsUpdate = true;
    if (grains.count) grains.instanceMatrix.needsUpdate = true;
  }
  return { land, update };
}
