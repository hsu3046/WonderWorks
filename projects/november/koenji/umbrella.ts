// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { Kit, shade, steel } from './geometry';
import { tex } from '../shared/studio';

const tau = Math.PI * 2;
const ribs = 8;
const pleat = (angle: number, t: number) =>
  angle * ribs - 5.8 * (1 - t) ** 1.6 + 0.23 * Math.sin(t * 15 + angle);
const cinch = (t: number) => Math.exp(-(((t - 0.762) / 0.053) ** 2));

// The ribs converge at the ferrule. Cloth winds round them and fans out above the strap.
function panel(angle: number, t: number) {
  const phase = pleat(angle, t);
  const crease = (0.5 + 0.5 * Math.cos(phase)) ** 1.8;
  const gather = cinch(t);
  const height = 0.099 + 0.685 * t + t ** 12 * (0.029 * crease + 0.007 * Math.cos(angle * 3));
  const roll = 0.011 + 0.029 * Math.pow(t, 0.74) + 0.009 * Math.sin(Math.PI * t) + 0.012 * t ** 9;
  const r =
    (roll + t * (0.002 * Math.sin(4 * angle + t * 21) + 0.00095 * Math.cos(phase * 2 + t * 60))) *
    (0.78 + 0.28 * crease + 0.07 * Math.sin(phase)) *
    (1 - 0.31 * gather);
  return new T.Vector3(Math.cos(angle) * r, height, Math.sin(angle) * r);
}

function silk() {
  const around = 128,
    rows = 96;
  const pos: number[] = [],
    uv: number[] = [],
    col: number[] = [],
    index: number[] = [];
  for (let v = 0; v <= rows; v++) {
    const t = v / rows;
    for (let u = 0; u <= around; u++) {
      const a = (tau * u) / around;
      const point = panel(a, t);
      const f = 0.68 + 0.31 * Math.cos(pleat(a, t)) + 0.066 * Math.cos(2 * pleat(a, t));
      const tint = new T.Color(0x334871).multiplyScalar((0.45 + f) * (1 - cinch(t) * 0.55));
      pos.push(...point.toArray());
      uv.push(u / around, t);
      col.push(tint.r, tint.g, tint.b);
      if (u < around && v < rows) {
        const i = u + v * (around + 1),
          j = i + around + 1;
        index.push(i, j, i + 1, i + 1, j, j + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const weave = tex(512, 1024, (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, 512, 1024);
    c.fillStyle = '#18254838';
    for (let y = 0; y < 1024; y += 3) c.fillRect(0, y, 512, 1);
    for (let x = 0; x < 512; x += 4) c.fillRect(x, 0, 1, 1024);
    c.fillStyle = '#0e1939b0';
    for (let x = 0; x < 512; x += 64) c.fillRect(x, 0, 2, 1024);
    c.fillRect(0, 12, 512, 7);
    c.fillRect(0, 18, 512, 2);
    c.fillRect(0, 1006, 512, 4);
  });
  weave.anisotropy = 8;
  return [
    g,
    new T.MeshStandardMaterial({ map: weave, vertexColors: true, side: T.DoubleSide, roughness: 0.49 }),
  ] as const;
}

export function umbrella(k: Kit) {
  // One local axis for the ferrule, shaft, strap and bent handle. The crook rests on the column.
  const base = new T.Vector3(0.517, 0.003, -2.198);
  const axis = new T.Vector3(-0.297, 0.953, -0.062).normalize();
  const turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis);
  const p = (h: number, x = 0, z = 0) => new T.Vector3(x, h, z).applyQuaternion(turn).add(base).toArray();
  const brass = 0xc5934d,
    rubber = 0x171c23;
  const [canopy, fabric] = silk();
  k.put(canopy, fabric, ...base.toArray(), 1, 1, 1, turn);
  shade(k, base.x, base.z, 0.15, 0.126);
  k.bar(rubber, p(0), p(0.022), 0.009);
  k.bar(steel, p(0.022), p(0.88), 0.006);
  k.bar(rubber, p(0.079), p(0.116), 0.013);
  k.bar(brass, p(0.091), p(0.096), 0.0134);
  k.bar(0x1f2c4a, p(0.11), p(0.787), 0.011);
  // Short exposed rib ends inside the scalloped hem.
  for (let i = 0; i < ribs; i++) {
    const a = (tau * i) / ribs,
      at = panel(a, 1);
    const tip = at.clone().multiply(new T.Vector3(0.9, 1, 0.9));
    k.bar(0x202128, p(0.753, at.x * 0.48, at.z * 0.48), p(at.y + 0.006, tip.x, tip.z), 0.0032);
    k.dot(steel, ...p(at.y + 0.006, tip.x, tip.z), 0.006, 0.007, 0.006);
  }
  const tie = 0.621;
  k.bar(0xc79e68, p(tie - 0.017), p(tie + 0.017), 0.0315);
  for (const d of [-0.014, 0.014]) k.bar(0x745134, p(tie + d - 0.001), p(tie + d + 0.001), 0.0319);
  k.put(new T.BoxGeometry(0.012, 0.029, 0.027), 0x9a5f32, ...p(tie, 0.027, 0.011), 1, 1, 1, turn);
  k.bar(brass, p(tie, 0.028, 0.012), p(tie, 0.036, 0.016), 0.007);
  k.bar(steel, p(0.802), p(0.861), 0.008);
  k.bar(rubber, p(0.846), p(0.87), 0.013);
  k.bar(brass, p(0.862), p(0.872), 0.014);
  const curve = new T.CatmullRomCurve3(
    [
      [0, 0.871, 0],
      [0, 0.923, 0],
      [0.012, 0.963, -0.003],
      [0.039, 0.982, -0.012],
      [0.078, 0.984, -0.023],
      [0.109, 0.963, -0.033],
      [0.118, 0.931, -0.035],
      [0.117, 0.908, -0.035],
    ].map(([x, y, z]) => new T.Vector3(x, y, z)),
  );
  const wood = tex(192, 512, (c) => {
    c.fillStyle = '#893d20';
    c.fillRect(0, 0, 192, 512);
    for (let i = 0; i < 96; i++) {
      c.fillStyle = i % 3 === 0 ? '#fba25455' : '#4010054e';
      for (let j = 0; j < 192; j++) c.fillRect(j, i * 5.45 + Math.sin(j * 0.069 + i) * 2.2, 1, 2);
    }
  });
  k.put(
    new T.TubeGeometry(curve, 64, 0.0135, 16, false),
    new T.MeshStandardMaterial({ map: wood, roughness: 0.245 }),
    ...base.toArray(),
    1,
    1,
    1,
    turn,
  );
  k.bar(brass, p(0.91, 0.117, -0.035), p(0.904, 0.117, -0.035), 0.0137);
  k.dot(0x71351d, ...p(0.904, 0.117, -0.035), 0.027, 0.021, 0.027);
}
