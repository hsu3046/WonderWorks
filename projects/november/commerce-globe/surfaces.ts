// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { mesh, random, tex } from '../shared/studio';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { weathered } from './finish';
import { halfDepth, halfWidth } from './physics';

/** Black arcs that turning wheels leave. `scale` is the size of a painted unit in pixels. */
function wear(c: CanvasRenderingContext2D, count: number, seed: number, scale = 1) {
  const rng = random(seed);
  const width = c.canvas.width / scale,
    height = c.canvas.height / scale;
  for (let i = 0; i < count; i++) {
    const x = rng() * width,
      y = rng() * height;
    const r = 32 + rng() * 166;
    const start = rng() * Math.PI * 2;
    const turn = 0.3 + rng() * 1.55;
    for (const offset of [0, 16]) {
      c.beginPath();
      c.arc(x, y, r + offset, start, start + turn);
      c.strokeStyle = '#4e39441a';
      c.lineWidth = 1 + rng() * 2;
      c.stroke();
      c.strokeStyle = '#4d373909';
      c.lineWidth = 7;
      c.stroke();
    }
  }
}

export function pavement() {
  const rand = random(2726);
  // Four slabs each way. The cuts between them are drawn in the finish.
  const tiles = tex(1024, 1024, (c) => {
    for (let x = 0; x < 4; x++)
      for (let y = 0; y < 4; y++) {
        c.fillStyle = ['#f3d6bd', '#e6c6ae', '#edceb6', '#ebd2bf', '#e0c6b3'][Math.floor(rand() * 5)]!;
        c.fillRect(x * 256, y * 256, 256, 256);
        for (const i of [14, 242])
          for (const j of [14, 242]) {
            c.fillStyle = '#9d7a70';
            c.beginPath();
            c.arc(x * 256 + i, y * 256 + j, 1.8, 0, 2 * Math.PI);
            c.fill();
          }
      }
    wear(c, 18, 673);
  });
  tiles.wrapS = tiles.wrapT = T.RepeatWrapping;
  const across = 22,
    along = 18;
  tiles.repeat.set(across / 4, along / 4);
  tiles.anisotropy = 8;
  return weathered({ map: tiles }, { slabs: [(2 * halfWidth) / across, (2 * halfDepth) / along] });
}

export function rampMaterial(color: string) {
  const paint = tex(1024, 2048, (c) => {
    c.scale(2, 2);
    const rand = random(602);
    c.fillStyle = color;
    c.fillRect(0, 0, 512, 1024);
    c.fillStyle = '#fff0dc';
    c.fillRect(433, 0, 55, 1024);
    c.fillStyle = '#233873';
    c.fillRect(475, 0, 10, 1024);
    c.fillRect(418, 0, 5, 1024);
    for (let j = 0; j < 32; j++) {
      c.fillStyle = j % 2 ? '#f09878' : '#263e85';
      c.fillRect(437, j * 32, 29, 29);
    }
    wear(c, 22, 945, 2);
    for (let j = 0; j < 120; j++) {
      const y = rand() * 1024;
      c.strokeStyle = '#624f6320';
      c.lineWidth = rand() * 3;
      c.beginPath();
      c.moveTo(265 + rand() * 200, y);
      c.quadraticCurveTo(398, y + 70, 511, y + 80);
      c.stroke();
    }
    for (let j = 0; j < 512; j += 164) {
      c.fillStyle = '#533c4033';
      c.fillRect(j, 0, 1.5, 1024);
      c.fillStyle = '#fffddd80';
      c.fillRect(j + 1.5, 0, 1.2, 1024);
    }
    for (let j = 0; j < 1024; j += 128) {
      c.fillStyle = '#4e567c33';
      c.fillRect(0, j, 512, 2);
    }
  });
  paint.anisotropy = 8;
  const surface = weathered({ map: paint }, { bald: 0.22 });
  surface.side = T.DoubleSide;
  return surface;
}

// Bake only the static park, after all scenery and before adding moving parts.
// Shared box geometry stays intact for the board and park.
export function batchPark(scene: T.Scene) {
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  for (const o of [...scene.children]) {
    if (!(o instanceof T.Mesh)) continue;
    if (!(o.material instanceof T.MeshStandardMaterial || o.material instanceof MeshStandardNodeMaterial)) continue;
    o.updateMatrix();
    // Keep shared vertices on curved fronds and trunks through the merge.
    const g: T.BufferGeometry = o.geometry.clone();
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position!.count }, (_, i) => i));
    g.applyMatrix4(o.matrix);
    if (!g.hasAttribute('uv'))
      g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2));
    if (!batches.has(o.material)) batches.set(o.material, []);
    batches.get(o.material)!.push(g);
    scene.remove(o);
  }
  for (const [mat, parts] of batches) {
    const combined = mergeGeometries(parts);
    if (!combined) throw new Error('Cannot combine park geometry.');
    const surface = mesh(scene, combined, mat);
    surface.castShadow = true;
    surface.receiveShadow = true;
    for (const part of parts) part.dispose();
  }
}
