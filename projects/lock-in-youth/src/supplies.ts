// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { solid } from './materials';
import { Batch, bevel, contact, group, mesh } from './model';
import { insert, supplies } from './tabletop';

// The broad lid overhangs a plain, softly rounded body. Keep the seam and
// the inset panel separate so they remain legible at a grazing angle.
function roundedSquare(w: number, h: number, r: number) {
  const s = new T.Shape(),
    a = w / 2;
  s.moveTo(-a + r, -a);
  s.lineTo(a - r, -a);
  s.absarc(a - r, -a + r, r, -Math.PI / 2, 0, false);
  s.lineTo(a, a - r);
  s.absarc(a - r, a - r, r, 0, Math.PI / 2, false);
  s.lineTo(-a + r, a);
  s.absarc(-a + r, a - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-a, -a + r);
  s.absarc(-a + r, -a + r, r, Math.PI, Math.PI * 1.5, false);
  s.closePath();
  return new T.ExtrudeGeometry(s, {
    depth: h - 0.002,
    bevelSize: 0.001,
    bevelThickness: 0.001,
    bevelSegments: 3,
    curveSegments: 8,
  })
    .rotateX(-Math.PI / 2)
    .translate(0, 0.001, 0);
}

export function testingSupplies(g: T.Group) {
  const porcelain = solid(0xf3e3d4, 0.48);
  const edge = solid(0x9e8471, 0.68);
  const white = solid(0xfff9f0, 0.88);
  const acrylic = new T.MeshPhysicalMaterial({
    name: 'Clear acrylic organiser',
    color: 0xfff9fe,
    roughness: 0.089,
    ior: 1.49,
    transmission: 0.94,
    thickness: 0.0025,
    envMapIntensity: 1.8,
  });
  const body = roundedSquare(0.1, 0.092, 0.018);
  const seam = roundedSquare(0.098, 0.0029, 0.017);
  const lid = roundedSquare(0.104, 0.005, 0.019);
  const pads = new Batch(new RoundedBoxGeometry(0.05, 0.0032, 0.046, 2, 0.0014), white);
  const sleeves = new Batch(new RoundedBoxGeometry(0.009, 0.094, 0.038, 2, 0.0016), white);
  for (const side of [-1, 1]) {
    const bin = group(g, 'Lidded counter bin', side * supplies.bin, insert.level, supplies.z);
    mesh(bin, body, porcelain);
    mesh(bin, seam, edge, 0, 0.09);
    mesh(bin, lid, porcelain, 0, 0.0929);
    bevel(bin, edge, 0, 0.098, 0, 0.083, 0.0005, 0.07, 0.0002);
    bevel(bin, porcelain, 0, 0.09835, 0, 0.0818, 0.0007, 0.0688, 0.0003);
    contact(bin, 0, 0, 0, 0.17, 0.17);

    // A transparent two-compartment rack. Lay pads flat in front and
    // lean the slim wrapped applicators inwards in the rear compartment.
    const tray = group(g, 'Cotton pad organiser', side * supplies.tray, insert.level, supplies.z);
    bevel(tray, acrylic, 0, 0.002, 0, 0.086, 0.004, 0.122, 0.001);
    for (const x of [-0.0415, 0.0415]) bevel(tray, acrylic, x, 0.026, 0, 0.003, 0.044, 0.122, 0.001);
    for (const z of [-0.0595, 0, 0.0595]) bevel(tray, acrylic, 0, 0.025, z, 0.08, 0.042, 0.003, 0.0008);
    for (let i = 0; i < 16; i++) {
      pads.put(
        side * (supplies.tray + 0.002 * Math.sin(i * 3)),
        insert.level + 0.0056 + i * 0.0032,
        supplies.z + 0.029,
        1,
        1,
        1,
        0,
        0.032 * Math.sin(7 * i),
      );
    }
    for (let i = 0; i < 5; i++) {
      const a = side * (0.38 + 0.015 * i);
      sleeves.put(
        side * (supplies.tray - 0.008 + i * 0.0106) - 0.047 * Math.sin(a),
        insert.level + 0.004 + 0.047 * Math.cos(a) + 0.0045 * Math.abs(Math.sin(a)),
        supplies.z - 0.03 + 0.001 * Math.cos(i),
        1,
        1,
        1,
        0,
        0,
        a,
      );
    }
    contact(tray, 0, 0, 0, 0.135, 0.18);
  }
  pads.finish(g);
  sleeves.finish(g);
}
