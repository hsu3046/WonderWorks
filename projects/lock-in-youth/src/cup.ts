// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';

// Profiles in millimetres, measured up from the counter. The back seam
// puts the centre of the paper artwork exactly on the front meridian.
function turn(points: [number, number][], segments = 80) {
  return new T.LatheGeometry(
    points.map(([r, h]) => new T.Vector2(r / 1000, h / 1000)),
    segments,
    -Math.PI,
  );
}

export function cupParts() {
  // The liquid catches the light at the foot. Shade the surface directly
  // below the insert, which would otherwise show up as a flat red disc.
  const fill: [number, number, number][] = [
    [0, 0.85, 0x6a0207],
    [33.9, 0.85, 0x9e0f08],
    [34.5, 0.94, 0xc42312],
    [34.85, 1.5, 0xbf1809],
    [35.4, 6.6, 0x980704],
    [35.9, 7.4, 0x540404],
    [37.68, 7.55, 0x600408],
    [38.27, 8.15, 0x8c1615],
    [39.67, 21.6, 0x711211],
    [46.2, 96, 0xae5138],
    [47.51, 102.45, 0xd3a584],
    [47.21, 102.16, 0xe7c8a5],
    [43, 102, 0xe1b995],
    [30, 102, 0xaf7950],
    [14, 102, 0x875432],
    [0, 102, 0x854f2f],
  ];
  const drink = turn(fill.map(([r, y]) => [r, y]));
  const colours = fill.map(([, , hex]) => new T.Color(hex));
  const tint = new Float32Array(drink.attributes.position.count * 3);
  for (let i = 0; i < drink.attributes.position.count; i++) colours[i % colours.length].toArray(tint, 3 * i);
  drink.setAttribute('color', new T.BufferAttribute(tint, 3));
  // Rolled rim, two retaining beads and the open lip of a snap-on lid.
  // A single continuous skin lets the crimped dessert liner show through.
  const cup = turn([
    [0, 0.32],
    [32, 0.32],
    [34, 0],
    [34.9, 0],
    [35.6, 0.74],
    [36.2, 6.65],
    [38.35, 6.89],
    [39, 7.45],
    [40.4, 21.52],
    [48.7, 104.35],
    [50.32, 123.5],
    [50.52, 124.3],
    [52.2, 124.7],
    [54.5, 124.8],
    [59.6, 125.6],
    [60, 126.1],
    [58.6, 126.28],
    [57.75, 127.2],
    [57.68, 128.65],
    [58.35, 129.5],
    [58.45, 130.2],
    [57.75, 131.25],
    [57.63, 132.42],
    [58.14, 133.5],
    [58.08, 134.25],
    [57.1, 135.42],
    [56.89, 137.57],
    [56.38, 138.52],
    [55.39, 138.94],
    [54.6, 138.55],
    [54.1, 137.4],
    [53.74, 136.32],
    [51.12, 135.86],
    [41, 135.86],
    [40.08, 135.22],
    [39.86, 133.37],
    [38.5, 114],
    [38.9, 113.1],
    [38.79, 112.55],
    [38.18, 112],
    [38.06, 111],
    [36.25, 109.3],
    [35, 108.9],
    [32, 108.9],
    [30, 108.15],
    [27, 108.15],
    [26, 108.9],
    [23, 109.1],
    [0, 109.1],
  ]);

  const sleeve = turn([
    [40.5, 21.9],
    [41, 21.32],
    [41.48, 21.35],
    [41.82, 21.94],
    [50.07, 104.45],
    [49.88, 105.14],
    [49.37, 105.33],
    [48.95, 105.15],
    [48.78, 104.67],
    [40.5, 21.9],
  ]);
  const { position, uv } = sleeve.attributes;
  for (let i = 0; i < position.count; i++) {
    // Keep the inside blank. Vertical UVs track height rather than bevel count.
    uv.setY(i, i % sleeve.parameters.points.length >= 8 ? 0 : (position.getY(i) - 0.021) / 0.085);
  }
  // Crimp the insert and lower its front edge to expose the topping.
  const liner = turn(
    [
      [19, 109.1],
      [23, 109.5],
      [27, 113.8],
      [30.7, 122],
      [32.5, 131],
      [35, 146],
    ],
    160,
  );
  const p = liner.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const angle = Math.atan2(p.getX(i), p.getZ(i));
    const height = (p.getY(i) - 0.1091) / 0.037;
    const pleat = Math.cos(20 * angle);
    const scale = 1 + 0.043 * pleat * height;
    const edge = 0.0011 * pleat + 0.0015 * Math.sin(3 * angle) - 0.005 * Math.cos(angle);
    p.setXYZ(i, 0.0033 + scale * p.getX(i), p.getY(i) + edge * height * height, scale * p.getZ(i));
  }
  liner.computeVertexNormals();
  return { drink, cup, sleeve, liner };
}

