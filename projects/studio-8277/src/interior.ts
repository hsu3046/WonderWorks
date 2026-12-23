// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {
  ball,
  box,
  cyl,
  group,
  half,
  line,
  mesh,
  paint,
  pi,
  sheet,
  v,
  type Parent,
  type Mat,
  type Palette,
} from './model';
import type { Plan } from './plan';
export type Rect = [number, number, number, number];
function cabinet(g: Parent, m: Palette, mat: Mat, w: number, h: number, d: number, doors: number) {
  for (const i of [-1, 1])
    for (const j of [-1, 1]) cyl(g, m.black, i * (w / 2 - 0.082), 0.055, j * (d / 2 - 0.06), 0.023, 0.11);
  box(g, mat, 0, h / 2 + 0.05, 0, w, h - 0.1, d, 0.007);
  for (let i = 0; i < doors; i++) {
    const x = ((i + 0.5) * w) / doors - w / 2,
      n = i === 0 && doors > 2 ? 3 : 1;
    for (let j = 0; j < n; j++) {
      const y = 0.1 + ((j + 0.5) * (h - 0.1)) / n;
      box(g, mat, x, y, d / 2 + 0.01, w / doors - 0.006, (h - 0.1) / n - 0.006, 0.02, 0.002);
      ball(
        g,
        m.dark,
        x + (n === 3 ? 0 : (i % 2 ? -1 : 1) * (w / doors / 2 - 0.04)),
        n === 3 ? y : h - 0.078,
        d / 2 + 0.028,
        0.011,
      );
    }
  }
}
function speaker(g: Parent, m: Palette, x: number, y: number, z: number) {
  const body = group(g, 'Monitor', x, y, z);
  box(body, m.black, 0, 0.403, 0, 0.238, 0.806, 0.26, 0.009);
  box(body, m.black, 0, 0.903, 0, 0.172, 0.192, 0.17, 0.008);
  for (const [a, r] of [
    [0.16, 0.024],
    [0.37, 0.092],
    [0.57, 0.08],
    [0.71, 0.029],
    [0.91, 0.054],
  ]) {
    const z = a > 0.81 ? 0.093 : 0.135;
    cyl(body, m.dark, 0, a, z, r, 0.014, 40).rotation.x = half;
    cyl(body, m.black, 0, a, z + 0.011, 0.79 * r, 0.017, 36, 0.35 * r).rotation.x = half;
    ball(body, m.dark, 0, a, z + 0.022, 0.32 * r, 0.32 * r, 0.014);
  }
}
export function furnish(g: Parent, fixed: Parent, m: Palette, p: Plan) {
  const { X, A, B, J, Y, F, H, W, Z, T: back, C } = p;
  const obstacles: Rect[] = [],
    stop = (...rect: Rect) => obstacles.push(rect);
  const couch = paint('Ribbed chenille', '#29282b', 'cloth'),
    carpet = paint('Rug', '#595955', 'cloth');
  // Main worktop sits just in front of the column line.
  const w = B - A - C - 0.51,
    x = B - C / 2 - w / 2 - 0.04,
    z = F - 0.765;
  const bench = group(g, 'Cutting table', x, 0, z);
  stop(x, z, w, 1.28);
  box(bench, m.dark, 0, 0.858, 0, w, 0.032, 1.28);
  box(bench, m.white, 0, 0.88, 0, w, 0.018, 1.28);
  for (const i of [-1, 0, 1]) {
    for (const j of [-1, 1]) {
      const u = (w / 2 - 0.069) * i,
        t = j * 0.565;
      box(bench, m.alloy, u, 0.467, t, 0.04, 0.762, 0.042);
      box(bench, m.alloy, u, 0.111, t, 0.074, 0.023, 0.068);
      cyl(bench, m.black, u, 0.05, t, 0.05, 0.033).rotation.z = half;
      cyl(bench, m.red, u, 0.05, t, 0.036, 0.039).rotation.z = half;
      for (const k of [-1, 1]) if (i * k <= 0) line(bench, m.dark, [u, 0.675, t], [u + k * 0.167, 0.85, t], 0.011);
    }
  }
  for (const y of [0.188, 0.47, 0.79]) box(bench, m.oak, 0, y, 0, w - 0.18, 0.024, 1.07);
  for (const i of [-1, 0, 1]) box(bench, m.oak, i * (w / 2 - 0.116), 0.49, 0, 0.028, 0.61, 1.07);
  for (const i of [1, -1]) box(bench, m.oak, -w * 0.235, 0.489, 0.545 * i, w / 2 - 0.114, 0.615, 0.024);
  const side = x - w * 0.5 - 0.12;
  for (const j of [-1, 1]) box(bench, m.white, side - x, 0.395, j * 0.434, 0.191, 0.79, 0.192);
  for (const y of [0.79, 1.07]) box(bench, m.white, side - x, y, 0, 0.192, 0.034, 1.05);
  for (const j of [-1, 0, 1]) box(bench, m.white, side - x, 0.93, j * 0.435, 0.03, 0.28, 0.034);
  stop(side, z, 0.21, 1.06);
  // Lounge faces the olive wall. The rice paper shade has actual circumferential ribs.
  const lz = F + 1.115;
  const hi = group(g, 'Stereo', 0.25, 0, lz, half);
  cabinet(hi, m, m.wood, 1.67, 0.59, 0.398, 4);
  for (const i of [-1, 1]) speaker(hi, m, 0.676 * i, 0.594, 0);
  box(hi, m.dark, 0, 0.67, 0, 0.409, 0.15, 0.275, 0.008);
  for (let j = 0; j < 2; j++) box(hi, m.black, 0, 0.639 + j * 0.064, 0.141, 0.399, 0.057, 0.022);
  for (const j of [-1, 1]) cyl(hi, m.alloy, j * 0.151, 0.701, 0.16, 0.017, 0.019).rotation.x = half;
  stop(0.25, lz, 0.47, 1.67);
  const sofaX = X - 0.886;
  box(g, carpet, sofaX * 0.53, 0.009, lz + 0.135, sofaX * 0.87, 0.018, 1.92);
  const sofa = group(g, 'Sofa', sofaX, 0, lz + 0.134, -half);
  box(sofa, couch, 0, 0.247, 0, 2.075, 0.285, 0.87, 0.067);
  for (const i of [-1, 1]) {
    box(sofa, couch, i * 0.942, 0.394, 0.017, 0.206, 0.54, 0.91, 0.056);
    for (const j of [-1, 1]) cyl(sofa, m.alloy, i * 0.906, 0.063, j * 0.31, 0.024, 0.126);
    box(sofa, couch, i * 0.417, 0.395, 0.108, 0.833, 0.158, 0.652, 0.057);
    box(sofa, couch, i * 0.42, 0.576, -0.235, 0.845, 0.405, 0.221, 0.083).rotation.x = -0.122;
  }
  box(sofa, couch, 0, 0.45, -0.376, 2.08, 0.606, 0.166, 0.055);
  stop(sofaX, lz + 0.134, 0.94, 2.08);
  const table = group(g, 'Coffee table', sofaX * 0.53, 0, lz + 0.12, half);
  box(table, m.glass, 0, 0.386, 0, 1, 0.019, 0.56, 0.008);
  for (const j of [-1, 1]) {
    box(table, m.oak, 0, 0.372, j * 0.28, 1.043, 0.033, 0.023);
    box(table, m.oak, j * 0.51, 0.372, 0, 0.022, 0.033, 0.56);
    for (const i of [-1, 1]) line(table, m.oak, [j * 0.46, 0.38, i * 0.285], [j * 0.46, 0, -i * 0.25], 0.018);
  }
  box(table, m.wood, 0, 0.117, 0, 0.914, 0.016, 0.46);
  stop(sofaX * 0.53, lz + 0.12, 0.6, 1.03);
  const lamp = group(fixed, 'Washi pendant', sofaX * 0.58, 1.988, lz + 0.12);
  line(lamp, m.white, [0, 0, 0], [0, H - 1.988, 0], 0.005);
  cyl(lamp, m.grey, 0, H - 2.023, 0, 0.065, 0.07);
  const paper = paint('Washi', '#fdf9e9', 'cloth');
  paper.emissive.set('#e4d6b5');
  paper.emissiveIntensity = 0.18;
  const profile: T.Vector2[] = [];
  for (let i = 0; i <= 360; i++) {
    const a = (i / 360 - 0.5) * 2.92;
    profile.push(new T.Vector2(0.443 * Math.cos(a) ** 0.79 + 0.002 * Math.sin((i * pi) / 3), 0.396 * Math.sin(a)));
  }
  mesh(lamp, paper, new T.LatheGeometry(profile, 64));
  // Painted arches and elliptical meeting table.
  const tx = (X + J) * 0.5,
    tz = Z - 0.82;
  const meeting = group(g, 'Meeting table', tx, 0, tz);
  const top = cyl(meeting, m.white, 0, 0.746, 0, 1, 0.029, 88);
  top.scale.set(0.945, 1, 0.423);
  for (const i of [-1, 1])
    for (const j of [-1, 1]) line(meeting, m.alloy, [i * 0.636, 0, j * 0.223], [i * 0.55, 0.733, j * 0.17], 0.013);
  stop(tx, tz, 1.89, 0.846);
  const chair = (u: number, h: number, a: number, mat: Mat) => {
    const seat = group(g, 'Dining chair', u, 0, h, a);
    for (const i of [-1, 1]) line(seat, m.alloy, [i * 0.167, 0.44, -0.164], [i * 0.167, 0.69, -0.196], 0.008);
    box(seat, mat, 0, 0.455, 0, 0.426, 0.039, 0.422, 0.017);
    sheet(seat, mat, 28, 18, (s, t) =>
      v((s - 0.5) * 0.437, 0.81 - 0.346 * t, -0.23 + 0.059 * (s * 2 - 1) ** 2 + 0.035 * t),
    );
    for (const j of [-1, 1])
      for (const k of [-1, 1])
        line(seat, m.alloy, [j * 0.215, 0, k * 0.201], [j * 0.176, 0.449, k * 0.163], 0.011);
    stop(u, h, 0.46, 0.48);
  };
  m.black.side = m.white.side = T.DoubleSide;
  for (const i of [-1, 1]) chair(tx + i * 0.454, tz + 0.495, pi, m.black);
  chair(tx - 0.16, tz - 0.506, 0, m.white);
  const orange = paint('Mandarin', '#db682e');
  orange.side = T.DoubleSide;
  chair(tx - 0.97, tz, half, orange);
  const vanity = group(g, 'Vanity', p.office.left - 0.321, 0, Z + 1.03, -half);
  box(vanity, m.black, 0, 0.766, 0, 1.31, 0.033, 0.482, 0.009);
  for (const j of [-1, 1]) {
    box(vanity, m.white, j * 0.464, 0.684, 0, 0.345, 0.118, 0.447, 0.006);
    ball(vanity, m.alloy, j * 0.464, 0.686, 0.234, 0.014);
    for (const k of [-1, 1]) cyl(vanity, m.white, j * 0.575, 0.323, k * 0.17, 0.022, 0.646, 12, 0.014);
    box(vanity, m.white, j * 0.247, 1.14, -0.143, 0.03, 0.718, 0.037);
  }
  box(vanity, m.white, 0, 1.14, -0.148, 0.522, 0.744, 0.028, 0.014);
  box(vanity, paint('Silvered glass', '#b8bfbb', '', 0.15), 0, 1.14, -0.126, 0.468, 0.688, 0.012);
  stop(p.office.left - 0.321, Z + 1.03, 0.52, 1.31);
  const dresser = group(g, 'Sideboard', X - 0.298, 0, Z - 0.196, -half);
  cabinet(dresser, m, m.black, 0.86, 0.791, 0.402, 2);
  stop(X - 0.298, Z - 0.196, 0.472, 0.86);
  // Empty fixed shelving in the curtained bay and at the second post.
  for (let i = 0; i < 6; i++)
    box(g, m.alloy, (W + Y) / 2, 0.135 + i * 0.393, back - 0.28, W - Y - 0.16, 0.031, 0.502);
  for (const x of [Y + 0.085, (W + Y) / 2, W - 0.085])
    for (const z of [back - 0.055, back - 0.518]) box(g, m.alloy, x, 1.171, z, 0.023, 2.342, 0.023);
  stop((W + Y) / 2, back - 0.28, W - Y, 0.56);
  box(g, m.red, B + C * 0.5 + 0.086, 0.734, F, 0.057, 1.468, 0.35);
  for (let i = 0; i < 5; i++) box(g, m.red, B + C * 0.5 + 0.126, 0.019 + 0.321 * i, F, 0.26, 0.026, 0.39);
  stop(B + C * 0.5 + 0.126, F, 0.26, 0.39);
  for (const { x, z, w, d } of p.office.furniture) stop(x, z, w, d);
  return obstacles;
}

// Project soft contacts onto the slab. Keep both states so hiding props also clears their shadows.
export function contacts(floor: Parent, rects: Rect[]) {
  const attr = (floor.children[0] as T.Mesh).geometry.attributes;
  const color = attr.color,
    base = color.array.slice(),
    shaded = base.slice();
  for (let i = 0; i < color.count; i++) {
    if (attr.normal.getY(i) < 0.99) continue;
    const x = attr.position.getX(i),
      z = attr.position.getZ(i);
    let ao = 0;
    for (const [cx, cz, w, d] of rects) {
      const u = Math.abs(x - cx),
        v = Math.abs(z - cz);
      const dist = Math.hypot(Math.max(0, u - w / 2), Math.max(0, v - d / 2));
      if (dist > 1.15) continue;
      const under = Math.hypot(Math.max(0, u - w * 0.34), Math.max(0, v - d * 0.34));
      ao += 0.39 * Math.exp(-4.2 * dist) + 0.26 * Math.exp(-8 * under);
    }
    for (let j = 0; j < 3; j++) shaded[i * 3 + j] *= Math.max(0.23, 1 - ao);
  }
  return (on: boolean) => {
    color.array.set(on ? shaded : base);
    color.needsUpdate = true;
  };
}
