// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { pleats } from './drapery';
import { groundCover } from './groundcover';
import { seed, solid } from './materials';
import { Batch, contact, group, mesh, pi, rods, v } from './model';
import { plantingSpace, type Screen } from './planting';

const bark = solid(0x60543d);
const greens = solid(0xb5c699, 0.68);
greens.side = T.DoubleSide;
const leaf = new T.BufferGeometry();
leaf.setAttribute(
  'position',
  new T.Float32BufferAttribute(
    [
      0, 0, 0, -0.17, 0.19, 0.013, -0.23, 0.45, 0, -0.155, 0.74, 0.016, 0.025, 1, 0.085, 0.16, 0.76, 0.01, 0.22,
      0.42, 0, 0.17, 0.21, 0.012, 0, 0.44, 0.099,
    ],
    3,
  ),
);
leaf.setIndex([0, 1, 8, 1, 2, 8, 2, 3, 8, 3, 4, 8, 4, 5, 8, 5, 6, 8, 6, 7, 8, 7, 0, 8]);
leaf.computeVertexNormals();

export function garden(
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  length: number,
  trees: number,
  height: number,
  seedValue: number,
  depth = 0.8,
  clearance?: Screen,
) {
  const g = group(parent, 'Moss and small trees', x, y, z);
  const random = seed(seedValue);
  const limbs = rods(bark, 6);
  const leaves = new Batch(leaf, greens);
  const shade = () => {
    const b = 0.1 + random() * 0.145;
    return new T.Color().setHSL(0.185 + random() * 0.071, 0.42 + random() * 0.32, b);
  };
  const limits = plantingSpace(x, z, clearance);
  const { tip } = limits;
  const branch = (a: T.Vector3, dir: T.Vector3, r: number, n: number) => {
    const b = tip(a.clone().add(dir));
    limbs.rod(a, b, r);
    if (n < 3) {
      for (let i = 0; i < (n === 0 ? 11 : 6); i++) {
        const h = 0.039 + random() * 0.055;
        const p = a.clone().lerp(b, (i + 0.42) / (clearance ? (n === 0 ? 11 : 6) : 10));
        leaves.put(
          p.x,
          p.y,
          p.z,
          h,
          h,
          h,
          (random() - 0.42) * 2,
          random() * pi * 2,
          (random() - 0.5) * 3.6,
          shade(),
        );
      }
    }
    if (!n) return;
    for (let j = 0; j < (n === 2 ? 3 : 2); j++) {
      const phi = random() * 2 * pi;
      const side = dir.length() * (0.3 + random() * 0.37) * (j ? 0.99 : 0.72);
      const twig = dir
        .clone()
        .multiplyScalar(0.61)
        .add(v(side * Math.cos(phi), side * (random() - 0.31), side * Math.sin(phi)));
      twig.y = Math.max(0.026, twig.y);
      branch(b, twig, r * 0.69, n - 1);
    }
  };
  for (let k = 0; k < trees; k++) {
    const j = ((k + 0.5) / trees) * length - length / 2;
    const h = height * (0.73 + 0.32 * random());
    const base = v(j, 0, depth * (random() - 0.5) * 0.38);
    for (let n = 0; n < 3; n++) {
      const mid = base
        .clone()
        .add(v((random() - 0.5) * 0.22 * h, h * (0.28 + 0.17 * random()), (random() - 0.5) * 0.148 * h));
      tip(mid);
      const elbow = base
        .clone()
        .lerp(mid, 0.42)
        .add(v(0.055, 0, 0.013));
      limbs.rod(base, elbow, h * 0.009);
      limbs.rod(elbow, mid, h * 0.007);
      branch(
        mid,
        v((random() - 0.5) * 0.21 * h, h * (0.148 + random() * 0.069), (random() - 0.5) * 0.148 * h),
        h * 0.005,
        5,
      );
    }
  }
  groundCover(g, length, depth, seedValue, limits, !!clearance && 'radius' in clearance);
  limbs.finish(g);
  leaves.finish(g);
  if (depth > 0.5) {
    contact(g, 0, 0, 0, length * 1.48, depth * 2.51);
    for (let k = 0; k < Math.ceil(length); k++)
      contact(g, ((k + 0.5) * length) / Math.ceil(length) - length / 2, 0, 0, 1.65, depth * 1.54);
  }
  return g;
}

export function curtain(
  g: T.Group,
  mat: T.Material,
  x: number,
  z: number,
  w: number,
  h: number,
  angle = 0,
  fold = 0.156,
  hem = 0,
) {
  return mesh(g, pleats(w, h, fold, hem), mat, x, h * 0.5, z, angle);
}
