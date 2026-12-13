// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { seed, solid, surface } from './materials';
import { Batch, contact, group, mesh, pi, rods, v } from './model';
import { plantingSpace, type Screen } from './planting';

const bark = solid(0x60543d);
const greens = solid(0xc3b79c, 0.73);
greens.side = T.DoubleSide;
const leaf = new T.BufferGeometry();
leaf.setAttribute(
  'position',
  new T.Float32BufferAttribute([0, 0, 0, -0.33, 0.38, 0, 0, 0.46, 0.16, 0.32, 0.43, 0, 0.03, 1, 0.04], 3),
);
leaf.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]);
leaf.computeVertexNormals();
const moss = surface(
  'Moss cushions',
  `
  vec2 q=p.xz+vec2(.5,-.35)*p.y;
  float f=field(q*26.);
  return mix(rgb(16.,31.,9.),rgb(102.,127.,43.),f)*(.32+.74*max(N.y,0.))+rough(q*488.)*.12;
`,
  0x40511a,
);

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
  const hummocks = new Batch(new T.IcosahedronGeometry(1, 2), moss);
  const shade = () => {
    const b = 0.1 + random() * 0.145;
    return new T.Color().setHSL(0.185 + random() * 0.071, 0.42 + random() * 0.32, b);
  };
  const { tip, bedZ } = plantingSpace(x, z, clearance);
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
  const count = Math.ceil(length * 26);
  for (let k = 0; k < count; k++) {
    const xx = length * (random() - 0.5),
      zz = depth * 0.79 * (random() - 0.5),
      r = depth * (0.082 + random() * 0.26);
    hummocks.put(xx, 0.008, bedZ(zz, r * 0.84), r, 0.65 * r, r * 0.84);
    if (k % 4 === 0) {
      for (let j = 0; j < 15; j++) {
        const h = (0.142 + 0.35 * random()) * depth;
        const baseZ = bedZ(zz, h);
        leaves.put(xx, 0.064, baseZ, 0.057, h, 0.051, random() * 1.24, random() * 2 * pi, 0.27, shade());
      }
    }
  }
  hummocks.finish(g);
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
) {
  const geo = new T.PlaneGeometry(w, h, Math.ceil(w / fold) * 12, 12);
  const a = geo.getAttribute('position');
  for (let i = 0; i < a.count; i++) {
    const u = a.getX(i),
      v = a.getY(i) / h + 0.5;
    const t = (u * 2 * pi) / fold + 0.25 * Math.sin(3 * u) + 0.43 * Math.cos(u * 6 + v * 2);
    const r =
      fold * (0.225 * Math.sin(t) + 0.046 * Math.sin(2 * t) + 0.041 * Math.sin(t * 1.2)) +
      0.021 * Math.cos(u * 3 + v * 4);
    // The sewn heading sits flush inside the rail.
    const pleat = T.MathUtils.smoothstep((1 - v) * h, 0.065, 0.29);
    a.setXYZ(i, u, a.getY(i) + 0.009 * Math.sin(t) * (1 - v), r * pleat);
  }
  geo.computeVertexNormals();
  return mesh(g, geo, mat, x, h * 0.5, z, angle);
}
