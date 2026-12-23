// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The office uses the local axes and furniture coordinates of the supplied AIB viewer.
import * as T from 'three';
import { box, cyl, group, line, glow, paint, mesh, pi, half, type Parent, type Palette, type Mat } from './model';
import type { Plan } from './plan';

function desktop() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#e6edf7';
  c.fillRect(0, 0, 512, 320);
  c.fillStyle = 'white';
  c.fillRect(0, 22, 88, 298);
  c.fillStyle = '#bcc9da';
  c.fillRect(0, 0, 512, 22);
  for (let i = 0; i < 12; i++) c.fillRect(11, 36 + i * 22, 40 + ((i * 7) % 27), 6);
  for (let i = 0; i < 18; i++) {
    const x = 98 + ((i * 149) % 332),
      y = 32 + ((i * 61) % 247);
    c.fillStyle = '#fff';
    c.fillRect(x, y, 73, 34);
    c.fillStyle = ['#5286d1', '#df854e', '#68ac8c', '#8e76c1'][i % 4];
    c.fillRect(x, y, 73, 7);
    c.fillStyle = '#a0b1c6';
    c.fillRect(x + 5, y + 13, 44, 3);
    c.fillRect(x + 5, y + 20, 29, 3);
  }
  const screen = glow('Office display', '#ffffff', 0.83);
  screen.emissiveMap = new T.CanvasTexture(canvas);
  screen.emissiveMap.colorSpace = T.SRGBColorSpace;
  return screen;
}

