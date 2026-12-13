// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { brass, chrome, paint, shadow, solid } from './materials';
import { hangingPosition, lockCount, salonRing } from './plan';
import {
  Batch,
  cards,
  contact,
  cylinder,
  group,
  half,
  lathe,
  lettering,
  mesh,
  pi,
  rods,
  tube,
  type XYZ,
} from './model';

const sides = 64;
const radius = 0.024;
const essence = lathe(
  [
    [0, 0],
    [0.021, 0],
    [0.023, 0.002],
    [radius, 0.011],
    [radius, 0.124],
    [0.023, 0.13],
    [0.02, 0.134],
    [0.017, 0.135],
    [0, 0.135],
  ],
  sides,
);
// Use tangent quarter ellipses for the heel and cap. The pole has a flat
// tangent so a small off-axis reflection cannot pinch into a dark star.
function quarter(cx: number, cy: number, rx: number, ry: number, start: number, steps: number) {
  const profile: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = start + (half * i) / steps;
    profile.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return profile;
}
const serum = lathe(
  [[0, 0], ...quarter(0.007, 0.022, 0.017, 0.022, -half, 10), [radius, 0.055], [0.023, 0.057], [0, 0.057]],
  sides,
);
// Thickness builds up at the rounded foot of the amber glass.
const amber = [];
const position = serum.getAttribute('position');
for (let i = 0; i < position.count; i++) {
  const h = position.getY(i);
  const absorb = 1 - T.MathUtils.smoothstep(h, 0.001, 0.028);
  amber.push(1 - absorb * 0.32, 1 - absorb * 0.48, 1 - absorb * 0.52);
}
serum.setAttribute('color', new T.Float32BufferAttribute(amber, 3));
const capProfile: [number, number][] = [[radius, 0.056], ...quarter(0, 0.065, radius, 0.0224, 0, 18)];
const cap = lathe(capProfile, sides);
const crown = cap.getAttribute('normal');
for (let i = capProfile.length - 1; i < crown.count; i += capProfile.length) crown.setXYZ(i, 0, 1, 0);

// All polished parts sample the same prefiltered room lighting.
const silver = solid(0xf4f0ed, 0.191, 0.96);
silver.name = 'Satin silver';
silver.envMapIntensity = 1.05;
const frost = solid(0xd9dacf, 0.36, 0.039);
const nectar = new T.MeshPhysicalMaterial({
  name: 'Amber serum',
  vertexColors: true,
  color: 0xebb663,
  metalness: 0.54,
  roughness: 0.255,
  envMapIntensity: 1.07,
  clearcoat: 1,
  clearcoatRoughness: 0.14,
  ior: 1.48,
});
// The print follows the same meridians as the bottle, including at grazing
// angles. A 25 micrometre ink layer separates the two surfaces in glTF.
function printBand(source: T.MeshBasicMaterial, columns: number) {
  const arc = (columns * 2 * pi) / sides;
  const ink = source.clone();
  ink.side = T.FrontSide;
  ink.polygonOffset = true;
  ink.polygonOffsetFactor = -1;
  ink.polygonOffsetUnits = -2;
  const r = radius + 0.000025;
  return new Batch(new T.CylinderGeometry(r, r, 1, columns, 1, true, -arc / 2, arc), ink);
}
const wordmark = lettering('SK-II', '#85282a', 'bold 104px Times New Roman', -3);
const fine = lettering('PITERA™', '#514438');
export class Products {
  frosted = new Batch(essence, frost);
  lids = rods(silver, 48);
  vials = new Batch(serum, nectar);
  domes = new Batch(cap, silver);
  rims = rods(brass, sides);
  marks = printBand(wordmark, 12);
  details = printBand(fine, 10);
  cast = cards(shadow);
  add(x: number, y: number, z: number, angle: number, small: boolean, s = 1) {
    if (small) {
      this.vials.put(x, y, z, s, s, s, 0, angle);
      this.domes.put(x, y, z, s);
      this.rims.put(x, y + 0.056 * s, z, 0.0243 * s, 0.002 * s, 0.0243 * s);
    } else {
      this.frosted.put(x, y, z, s, s, s, 0, angle);
      this.lids.put(x, y + 0.151 * s, z, 0.0217 * s, 0.036 * s, 0.0217 * s);
      this.rims.put(x, y + 0.133 * s, z, 0.022 * s, 0.001 * s, 0.022 * s);
    }
    const h = y + (small ? 0.041 : 0.103) * s;
    this.marks.put(x, h, z, s, 0.017 * s, s, 0, angle);
    this.details.put(x, h - 0.0105 * s, z, s, 0.0056 * s, s, 0, angle);
    const size = (small ? 0.068 : 0.084) * s;
    this.cast.put(x, y + 0.0003, z, size, size, 1, -half);
  }
  finish(parent: T.Group) {
    for (const b of Object.values(this)) if (b instanceof Batch) b.finish(parent);
  }
}
export function bottle(parent: T.Group, x: number, y: number, z: number, a: number, s = 1) {
  const bottles = new Products();
  bottles.add(x, y, z, a, false, s);
  bottles.finish(parent);
}

