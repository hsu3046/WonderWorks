// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Authoring only. Run against a local build after rearranging the room.
// The player only needs two interpolated bytes per cell, no live ray march.
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { withChrome } from './browser.mjs';
import { lattice, sunSlope } from '../src/radiance.ts';

// Voxelise the actual, batched meshes, including the roof and the walls
// hidden in cutaway views. No moving actors, window backing or decals.
function geometry({ origin, width, height, depth, pitch, slope }) {
  const { scene, engine, T } = window.audit;
  scene.updateMatrixWorld(true);
  const grid = new Uint8Array(width * height * depth);
  const size = [width, height, depth],
    stride = [1, width, width * height];
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone(),
    n = a.clone();
  const p = [],
    u = [],
    v = [],
    axes = [];
  const sun = new T.Vector3(-1, ...slope).normalize();
  for (const root of scene.children) {
    if (root === engine.moving) continue;
    root.traverse(o => {
      if (
        !o.isMesh ||
        !o.material.isMeshStandardMaterial ||
        o.material.transparent ||
        o.material.emissiveMap ||
        o.material.polygonOffset
      )
        return;
      const {
        index,
        attributes: { position },
      } = o.geometry;
      const color = o.material.color;
      const reflectance = Math.min(1, 0.2 + 0.75 * color.g + 0.18 * color.r);
      const vert = (pt, k) => pt.fromBufferAttribute(position, index ? index.getX(k) : k).applyMatrix4(o.matrixWorld);
      for (let i = 0; i < (index?.count ?? position.count); i += 3) {
        vert(a, i);
        vert(b, i + 1).sub(a);
        vert(c, i + 2).sub(a);
        n.crossVectors(b, c);
        if (n.lengthSq() < 0.16) continue;
        const energy = 1 + Math.round(254 * reflectance * Math.max(0, n.normalize().dot(sun)));
        a.toArray(p);
        b.toArray(u);
        c.toArray(v);
        n.toArray(axes);
        for (let j = 0; j < 3; j++) {
          p[j] = (p[j] - origin[j]) / pitch;
          u[j] /= pitch;
          v[j] /= pitch;
        }
        let k = Math.abs(axes[0]) > Math.abs(axes[1]) ? 0 : 1;
        if (Math.abs(axes[2]) > Math.abs(axes[k])) k = 2;
        const s = (k + 1) % 3,
          t = (k + 2) % 3;
        const den = u[s] * v[t] - v[s] * u[t];
        const first = j => Math.max(0, Math.floor(p[j] + Math.min(0, u[j], v[j])));
        const last = j => Math.min(size[j] - 1, Math.floor(p[j] + Math.max(0, u[j], v[j])));
        const x0 = first(s),
          x1 = last(s),
          y0 = first(t),
          y1 = last(t);
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const dx = x + 0.5 - p[s],
              dy = y + 0.5 - p[t];
            const m = (dx * v[t] - dy * v[s]) / den,
              q = (dy * u[s] - dx * u[t]) / den;
            if (m < 0 || q < 0 || m + q > 1) continue;
            const z = Math.floor(p[k] + m * u[k] + q * v[k]);
            if (z < 0 || z >= size[k]) continue;
            const id = x * stride[s] + y * stride[t] + z * stride[k];
            grid[id] = Math.max(energy, grid[id]);
          }
      }
    });
  }
  let data = '';
  for (let i = 0; i < grid.length; i += 32768) data += String.fromCharCode(...grid.subarray(i, i + 32768));
  return btoa(data);
}
// Filter eight subcells per stored sample to keep the portable map small.
const fine = {
  origin: lattice.origin,
  width: lattice.width * 2,
  height: lattice.height * 2,
  depth: lattice.depth * 2,
  pitch: lattice.pitch / 2,
};
let cells;
await withChrome(async tab => {
  const { page, open } = await tab({ width: 640, height: 400 });
  await open('?proof=1');
  cells = Buffer.from(await page.evaluate(geometry, { ...fine, slope: sunSlope }), 'base64');
});
const { width: X, height: Y, depth: Z, origin, pitch } = fine,
  W = X * Y,
  N = W * Z;
assert.equal(cells.length, N);
const sky = new Float32Array(N),
  lit = new Float32Array(N),
  room = new Float32Array(N),
  ray = new Float32Array(N);

