// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { trunkBend, trunkRadius, type PalmTrunk } from './physics';
import { mesh, random, tex } from '../shared/studio';

// One cutout per frond. Leaflets grow in pairs, fold along the spine and
// shorten towards the tip. Individual splits survive the silhouette in shadow.
function feather() {
  const rng = random(304);
  const map = tex(384, 1024, (c) => {
    c.translate(192, 1024);
    c.scale(1, -1);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 47; i++) {
        const t = i / 47,
          root = 75 + 874 * t + 8 * rng();
        const span = Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * t)), 0.68);
        const x = side * (158 + 26 * rng()) * span * (rng() < 0.065 ? 0.58 : 1);
        const y = root + Math.min(1022 - root, (85 + 55 * rng()) * (0.52 + t));
        const width = 11 + 6 * rng();
        const ink = c.createLinearGradient(0, root, x, y);
        ink.addColorStop(0, '#254825');
        ink.addColorStop(0.35, rng() < 0.54 ? '#72923f' : '#507e37');
        ink.addColorStop(0.91, rng() < 0.3 ? '#a2b453' : '#86a246');
        ink.addColorStop(1, rng() < 0.24 ? '#bc9446' : '#b6bf6d');
        c.fillStyle = ink;
        c.beginPath();
        c.moveTo(0, root - width);
        c.quadraticCurveTo(x * 0.6, root + (y - root) * 0.31 - width, x, y);
        c.quadraticCurveTo(x * 0.65, root + (y - root) * 0.46 + width, 0, root + width);
        c.fill();
        c.strokeStyle = '#27362077';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(0, root);
        c.quadraticCurveTo(x * 0.61, root + (y - root) * 0.38, x, y);
        c.stroke();
      }
    }
    c.fillStyle = '#94a147';
    c.beginPath();
    c.moveTo(-10, 0);
    c.lineTo(0, 1024);
    c.lineTo(10, 0);
    c.fill();
    c.fillStyle = '#4b5124';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 1024);
    c.lineTo(8, 0);
    c.fill();
  });
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map,
    alphaTest: 0.32,
    side: T.DoubleSide,
    roughness: 0.86,
    emissiveMap: map,
    emissive: 0x505138,
  });
}

function bark() {
  const rng = random(42);
  const map = tex(256, 1024, (c) => {
    c.fillStyle = '#876749';
    c.fillRect(0, 0, 256, 1024);
    for (let y = 0; y < 1024; y += 32) {
      const g = c.createLinearGradient(0, y, 0, y + 32);
      g.addColorStop(0, '#4c382b');
      g.addColorStop(0.13, '#69513f');
      g.addColorStop(0.36, rng() < 0.4 ? '#a38262' : '#b29a7c');
      g.addColorStop(0.9, '#92765d');
      g.addColorStop(1, '#d1b494');
      c.fillStyle = g;
      for (let x = 0; x < 256; x++) {
        const offset = Math.sin((x * Math.PI) / 64 + y) * 2 + Math.cos((x * Math.PI) / 32 + y) * 1.5;
        c.fillRect(x, y + Math.round(offset), 1, 35);
      }
    }
    for (let j = 0; j < 6500; j++) {
      c.fillStyle = j % 2 ? '#e7d8be55' : '#291c1238';
      c.fillRect(rng() * 256, rng() * 1024, 1.5, 1 + rng() * 13);
    }
  });
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.025, roughness: 0.96 });
}

export function plantPalms(scene: T.Scene) {
  const rand = random(8341);
  const wood = bark(),
    leaf = feather();
  const trunks: PalmTrunk[] = [];
  const roots: [number, number][] = [];
  for (let j = 0; j < 9; j++) roots.push([-22.5 + 5.46 * j + rand() * 1.6, 15.8 + rand() * 2.8]);
  // Frame the two mouths of Tide Run without planting a trunk across either line.
  for (const root of roots) if (Math.abs(Math.abs(root[0]) - 11) < 4)
    root[0] = Math.sign(root[0]) * (Math.abs(root[0]) < 11 ? 6.35 : 15.45);
  roots.push(
    [20.8, -15.4],
    [22.9, -11.3],
    [20.8, -0.8],
    [23.1, 0.4],
    [21.5, 10.2],
    [-21.7, 13.7],
    [-22, -4.5],
  );
  // Grouped by material in batchPark. A bent taper with raised growth rings
  // meets an irregular crown, with older fronds hanging below new growth.
  for (const [x, z] of roots) {
    const height = 4.15 + rand() * 3.1;
    const leanX = (rand() - 0.5) * 2.7,
      leanZ = (rand() - 0.5) * 1.8;
    const width = 0.15 + rand() * 0.076;
    trunks.push({ x, z, height, width, leanX, leanZ });
    const trunk = new T.CylinderGeometry(1, 1, 1, 10, 64, true);
    const v = trunk.attributes.position!;
    for (let j = 0; j < v.count; j++) {
      const t = v.getY(j) + 0.5;
      const radius = trunkRadius(width, t);
      const bend = trunkBend(t);
      v.setXYZ(j, v.getX(j) * radius + leanX * bend, t * height, v.getZ(j) * radius + leanZ * bend);
    }
    trunk.computeVertexNormals();
    mesh(scene, trunk, wood, x, 0, z);
    const scale = 0.72 + rand() * 0.34;
    const phase = rand() * Math.PI * 2;
    const count = 15 + Math.floor(rand() * 5);
    for (let j = 0; j < count; j++) {
      const age = (j + rand() * 0.6) / count;
      const length = scale * (2.65 + rand() * 1.15);
      const width = scale * (0.55 + rand() * 0.25);
      const angle = phase + j * 2.39996 + rand() * 0.35;
      const curl = 0.23 + age * 1.58,
        elevation = 1.42 - 1.25 * age;
      const twist = (rand() - 0.5) * 1.2;
      const f = new T.PlaneGeometry(2, 1, 2, 10);
      const p = f.attributes.position!;
      let rise = 0,
        reach = 0;
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        if (k) {
          const a = elevation - (curl * (k - 0.5)) / 10;
          rise += (Math.sin(a) * length) / 10;
          reach += (Math.cos(a) * length) / 10;
        }
        for (let m = 0; m <= 2; m++) {
          const u = m - 1;
          const fold = width * u * (0.48 + 0.52 * Math.sin(t * Math.PI));
          p.setXYZ(
            k * 3 + m,
            fold + twist * t * t,
            rise - 0.35 * Math.abs(u * fold) + twist * fold * t,
            reach,
          );
          f.attributes.uv!.setXY(k * 3 + m, m / 2, t);
        }
      }
      f.computeVertexNormals();
      const frond = mesh(scene, f, leaf, x + leanX, height + 0.11 - age * 0.34, z + leanZ);
      frond.rotation.y = angle;
    }
  }
  return trunks;
}