const rose = new T.MeshPhysicalMaterial({
  name: 'Rose bronze',
  color: 0xe5a085,
  metalness: 0.88,
  roughness: 0.268,
  envMapIntensity: 1.05,
  clearcoat: 0.5,
  clearcoatRoughness: 0.16,
});
// Prefilter the testing room's soft lighting once. Reflect tall diffusers,
// the ivory ceiling and the table instead of the default room's point-like boxes.
export function productLighting(pmrem: T.PMREMGenerator) {
  const room = new T.Scene();
  room.background = new T.Color(0x494044);
  const plane = new T.PlaneGeometry();
  function panel(x: number, y: number, z: number, w: number, h: number, tint: number, gain = 1) {
    const mat = new T.MeshBasicMaterial({ color: tint });
    mat.color.multiplyScalar(gain);
    const face = mesh(room, plane, mat, x, y, z);
    face.scale.set(w, h, 1);
    face.lookAt(0, 0, 0);
    return mat;
  }
  const lights = [
    panel(0, 3, 0, 6.2, 6.2, 0xf9f6f2, 0.91),
    panel(0, -1, 0, 7.2, 7.2, 0xffffff),
    panel(2.6, 0, 0, 4.4, 4.8, 0xe9dfcd),
    panel(-2.6, 0, 0, 3.3, 4.9, 0xbdb3ae),
    panel(-1.45, 0.22, 1.76, 1.22, 4.7, 0xfff8ef, 2.05),
    panel(-0.48, 0.25, -2.36, 0.68, 4.3, 0xfffbf8, 1.64),
    panel(0.83, 0, -2.27, 1.74, 4.65, 0xc8bdaf),
  ];
  // The plinth masks the light directly below. A soft horizon keeps the
  // reflected underside from becoming a solid band of colour.
  lights[1].map = paint(256, 256, (ctx) => {
    const pool = ctx.createRadialGradient(128, 128, 8, 128, 128, 137);
    pool.addColorStop(0, '#463933');
    pool.addColorStop(0.37, '#9a8884');
    pool.addColorStop(0.74, '#e1cec0');
    pool.addColorStop(1, '#86776f');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, 256, 256);
  });
  lights[3].map = paint(256, 256, (ctx) => {
    const falloff = ctx.createLinearGradient(0, 0, 256, 205);
    falloff.addColorStop(0, '#ffffff');
    falloff.addColorStop(0.53, '#eae9e8');
    falloff.addColorStop(1, '#787270');
    ctx.fillStyle = falloff;
    ctx.fillRect(0, 0, 256, 256);
  });
  const environment = pmrem.fromScene(room, 0.035, 0.1, 10, { size: 128 }).texture;
  for (const material of [nectar, rose, silver]) material.envMap = environment;
  plane.dispose();
  for (const mat of lights) {
    mat.map?.dispose();
    mat.dispose();
  }
}

