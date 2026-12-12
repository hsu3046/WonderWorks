// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { mesh, random, tex } from '../shared/studio';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Reuse the same aggregate in the colour, bump and roughness layers. Each
// scale wraps at the edge so the detail remains continuous on repeated tiles.
function aggregate() {
  const rand = random(9235);
  const grain = tex(512, 512, (c) => {
    c.fillStyle = '#bcbcbc';
    c.fillRect(0, 0, 512, 512);
    const source = document.createElement('canvas');
    for (const n of [8, 32, 128, 512]) {
      source.width = source.height = n;
      const brush = source.getContext('2d')!;
      const field = brush.createImageData(n, n);
      for (let i = 0; i < field.data.length; i += 4) {
        const v = rand() < 0.025 ? rand() * 50 : 75 + rand() * 180;
        field.data[i] = field.data[i + 1] = field.data[i + 2] = v;
        field.data[i + 3] = 255;
      }
      brush.putImageData(field, 0, 0);
      c.globalAlpha = n === 512 ? 0.57 : 0.36;
      c.drawImage(source, 0, 0, 512, 512);
    }
  });
  grain.colorSpace = T.NoColorSpace;
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.anisotropy = 4;
  return grain;
}
let pores: T.CanvasTexture | undefined;
export function concrete(map: T.CanvasTexture, across: number, along: number) {
  const grain = (pores ??= aggregate());
  const relief = grain.clone();
  relief.repeat.set(across, along);
  const canvas: HTMLCanvasElement = map.image;
  const c = canvas.getContext('2d')!;
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.globalAlpha = 0.36;
  c.drawImage(grain.image, 0, 0, canvas.width, canvas.height);
  c.restore();
  return new T.MeshStandardMaterial({
    map,
    roughnessMap: relief,
    roughness: 1,
    bumpMap: relief,
    bumpScale: 0.016,
  });
}

function wear(c: CanvasRenderingContext2D, count: number, seed: number) {
  const rng = random(seed);
  const { width, height } = c.canvas;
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
  for (let i = 0; i < count * 100; i++) {
    c.fillStyle = rng() < 0.66 ? '#57423435' : '#fff4d7b0';
    c.fillRect(rng() * width, rng() * height, 0.8 + rng() * 2, 0.5 + rng() * 1.5);
  }
}

export function pavement() {
  const rand = random(2726);
  const tiles = tex(1024, 1024, (c) => {
    c.fillStyle = '#ceac9a';
    c.fillRect(0, 0, 1024, 1024);
    for (let x = 0; x < 4; x++)
      for (let y = 0; y < 4; y++) {
        c.fillStyle = ['#f8ddc5', '#efd1bc', '#f3d6c1', '#f2d9c8'][Math.floor(rand() * 4)]!;
        c.fillRect(x * 256 + 2, y * 256 + 2, 252, 252);
        c.fillStyle = '#fff3df';
        c.fillRect(x * 256 + 2, y * 256 + 2, 252, 2);
        for (const i of [12, 244])
          for (const j of [12, 244]) {
            c.fillStyle = '#bc938b';
            c.beginPath();
            c.arc(x * 256 + i, y * 256 + j, 1.7, 0, 2 * Math.PI);
            c.fill();
          }
      }
    wear(c, 18, 673);
  });
  tiles.wrapS = tiles.wrapT = T.RepeatWrapping;
  tiles.repeat.set(5.5, 4.5);
  tiles.anisotropy = 8;
  return concrete(tiles, 12, 10);
}

export function rampMaterial(color: string) {
  const paint = tex(512, 1024, (c) => {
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
    wear(c, 22, 945);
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
  const finish = concrete(paint, 2, 7);
  finish.side = T.DoubleSide;
  return finish;
}

// Bake only the static park, after all scenery and before adding moving parts.
// Shared box geometry stays intact for the board and park.
export function batchPark(scene: T.Scene) {
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  for (const o of [...scene.children]) {
    if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) continue;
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
