// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {
  bake,
  ball,
  box,
  cyl,
  finishes,
  glow,
  group,
  half,
  line,
  mesh,
  paint,
  pi,
  random,
  sheet,
  v,
  type Parent,
  type Mat,
  type Palette,
} from './model';
import type { Plan } from './plan';
import { furnish, contacts } from './interior';
import { buildOffice } from './office';

export function curtain(
  g: Parent,
  m: Mat,
  x: number,
  z: number,
  w: number,
  h: number,
  folds: number,
  a = 0,
  depth = 0.056,
) {
  const rack = group(g, 'Curtain', x, 0, z, a);
  m.side = T.DoubleSide;
  sheet(rack, m, folds * 13, 26, (u, t) => {
    const phase =
      u * pi * 2 * folds +
      0.94 * Math.sin(u * 18 + t) +
      0.28 * Math.sin(u * 45 + t * 4) +
      0.3 * Math.cos(t * 5.4 + u * 24);
    return v(
      (u - 0.5) * w * (0.95 + 0.05 * t) + 0.008 * Math.sin(t * 6 + u * 6),
      h * (1 - t) + t * (0.041 + 0.013 * Math.sin(phase + 0.7) + 0.008 * Math.cos(35 * u)),
      depth * (Math.sin(phase) + 0.24 * Math.sin(phase * 2 + 1) + 0.25 * Math.sin(u * 16 + t * 3)) + 0.035 * t * t,
    );
  });
  for (let i = 0; i < folds; i++)
    box(rack, m, ((i + 0.5 - folds * 0.5) * w * 0.95) / folds, h - 0.023, 0, 0.014, 0.044, 0.019);
}
function frame(g: Parent, m: Palette, x: number, y: number, z: number, w: number, h: number, style = 0, a = 0) {
  const r = group(g, 'Sash', x, y, z, a);
  for (const i of [-1, 1]) {
    box(r, m.grey, (i * (w - 0.05)) / 2, h / 2, 0, 0.05, h, 0.092);
    box(r, m.grey, 0, i > 0 ? h - 0.024 : 0.024, 0, w, 0.048, 0.1);
    box(r, m.white, 0, i > 0 ? h - 0.05 : 0.05, 0.045, w, 0.011, 0.018);
  }
  box(r, m.white, 0, -0.01, 0.041, w + 0.05, 0.023, 0.22);
  box(r, m.grey, 0, h / 2, 0.01, 0.055, h, 0.08);
  box(r, m.glass, 0, h / 2, -0.02, w - 0.07, h - 0.08, 0.009);
  if (style === 0) {
    box(r, m.grey, 0, h * 0.39, 0.02, w, 0.065, 0.085);
    box(r, m.white, 0, h * 0.39 + 0.035, 0.044, w, 0.01, 0.045);
    for (const j of [-1, 1]) {
      const pos = j * w * 0.25;
      box(r, m.grey, pos, h * 0.205, 0, 0.048, h * 0.37, 0.07);
      box(r, m.alloy, pos, h * 0.21, 0.042, 0.023, 0.092, 0.024, 0.007);
      line(r, m.dark, [pos, h * 0.21, 0.058], [pos + j * 0.034, h * 0.26, 0.059], 0.008);
      for (const sign of [-1, 1]) box(r, m.alloy, pos + sign * 0.011, h * 0.197, 0.041, 0.003, h * 0.35, 0.009);
    }
  } else if (style === 1) {
    for (const i of [-1, 1]) box(r, m.grey, i * w * 0.25, h / 2, 0.04, 0.014, h, 0.012);
    for (let i = 1; i < 4; i++) box(r, m.grey, 0, (h * i) / 4, 0.042, w, 0.013, 0.012);
    box(r, m.white, 0, h, 0.086, w + 0.045, 0.076, 0.084);
    for (const i of [0, 0.013]) line(r, m.grey, [w / 2 - i, h, 0.082], [w / 2 - i, 0.14, 0.088], 0.0025);
  } else {
    const blinds = paint('Venetian blind', '#9ea8b4');
    for (let i = 0; i < 63; i++)
      box(r, blinds, 0, (h * (i + 0.75)) / 63, 0.06, w - 0.066, 0.006, h / 55).rotation.x = 1.15;
    for (const i of [-0.4, 0.4]) line(r, m.white, [i * w, 0, 0.077], [i * w, h, 0.077], 0.003);
  }
}
function ceiling(g: Parent, m: Palette, p: Plan) {
  const { W, F, H, Z, T: depth, A, B, C, K, X, Y } = p;
  box(g, m.roof, W / 2, H + 0.06, depth / 2, W + 0.32, 0.12, depth + 0.32);
  for (const u of [A * 0.5, (A + B) * 0.5, (W + B) * 0.5]) {
    const pipe = new T.CatmullRomCurve3([
      v(u, H - 0.04, 2.6),
      v(u + 0.24, H - 0.046, 2.56),
      v(u + 1.19, H - 0.038, 2.56),
      v(u + 1.27, H - 0.03, 2.63),
      v(u + 1.3, H - 0.035, F - 0.23),
    ]);
    mesh(g, m.grey, new T.TubeGeometry(pipe, 25, 0.008, 8));
    for (let j = 1; j <= 4; j++) box(g, m.grey, u + 1.28, H - 0.028, 2.65 + j * 0.61, 0.092, 0.023, 0.04);
  }
  for (let i = 0; i < 2; i++) {
    const d = 0.18 - i * 0.039;
    mesh(g, m.grey, new T.TorusGeometry(d, 0.008, 6, 35), B - 0.98, H - K + 0.056, F + 0.48 + i * 0.012);
  }
  const beam = (x: number, z: number, w: number, d: number, k = K) => box(g, m.wall, x, H - k / 2, z, w, k, d);
  for (const i of [A, B]) beam(i, F / 2, C * 0.83, F);
  beam(W / 2, F, W, C * 0.91);
  beam(X / 2, Z, X, 0.26, K * 0.85);
  beam(Y + (W - Y) / 2, Z, W - Y, 0.28, K * 0.7);
  for (const x of [0.19, A - 0.29, A + 0.24, B - 0.23, B + 0.23, W - 0.2]) {
    line(g, m.grey, [x, H - 0.033, 0.05], [x, H - 0.033, F - 0.16], 0.014);
    box(g, m.white, x, H - 0.024, F * 0.49, 0.028, 0.025, F - 0.4);
  }
  for (const x of [A / 2, (A + B) / 2, (B + W) / 2]) {
    cyl(g, m.grey, x, H - 0.027, 2.6, 0.077, 0.028);
    line(g, m.grey, [x, H - 0.026, 2.6], [x + 1.25, H - 0.026, 2.6], 0.011);
  }
  function strip(x: number, z: number, len: number, a = 0) {
    const r = group(g, 'Batten', x, H - 0.077, z, a);
    box(r, m.grey, 0, 0.025, 0, len, 0.048, 0.059);
    box(r, m.led, 0, -0.005, 0, len - 0.042, 0.022, 0.046);
  }
  for (const z of [F + 0.58, F + 1.97, Z - 0.34]) {
    strip(1.65, z, 2.62);
    strip((A + B) / 2, z, 2.52);
    strip(W - 1.58, z, 1.72);
  }
  strip(1.68, Z + 0.9, 1.22);
  strip(6, Z + 0.9, 1.22);
  for (const x of [A - 0.12, B + 0.06]) {
    line(g, m.wall, [x, H - K + 0.1, F - 0.6], [x, H - K + 0.1, Z], 0.059, 24);
    line(g, m.grey, [x + 0.05, H - K + 0.125, F - 0.6], [x + 0.05, H - K + 0.125, Z], 0.013);
    for (const z of [F + 0.22, F + 1.58, Z - 0.22]) {
      line(g, m.alloy, [x, H, z], [x, H - K + 0.1, z], 0.006);
      line(g, m.grey, [x, H - K + 0.1, z], [x, H - K + 0.1, z + 0.032], 0.066, 24);
    }
  }
  for (const z of [F + 0.27, F + 0.43]) line(g, m.grey, [A, H - K + 0.105, z], [B, H - K + 0.105, z], 0.025);
  for (const [x, z] of [
    [(A + B) * 0.5, F * 0.55],
    [(A + B) * 0.47, F + 1.35],
  ]) {
    const y = H - (z < F ? 0.18 : 0.41);
    box(g, m.grey, x, y + (H - y) * 0.5, z, 0.745, H - y, 0.745, 0.045);
    box(g, m.wall, x, y, z, 0.91, 0.062, 0.91, 0.029);
    box(g, m.dark, x, y - 0.034, z, 0.51, 0.009, 0.51);
    for (let i = -9; i <= 9; i++) {
      box(g, m.grey, x + i * 0.027, y - 0.043, z, 0.011, 0.019, 0.517);
      box(g, m.grey, x, y - 0.044, z + i * 0.027, 0.517, 0.018, 0.011);
    }
    for (const i of [-1, 1])
      for (const axis of [0, 1]) {
        const u = x + axis * i * 0.351,
          q = z + (1 - axis) * i * 0.351;
        box(g, m.black, u, y - 0.033, q, axis ? 0.041 : 0.59, 0.005, axis ? 0.59 : 0.041);
        box(g, m.grey, u, y - 0.038, q, axis ? 0.033 : 0.59, 0.007, axis ? 0.59 : 0.033);
      }
    line(g, m.grey, [x, y + 0.12, z], [x + 1.6, y + 0.12, z], 0.032);
  }
}
function exterior(g: Parent) {
  const rand = random(277);
  const sky = glow('Sky', '#e7f5ff', 2.35);
  box(g, sky, 0, 4, -32, 90, 50, 0.1);
  box(g, sky, -32, 4, 0, 0.1, 50, 90);
  for (const k of [0, 1]) {
    const row = group(g, 'Neighbourhood', 0, 0, 0, k ? half : 0);
    const pane = glow('Reflected sky', '#c6dcec', 1.29),
      concrete = glow('Parapet', '#e9e7e3', 1.1),
      steel = glow('Steel', '#98a5b4', 1.09);
    for (let i = -4; i <= 4; i++) {
      const x = 9 * i,
        z = -7 - rand() * 6,
        h = 1 + rand() * 4;
      const wall = glow('Facade', i % 2 ? '#debab1' : '#dce2e5', 1.13);
      box(row, wall, x, h - 6, z - 2, 8.4, 12, 4);
      if (i % 2) for (let k = 0; k < 64; k++) box(row, concrete, x, h - 0.09 * k, z, 8.39, 0.006, 0.012);
      for (const j of [-1, 1]) {
        box(row, steel, x + 3.83 * j, h - 3, z, 0.048, 6, 0.19);
        box(row, concrete, x + 2.82 * j, h + 0.31, z - 1.04, 1.26, 0.721, 0.45);
        for (let k = 0; k < 8; k++) box(row, steel, x + 2.82 * j, h + 0.068 * k, z - 0.792, 1.15, 0.013, 0.04);
      }
      box(row, concrete, x, h, z, 8.59, 0.19, 0.26);
      box(row, concrete, x + 2, h + 0.35, z - 1.2, 2.6, 0.81, 1.48);
      for (let level = 0; level < 3; level++)
        for (const j of [-1, 0, 1]) {
          const y = h - 1.54 - 2.72 * level,
            u = x + j * 2.6;
          box(row, concrete, u, y, z, 2.28, 1.49, 0.1);
          box(row, pane, u, y, z + 0.061, 2.13, 1.32, 0.035);
          for (const dx of [-0.52, 0, 0.52]) box(row, steel, u + dx, y, z + 0.091, 0.037, 1.32, 0.024);
          box(row, steel, u, y - 0.35, z + 0.092, 2.18, 0.031, 0.026);
        }
      for (let j = 0; j < 4; j++) box(row, steel, x - 2 + j * 0.6, h + 0.39, z - 0.4, 0.024, 0.81, 0.024);
      for (let j = 0; j < 3; j++) box(row, steel, x - 1.1, h + 0.36 + j * 0.19, z - 0.4, 1.88, 0.023, 0.022);
    }
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 14; j++) {
        const pt = (t: number) => [
          t * 2 - 9,
          1.24 + i * 0.22 + 0.015 * (t - 7) ** 2 + 0.04 * i * t,
          -4 - i * 0.07,
        ];
        line(row, steel, pt(j), pt(j + 1), 0.009);
      }
  }
}
function backdrop(g: Parent, m: Palette, p: Plan) {
  const { H, F, W } = p;
  for (const [i, c] of ['#514e22', '#c4865c', '#3f3841', '#ac243b'].entries()) {
    const z = F * 0.395,
      x = W - 0.096 - i * 0.115,
      y = H - 0.25 + i * 0.033;
    const paper = paint('Colorama', c);
    cyl(g, paper, x, y, z, 0.056, 2.73, 32).rotation.x = half;
    if (i === 0) {
      box(g, paper, x - 0.051, y - 0.074, z, 0.01, 0.154, 2.72);
      cyl(g, m.dark, x - 0.051, y - 0.15, z, 0.012, 2.73).rotation.x = half;
    }
    for (const j of [-1, 1]) {
      cyl(g, m.dark, x, y, z + j * 1.395, 0.031, 0.093).rotation.x = half;
      box(g, m.alloy, x, (H + y) / 2, z + j * 1.433, 0.032, H - y, 0.025);
      cyl(g, m.alloy, x, y, z + j * 1.44, 0.051, 0.019).rotation.x = half;
    }
  }
  const y = H * 0.73,
    z = F - 0.35;
  cyl(g, m.red, W - 0.038, y, z, 0.138, 0.072, 64).rotation.z = half;
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6;
    box(g, m.white, W - 0.076, y + 0.111 * Math.cos(a), z + 0.111 * Math.sin(a), 0.003, 0.016, 0.005).rotation.x =
      a;
  }
  for (const [dy, dz] of [
    [0.074, -0.029],
    [-0.018, 0.094],
  ])
    line(g, m.white, [W - 0.079, y, z], [W - 0.079, y + dy, z + dz], 0.004);
}
export function create(p: Plan) {
  const { s, W, F, H, Z, T: back, A, B, C, K, L, V, U, D, Q, X, J, Y } = p;
  const root = new T.Group(),
    m = finishes(),
    ground = group(root, 'Slab'),
    shell = group(root, 'Walls'),
    roof = group(root, 'Ceiling'),
    props = group(root, 'Furniture'),
    city = group(root, 'Street'),
    fixed = group(root, 'Fixtures');
  box(ground, m.floor, W / 2, -0.083, back / 2, W + 0.28, 0.166, back + 0.28);
  const wall = (x: number, z: number, w: number, d: number, h = H, b = 0, mat = m.wall) =>
    box(shell, mat, x, b + h / 2, z, w, h, d);
  for (const [l, r] of [
    [0, A],
    [A, B],
    [B, W],
  ]) {
    const x = (l + r) / 2,
      w = r - l - 0.62;
    wall(x, -0.07, r - l, 0.14, L);
    wall(x, -0.07, r - l, 0.14, H - L - V, L + V);
    for (const j of [-1, 1]) {
      wall(x + j * (w / 2 + 0.155), -0.07, 0.31, 0.14);
      if (l !== A || j === -1)
        curtain(fixed, m.fabric, x + j * (w / 2 - 0.108), 0.135, l === A ? 0.56 : 0.48, H - 0.028, 8);
    }
    frame(shell, m, x, L, -0.054, w, V);
    box(fixed, m.white, x, H - 0.019, 0.116, w + 0.4, 0.038, 0.025);
  }
  curtain(fixed, m.fabric, (A + B) * 0.5 + 0.36, 0.172, (B - A) * 0.605, H - 0.012, 17, 0, 0.042);
  wall(W / 2, 0.025, W, 0.05, 0.105);
  for (const x of [A, B]) {
    wall(x, 0.073, C, 0.15);
    wall(x, F, C, C);
    wall(x, F, C + 0.022, C + 0.022, 0.113, 0, m.grey);
  }
  wall(-0.07, F / 2, 0.14, F);
  wall(W + 0.07, F * 0.5, 0.14, F);
  const end = W + 0.41;
  wall((W + end) / 2, F, end - W, 0.13);
  // Small entry return projects beyond the roll wall.
  const doorZ = F + 1.6;
  wall(end + 0.06, (F + Z) / 2, 0.12, Z - F);
  wall(W + 0.21, Z, 0.42, 0.12);
  // Leave a real recess at the door instead of covering it with the main wall.
  wall(W + 0.07, (Z + back) * 0.5, 0.14, back - Z);
  box(ground, m.floor, W + 0.34, -0.083, (F + Z) / 2, 0.4, 0.166, Z - F);
  box(roof, m.roof, W + 0.35, H + 0.06, (F + Z) / 2, 0.38, 0.12, Z - F);
  for (const z of [F + 0.37, F + 2.58]) {
    line(fixed, m.grey, [end - 0.04, H - 0.11, z], [end - 0.04, 0.94, z], 0.012);
    box(fixed, m.white, end - 0.046, 0.947, z, 0.057, 0.122, 0.081);
  }
  line(fixed, m.grey, [end - 0.04, H - 0.12, F], [end - 0.04, H - 0.12, Z], 0.014);
  line(fixed, m.grey, [end - 0.05, 2.45, F + 0.39], [end - 0.05, 2.45, F + 2.58], 0.017);
  line(fixed, m.grey, [end - 0.05, 2.45, F + 0.91], [end - 0.05, 2.02, F + 0.91], 0.012);
  const door = group(fixed, 'Entry', end - 0.022, 0, doorZ, -half);
  box(door, m.grey, 0, 1.022, 0, 1, 2.075, 0.06);
  box(door, m.white, 0, 1.025, 0.028, 0.91, 2.032, 0.038);
  for (const j of [-1, 1]) box(door, m.wall, 0.49 * j, 1.045, 0.05, 0.043, 2.09, 0.041);
  for (let i = 0; i < 5; i++) box(door, m.grey, 0, 1.46 + 0.062 * i, 0.049, 0.73, 0.006, 0.003);
  ball(door, m.alloy, -0.374, 0.91, 0.107, 0.044);
  box(door, m.alloy, -0.32, 1.986, 0.097, 0.193, 0.058, 0.081);
  box(door, paint('Exit', '#367960'), 0, 2.31, 0.05, 0.205, 0.17, 0.06);
  box(door, m.white, 0.041, 2.31, 0.084, 0.055, 0.128, 0.01);
  ball(door, m.white, -0.024, 2.352, 0.085, 0.013);
  line(door, m.white, [-0.024, 2.33, 0.085], [-0.045, 2.285, 0.085], 0.011);
  line(door, m.white, [-0.046, 2.29, 0.085], [-0.018, 2.255, 0.085], 0.007);
  line(door, m.white, [-0.046, 2.29, 0.085], [-0.081, 2.263, 0.085], 0.007);
  for (let i = 0; i < 3; i++) cyl(door, m.alloy, 0.46, 0.23 + 0.77 * i, 0.059, 0.012, 0.123);
  line(door, m.alloy, [-0.32, 2.01, 0.141], [-0.45, 2.089, 0.083], 0.011);
  for (const j of [-1, 1]) {
    line(
      fixed,
      m.alloy,
      [X * 0.16, 0.02, back - 0.27 + j * 0.19],
      [X * 0.16, 2.12, back - 0.27 + j * 0.19],
      0.014,
    );
    line(
      fixed,
      m.alloy,
      [X * 0.16, 2.12, back - 0.27 + j * 0.19],
      [X * 0.16, 2.12, back - 0.27 - j * 0.19],
      0.014,
    );
  }
  for (const y of [0.1, 1.08, 2.12])
    line(fixed, m.alloy, [0.159, y, back - 0.27], [X * 0.16, y, back - 0.27], 0.012);
  cyl(fixed, m.grey, 0.154, 1.07, back - 0.27, 0.014, 2.13);

  wall(1.255, F, 2.51, 0.117, H - 0.32);
  wall(1.255, F + 0.066, 2.51, 0.025, 0.1);
  wall(0.003, F * 0.8, 0.006, 0.51, 0.62, 1.13, m.grey);
  wall(0.009, F * 0.8, 0.009, 0.497, 0.604, 1.138);
  // Quarter cylinder tangent to the top and the raised floor of the sweep.
  const sweep = m.cyc;
  box(shell, sweep, 0.036, (H + Q + 0.022) / 2, U / 2, 0.056, H - Q - 0.022, U);
  const rr = Q;
  sheet(shell, sweep, 36, 38, (u, t) =>
    v(0.064 + rr - rr * Math.cos(half * t), 0.022 + Q - rr * Math.sin(half * t), U * (1 - u)),
  );
  box(shell, sweep, (D + 0.064 + rr) / 2, 0.011, U / 2, D - rr - 0.064, 0.022, U);
  const windowZ = Z - 1.02,
    ww = 1.62;
  for (const [l, r] of [
    [F, windowZ - ww / 2],
    [windowZ + ww / 2, back],
  ])
    wall(-0.07, (l + r) / 2, 0.14, r - l);
  wall(-0.07, windowZ, 0.14, ww, L);
  wall(-0.07, windowZ, 0.14, ww, H - L - V, L + V);
  frame(shell, m, 0, L, windowZ, ww, V, 1, half);
  for (const [l, r] of [
    [F, windowZ - ww / 2],
    [windowZ + ww / 2, Z],
  ])
    if (r > l) wall(0.009, (l + r) / 2, 0.018, r - l, H - K - 0.12, 0.12, m.olive);
  wall(0.009, windowZ, 0.018, ww, L - 0.12, 0.12, m.olive);
  curtain(fixed, m.oat, 0.32, Z - 0.03, 0.73, H - K, 11);
  const o = p.office,
    entranceHeight = 2.5 * o.sy;
  wall(o.left, (Z + back) / 2, 0.11, back - Z);
  box(roof, m.wall, o.left, H - K * 0.5, (F + Z) * 0.5, 0.11, K, Z - F);
  wall((o.left + J) / 2, Z, J - o.left, 0.125);
  wall((o.exit + Y) / 2, Z, Y - o.exit, 0.125);
  wall((J + o.exit) / 2, Z, o.exit - J, 0.125, H - entranceHeight, entranceHeight);
  line(fixed, m.alloy, [J - 0.18, entranceHeight, Z - 0.09], [o.exit + 0.18, entranceHeight, Z - 0.09], 0.011);
  for (const x of [J - 0.085, o.exit + 0.085])
    curtain(fixed, m.fabric, x, Z - 0.1, 0.21, entranceHeight, 7, 0, 0.025);
  wall((Y + end) / 2, Z, end - Y, 0.12, H - 2.36, 2.36);
  wall(Y, (back + Z) / 2, 0.12, back - Z);
  for (const [l, r, mid, w, sill, vh] of [
    [0, o.left, o.left / 2, 1.59, L, V],
    [o.left, Y, o.cx, 1.44 * o.sx, 1.12 * o.sy, 1.2 * o.sy],
  ]) {
    const u = mid - w / 2,
      v = mid + w / 2;
    wall((l + u) / 2, back + 0.06, u - l, 0.12);
    wall((r + v) / 2, back + 0.06, r - v, 0.12);
    wall(mid, back + 0.06, w, 0.12, sill);
    wall(mid, back + 0.06, w, 0.12, H - sill - vh, sill + vh);
    frame(shell, m, mid, sill, back + 0.04, w, vh, 2, pi);
  }
  wall((Y + W) * 0.5, back + 0.06, W - Y, 0.12);
  curtain(fixed, m.oat, Y + 0.85, Z - 0.028, 0.72, 2.355, 10);
  for (let j = 0; j < 4; j++) {
    const w = (J - o.left) / 4,
      x = o.left + w * (j + 0.5);
    wall(x, Z - 0.066, w, 0.012, 1.78, 0, m.rust);
    cyl(fixed, m.rust, x, 1.78, Z - 0.067, w / 2, 0.012, 64).rotation.x = half;
  }
  for (const [x, z, a, w] of [
    [1.35, F + 0.064, 0, 1.32],
    [o.left - 0.058, Z + 0.96, -half, 1.32],
  ]) {
    const arch = group(fixed, 'Arch', x, 0, z, a);
    const shape = new T.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(w / 2, 1.64);
    shape.absarc(0, 1.64, w * 0.5, 0, pi, false);
    shape.closePath();
    mesh(arch, m.olive, new T.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: false, curveSegments: 40 }));
  }
  for (const y of [1.37, 1.8]) box(fixed, m.olive, 1.35, y, F + 0.2, 1.03, 0.042, 0.28);
  buildOffice(props, fixed, roof, m, p);
  ceiling(roof, m, p);
  backdrop(fixed, m, p);
  exterior(city);
  const obstacles = furnish(props, fixed, m, p);
  for (const g of [ground, shell, roof, props, fixed, city]) bake(g, p, g === city);
  root.scale.setScalar(s);
  root.name = 'Studio 8277';
  return { root, roof, props, city, fixed, obstacles, shadow: contacts(ground, obstacles) };
}