// A soft, slightly squared mound rests on the flat centre of the liner.
export const jellyCentre = { x: 0.006, y: 0.1295 };
export function jellyShape(random: () => number) {
  const field = new SimplexNoise({ random });
  const geo = new T.SphereGeometry(1, 56, 36);
  const p = geo.attributes.position;
  const tint = new T.Color();
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const coarse = field.noise3d(3 * x, 3 * y, 3 * z);
    const fine = field.noise3d(13 * x, 13 * y, 13 * z);
    const r = 1 + 0.019 * coarse + 0.006 * fine;
    const width = 0.0251 * (1 + 0.14 * y * y) * r;
    const h = Math.max(0.1091 - jellyCentre.y, y * 0.022 * r);
    p.setXYZ(i, x * width, h, z * width);
    const shade = 0.6 + 0.4 * T.MathUtils.smoothstep(y, -0.84, 0.35);
    tint.setRGB(1, 0.96 + 0.04 * fine, 0.88 + 0.1 * coarse).multiplyScalar(Math.min(1, shade + coarse * 0.09));
    tint.toArray(colors, i * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// A bent strip of split bamboo. Separate the two crossings in depth so the
// loop stays legible in profile as well as from the front.
export function knotPick() {
  const path = [
    [4, 129, 0],
    [10.5, 153, 0],
    [17, 178, 0],
    [19, 183, 1.5],
    [23.9, 187.9, 2.1],
    [24.8, 191.7, 1.8],
    [22.3, 195.7, 0.3],
    [16.8, 196.7, -1.3],
    [12.8, 193.1, -2.2],
    [13.9, 187.1, -2.5],
    [18.2, 181.2, -1.1],
    [20.7, 173.6, -1.45],
  ].map(([x, y, z]) => new T.Vector3(x, y, z).multiplyScalar(0.001));
  const curve = new T.CatmullRomCurve3(path);
  const geo = new T.TubeGeometry(curve, 64, 0.00135, 8, false);
  const a = geo.attributes.position;
  const tint = new T.Color();
  const colours = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) {
    const t = geo.attributes.uv.getX(i);
    const c = curve.getPointAt(t);
    const twist = T.MathUtils.smoothstep(t, 0.39, 0.88);
    const bend = Math.exp(-(((t - 0.59) / 0.054) ** 2));
    const width = 1 - 0.16 * twist + 0.18 * Math.sin(t * 30) * twist + 0.76 * bend;
    const fibre = Math.cos(geo.attributes.uv.getY(i) * 4 * Math.PI);
    tint
      .setRGB(1, 0.93, 0.83)
      .multiplyScalar(Math.min(1, 0.88 + 0.09 * fibre + 0.19 * bend - 0.18 * twist))
      .toArray(colours, 3 * i);
    a.setXYZ(
      i,
      c.x + (a.getX(i) - c.x) * width,
      c.y + (a.getY(i) - c.y) * width,
      c.z + (a.getZ(i) - c.z) * 0.56,
    );
  }
  geo.setAttribute('color', new T.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  // Rotate each pick around the piercing point, not around the cup base.
  return geo.translate(0, -jellyCentre.y, 0);
}