const clear = new T.MeshPhysicalMaterial({
  name: 'Clear plinth',
  transmission: 0.95,
  thickness: 0.018,
  ior: 1.48,
  roughness: 0.1,
});
export function lock(parent: T.Group, x: number, y: number, z: number, angle: number) {
  const g = group(parent, 'Rose bronze lock', x, y, z, angle);
  cylinder(g, clear, 0, 0.006, 0, 0.115, 0.012, 96).scale.z = 0.079;
  const body = lathe(
    [
      [0, 0],
      ...quarter(0.039, 0.108, 0.105, 0.108, -half, 22),
      ...quarter(0.139, 0.184, 0.005, 0.005, 0, 6),
      [0, 0.189],
    ],
    128,
  );
  mesh(g, body, rose, 0, 0.011, 0).scale.z = 0.61;
  // Sweep the complete shackle as one tube, with no reflective seam at the bend.
  const path: XYZ[] = [
    [-0.087, 0.199, 0],
    [-0.087, 0.274, 0],
  ];
  for (let i = 0; i <= 20; i++) {
    const a = (i * pi) / 20;
    path.push([-0.087 * Math.cos(a), 0.289 + 0.087 * Math.sin(a), 0]);
  }
  path.push([0.087, 0.274, 0], [0.087, 0.199, 0]);
  tube(g, silver, path, 0.015, 96, 24);
  for (const side of [-1, 1]) cylinder(g, rose, 0.087 * side, 0.201, 0, 0.018, 0.004, 48);
  const tester = new Products();
  tester.add(0, 0.2001, 0, 0, true, 1.14);
  tester.finish(g);
  contact(g, 0, 0, 0, 0.45, 0.3);
  return g;
}
export function hangingLocks(parent: T.Group) {
  const pendant = new T.MeshPhysicalMaterial({
    name: 'Clear miniature lock',
    color: 0xfff4e9,
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    clearcoat: 0.7,
    envMapIntensity: 0.75,
  });
  const body = new Batch(
    lathe(
      [
        [0, 0],
        [0.013, 0.001],
        [0.021, 0.006],
        [0.025, 0.016],
        [0.025, 0.047],
        [0, 0.048],
      ],
      32,
    ),
    pendant,
  );
  const bail = new Batch(new T.TorusGeometry(0.016, 0.0035, 10, 24, pi), chrome);
  const fixing = solid(0xaa9883, 0.39, 0.66);
  const seat = rods(solid(0x74675e, 0.61, 0.25), 24);
  const bush = rods(fixing, 24);
  const collet = rods(solid(0x746759, 0.36, 0.48), 14);
  const drop = rods(solid(0x92531e, 0.29, 0.69), 24);
  const bead = new Batch(new T.TorusGeometry(0.024, 0.0013, 6, 32), chrome);
  const base = rods(brass, 24),
    shanks = rods(chrome),
    wires = rods(solid(0x8a7e75, 0.56, 0.26), 8);
  for (let i = 0; i < lockCount; i++) {
    const { x, y, z, angle, eye, start, end } = hangingPosition(i);
    body.put(x, y, z, 1, 1, 1, 0, angle);
    bail.put(x, y + 0.057, z, 1, 1, 1, 0, angle);
    for (const j of [-1, 1])
      shanks.put(
        x + j * Math.cos(angle) * 0.016,
        y + 0.052,
        z - j * Math.sin(angle) * 0.016,
        0.0035,
        0.011,
        0.0035,
      );
    base.put(x, y + 0.047, z, 0.0255, 0.0025, 0.0255);
    base.put(x, y + 0.004, z, 0.016, 0.005, 0.016);
    drop.put(x, y + 0.009, z, 0.019, 0.009, 0.019);
    bead.put(x, y + 0.016, z, 1, 1, 1, pi / 2);
    // The crimp overlaps the shackle. The cable ends inside the recessed ceiling gripper.
    const top = salonRing.ceiling;
    seat.put(x, top - 0.0009, z, 0.02, 0.002, 0.02);
    bush.put(x, top - 0.004, z, 0.016, 0.006, 0.016);
    bush.put(x, top - 0.013, z, 0.008, 0.015, 0.008);
    collet.put(x, top - 0.023, z, 0.0041, 0.008, 0.0041);
    collet.put(x, eye + 0.007, z, 0.0031, 0.016, 0.0031);
    wires.put(x, (start + end) / 2, z, 0.00115, end - start, 0.00115);
  }
  for (const b of [body, bail, base, shanks, wires, seat, bush, collet, drop, bead]) b.finish(parent);
}