// March west to east. Bilinear resampling on each successive slice
// approximates a small penumbra. Use a single sun and a grid of skylight
// directions weighted by their differential solid angles.
function sweep(dy, dz, direct) {
  const sy = dy < 0 ? -1 : 1,
    sz = dz < 0 ? -1 : 1;
  const fy = Math.abs(dy),
    fz = Math.abs(dz);
  const a = (1 - fy) * (1 - fz),
    b = fy * (1 - fz),
    c = (1 - fy) * fz,
    d = fy * fz;
  const weight = (1 + dy * dy + dz * dz) ** -1.5;
  ray.fill(0);
  for (let k = 1; k < Z - 1; k++) {
    const z = sz > 0 ? Z - 1 - k : k;
    for (let j = 1; j < Y - 1; j++) {
      const y = sy > 0 ? Y - 1 - j : j;
      const base = z * W + y * X;
      const h = origin[1] + (y + 0.5) * pitch,
        w = origin[2] + (z + 0.5) * pitch;
      ray[base] = h > 4 && h < 212 && w > -83 && w < 265 ? 1 : 0;
      for (let i = base + 1; i < base + X - 1; i++) {
        const l = i - 1;
        const light = ray[l] * a + ray[l + sy * X] * b + ray[l + sz * W] * c + ray[l + sy * X + sz * W] * d;
        ray[i] = cells[i] ? 0 : light;
        if (direct) lit[i] = (light * (cells[i] - 1)) / 254;
        else sky[i] += light * weight;
      }
    }
  }
  return weight;
}
sweep(...sunSlope, true);
let weights = 0;
// The golden-angle sequence avoids projecting the same horizontal window
// bar repeatedly onto a far wall, as an axis-aligned set of rays does.
for (let j = 0; j < 173; j++) {
  const y = (2 * (j + 0.5)) / 173 - 1;
  const z = 2 * ((j * 0.61803398875 + 0.31) % 1) - 1;
  weights += sweep(y, z, false);
}
console.log('Sky visibility integrated over the room.');

// Short-range enclosure and light re-emitted from the first sunlit
// surface in each direction. Open air tends toward diffuse ambient at
// distance. The workbench reflects warm light onto nearby paper and metal.
for (let z = -1; z <= 1; z++)
  for (let y = -1; y <= 1; y++)
    for (let x = -1; x <= 1; x++) {
      const offset = z * W + y * X + x;
      if (offset === 0) continue;
      const decay = Math.exp((-pitch * Math.hypot(x, y, z)) / 28);
      ray.fill(1);
      const dir = offset < 0 ? 1 : -1;
      for (let i = dir > 0 ? W + X + 1 : N - W - X - 2; i >= W + X + 1 && i < N - W - X - 1; i += dir) {
        const incoming = 1 + (ray[i + offset] - 1) * decay;
        room[i] += incoming;
        ray[i] = cells[i] ? 0.15 + 1.9 * lit[i] : incoming;
      }
    }
const volume = new Uint8Array((N / 8) * 2);
for (const [channel, buffer, norm] of [
  [0, sky, weights],
  [1, room, 26 * 1.3],
]) {
  // Avoid block-shaped changes at cell boundaries. Fine contact shading
  // and moving shadow casters are evaluated separately at display time.
  for (let k = 0; k < 3; k++) {
    for (let i = W; i < N - W; i++)
      ray[i] =
        (buffer[i] * 6 +
          buffer[i - 1] +
          buffer[i + 1] +
          buffer[i - X] +
          buffer[i + X] +
          buffer[i - W] +
          buffer[i + W]) /
        12;
    buffer.set(ray.subarray(W, N - W), W);
  }
  let row = channel;
  for (let z = 0; z < Z; z += 2)
    for (let y = 0; y < Y; y += 2)
      for (let x = 0; x < X; x += 2) {
        const i = z * W + y * X + x;
        const avg =
          (buffer[i] +
            buffer[i + 1] +
            buffer[i + X] +
            buffer[i + X + 1] +
            buffer[i + W] +
            buffer[i + W + 1] +
            buffer[i + W + X] +
            buffer[i + W + X + 1]) /
          8;
        volume[row] = Math.min(255, Math.round((255 * avg) / norm));
        row += 2;
      }
}
assert.equal(volume.length, lattice.width * lattice.height * lattice.depth * 2);
assert.ok(volume.some(v => v > 160));
await writeFile('public/materials/daylight.bin', volume);
console.log('Indirect light:', lattice.width, lattice.height, lattice.depth, volume.length, 'bytes');