export function buildOffice(props: Parent, fixed: Parent, roof: Parent, m: Palette, p: Plan) {
  const o = p.office;
  function local(parent: Parent) {
    const root = group(parent, 'AIB office', o.cx, 0, o.cz, pi);
    root.scale.set(o.sx, o.sy, o.sz);
    return root;
  }
  const room = local(fixed),
    ceiling = local(roof),
    furniture = local(props);
  const orange = paint('Safety orange', '#ec6229'),
    blue = paint('Enamel posts', '#2958aa'),
    paper = paint('Paper', '#eceae2');
  const navy = paint('Seat', '#222f48', 'cloth'),
    top = paint('Charcoal laminate', '#28292d', '', 0.45);
  const aluminium = paint('Brushed silver', '#aeb2ba', '', 0.37);
  const screen = desktop();
  function item(id: Plan['office']['furniture'][number]['id'], a = 0) {
    const f = o.furniture.find((f) => f.id === id)!;
    return group(furniture, id, (o.cx - f.x) / o.sx, 0, (o.cz - f.z) / o.sz, a);
  }
  // The edge of the carpet is low enough to remain a walkable floor target.
  box(room, paint('Navy carpet', '#253a5d', 'cloth'), 0, 0.005, 0, 3.698, 0.01, 3.299);
  for (const x of [-1.84, 1.84]) box(room, m.white, x, 0.046, 0, 0.016, 0.072, 3.3);
  for (const x of [-0.7, 0.7]) {
    box(ceiling, m.grey, x, 3.17, 0, 0.074, 0.06, 3.3);
    box(ceiling, m.white, x, 3.128, 0, 0.1, 0.033, 2.96);
    box(ceiling, m.led, x, 3.107, 0, 0.063, 0.012, 2.91);
  }
  line(ceiling, m.grey, [1.75, 2.62, -1.64], [1.75, 2.62, 1.65], 0.065, 24);
  for (const z of [-1.4, -0.35, 0.7]) {
    cyl(ceiling, m.alloy, 1.75, 2.62, z, 0.074, 0.034).rotation.x = half;
    cyl(ceiling, m.alloy, 1.75, 2.93, z, 0.006, 0.54);
  }
  for (const x of [-0.63, 0.63]) line(room, m.white, [x, 1.14, -1.56], [x, 2.29, -1.56], 0.003);
  box(room, m.grey, 0, 2.29, -1.56, 1.43, 0.055, 0.05);
  for (let j = 0; j < 38; j++)
    box(room, aluminium, 0, 2.25 - j * 0.029, -1.56, 1.407, 0.003, 0.036).rotation.x = -0.47;
  box(room, glow('Frosted rear window', '#d6e7f5', 1.67), 0, 1.72, -1.782, 1.442, 1.204, 0.01);
  const air = group(room, 'Samsung wall unit', 0.15, 2.76, -1.529);
  box(air, m.white, 0, 0, 0, 0.92, 0.3, 0.22, 0.038);
  box(air, m.dark, 0, -0.118, 0.087, 0.787, 0.047, 0.047, 0.009);
  box(air, m.grey, 0, -0.144, 0.13, 0.76, 0.013, 0.088, 0.005).rotation.x = 0.67;
  box(air, glow('Power', '#8fddff', 1.8), 0.342, -0.052, 0.111, 0.033, 0.009, 0.002);
  line(room, m.grey, [0.6, 2.76, -1.57], [1.75, 2.62, -1.56], 0.026);

  function table(id: 'desk1' | 'desk2' | 'desk3') {
    const g = item(id),
      w = id === 'desk1' ? 0.8 : 1.2,
      d = id === 'desk1' ? 1.2 : 0.8;
    box(g, m.oak, 0, 0.722, 0, w, 0.031, d, 0.003);
    box(g, top, 0, 0.74, 0, w, 0.005, d);
    for (const i of [-1, 1])
      for (const j of [-1, 1]) box(g, m.dark, i * (w / 2 - 0.042), 0.36, j * (d / 2 - 0.042), 0.035, 0.7, 0.035);
    return g;
  }
  function display(g: Parent, w: number, h: number, on = true) {
    box(g, m.dark, 0, 0, 0, w, h, 0.025, 0.006);
    if (on) mesh(g, screen, new T.PlaneGeometry(w - 0.017, h - 0.017), 0, 0, 0.013);
  }
  function keyboard(parent: Parent, w: number, colour: Mat) {
    const d = w * 0.34;
    box(parent, colour, 0, 0.009, 0, w, 0.016, d, 0.006);
    for (let i = 0; i < 14; i++)
      for (let j = 0; j < 5; j++)
        box(
          parent,
          colour === m.white ? m.grey : top,
          ((i - 6.5) * w) / 14.6,
          0.018,
          ((j - 2) * d) / 5.25,
          w / 17,
          0.004,
          d / 6.4,
        );
  }
  function laptop(parent: Parent, x: number, z: number, a = 0) {
    const g = group(parent, 'Laptop', x, 0.745, z, a);
    box(g, aluminium, 0, 0.008, 0, 0.312, 0.016, 0.219, 0.004);
    keyboard(group(g, 'Keys', 0, 0.009, -0.04), 0.276, m.dark);
    box(g, m.grey, 0, 0.017, 0.069, 0.094, 0.002, 0.057);
    const lid = group(g, 'Lid', 0, 0.114, -0.126);
    lid.rotation.x = -0.26;
    display(lid, 0.31, 0.2);
  }
  const d1 = table('desk1');
  const main = group(d1, 'Monitor', 0.24, 0.744, -0.05, -half);
  box(main, m.dark, 0, 0.009, 0, 0.24, 0.018, 0.19);
  box(main, m.dark, 0, 0.09, -0.018, 0.04, 0.18, 0.027);
  display(group(main, 'Panel', 0, 0.316, 0), 0.72, 0.41);
  keyboard(group(d1, 'Keys', -0.12, 0.743, 0.05, half), 0.43, m.white);
  box(d1, m.dark, -0.2, 0.746, 0.42, 0.28, 0.006, 0.3);
  box(d1, paper, -0.2, 0.767, 0.42, 0.1, 0.041, 0.06, 0.018);
  cyl(d1, aluminium, 0.042, 0.771, 0.37, 0.065, 0.054, 28);
  box(d1, m.grey, 0.12, 0.255, 0.3, 0.22, 0.5, 0.3, 0.012);
  for (let i = 0; i < 13; i++) box(d1, m.black, 0.007, 0.12 + i * 0.024, 0.3, 0.004, 0.008, 0.24);
  const d2 = table('desk2');
  box(d2, m.black, -0.36, 0.847, 0.05, 0.42, 0.2, 0.36, 0.018);
  box(d2, m.dark, -0.36, 0.84, -0.132, 0.33, 0.048, 0.01);
  box(d2, paper, -0.36, 0.827, -0.18, 0.21, 0.008, 0.1);
  box(d2, m.red, -0.36, 0.955, 0.05, 0.3, 0.01, 0.2);
  box(d2, top, 0.42, 0.896, 0.05, 0.3, 0.3, 0.3);
  display(group(d2, 'Display', 0.41, 1.307, 0.05, pi - 0.5), 0.54, 0.31, false);
  cyl(d2, m.dark, 0.08, 1.02, 0.34, 0.018, 0.55);
  display(group(d2, 'Arm display', 0.08, 1.13, 0.319), 0.5, 0.34);
  laptop(d2, 0, -0.12, pi);
  const d3 = table('desk3');
  laptop(d3, -0.05, 0.08);
  cyl(d3, m.wood, -0.45, 0.808, -0.15, 0.055, 0.127);
  cyl(d3, m.alloy, -0.45, 0.879, -0.15, 0.055, 0.014);
  box(d3, m.white, 0.3, 0.762, 0.15, 0.1, 0.035, 0.06, 0.014);
  function chair(id: 'chair1' | 'chair2', a: number, back: Mat) {
    const c = item(id, a);
    for (let i = 0; i < 5; i++) {
      const g = group(c, 'Caster', 0, 0, 0, (i * 2 * pi) / 5);
      box(g, m.dark, 0, 0.104, 0.144, 0.04, 0.029, 0.286, 0.006);
      cyl(g, m.dark, 0, 0.053, 0.272, 0.039, 0.043, 12).rotation.z = half;
    }
    cyl(c, m.alloy, 0, 0.277, 0, 0.023, 0.355);
    box(c, navy, 0, 0.472, 0.02, 0.5, 0.091, 0.5, 0.038);
    box(c, back, 0, 0.8, -0.231, 0.46, 0.52, 0.058, 0.027).rotation.x = -0.1;
    box(c, m.dark, 0, 1.05, -0.27, 0.072, 0.26, 0.024);
    box(c, m.dark, 0, 1.166, -0.272, 0.259, 0.16, 0.063, 0.03);
    for (const x of [-0.26, 0.26]) {
      box(c, m.dark, x, 0.594, -0.02, 0.032, 0.228, 0.036);
      box(c, m.dark, x, 0.719, 0.05, 0.052, 0.033, 0.308, 0.012);
    }
  }
  chair('chair1', half - 0.1, m.dark);
  chair('chair2', pi + 0.1, orange);
  const bar = item('counter');
  box(bar, m.white, -0.011, 0.377, 0, 0.56, 0.66, 2.34);
  box(bar, top, 0, 0.743, 0, 0.6, 0.039, 2.4);
  box(bar, m.dark, 0, 0.03, 0, 0.53, 0.05, 2.31);
  for (let j = 0; j < 8; j++) {
    box(bar, m.grey, 0.272, 0.38, -1.164 + j * 0.291, 0.006, 0.644, 0.004);
    box(bar, m.alloy, 0.277, 0.636, -1.04 + j * 0.291, 0.015, 0.014, 0.098);
  }
  const coffee = group(bar, 'Espresso machine', 0, 0.762, 0.947, half);
  box(coffee, aluminium, 0, 0.18, 0, 0.278, 0.36, 0.42, 0.012);
  box(coffee, m.dark, 0, 0.405, 0, 0.284, 0.096, 0.42, 0.014);
  box(coffee, m.dark, 0, 0.264, 0.21, 0.2, 0.189, 0.013);
  box(coffee, m.alloy, 0, 0.247, 0.24, 0.055, 0.036, 0.062);
  cyl(coffee, top, 0, 0.505, -0.05, 0.084, 0.11, 24, 0.097);
  box(bar, m.alloy, 0, 0.78, 0.391, 0.34, 0.03, 0.42);
  for (const x of [-0.09, 0, 0.09])
    for (const z of [0.31, 0.47]) {
      cyl(bar, paper, x, 0.849, z, 0.039, 0.108, 18, 0.034);
      cyl(bar, top, x, 0.904, z, 0.034, 0.003);
    }
  cyl(bar, paint('Kettle', '#8aaebe'), 0, 0.862, 0.03, 0.073, 0.2, 24, 0.087);
  cyl(bar, m.grey, 0, 0.975, 0.03, 0.046, 0.028);
  box(bar, m.black, 0, 0.913, -0.866, 0.423, 0.3, 0.42, 0.018);
  const rack = item('shelf');
  for (const x of [-0.962, 0, 0.962])
    for (const z of [-0.188, 0.188]) box(rack, blue, x, 0.78, z, 0.045, 1.54, 0.045);
  const card = paint('Kraft', '#b58d60'),
    mint = paint('Sage boxes', '#a5c7ae');
  for (let k = 0; k < 4; k++) {
    const y = [0.1, 0.55, 1, 1.5][k];
    box(rack, m.grey, 0, y + 0.03, 0, 1.92, 0.016, 0.38);
    for (const z of [-0.195, 0.195]) box(rack, orange, 0, y, z, 1.97, 0.05, 0.03);
    if (k === 3) continue;
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.46,
        h = 0.22 + 0.062 * ((j + k) % 3);
      box(rack, [card, m.dark, mint, m.grey][(k + j) % 4], x, y + 0.04 + h / 2, 0, 0.4, h, 0.33, 0.009);
      box(rack, paper, x, y + 0.06 + h / 2, -0.166, 0.118, 0.057, 0.003);
      box(rack, m.dark, x, y + 0.06 + h / 2, -0.169, 0.079, 0.009, 0.003);
    }
  }
}
