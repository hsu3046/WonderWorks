// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {
  group,
  box,
  rod,
  ring,
  cylinder,
  ball,
  panel,
  lathe,
  bolt,
  cord,
  ink,
  paint,
  batch,
  tau,
  half,
  pi,
  rand,
  type Parent,
  type Palette,
} from './kit.ts';
import { type, cream, red, navy, marigold, dot, lines, circle, postage, type Prints } from './printing.ts';
import type { Tools } from './objects.ts';
import { studio } from './studio.ts';
import { BASIN, RAIL } from './plan.ts';
const rng = rand(1551);
function calendar() {
  return ink(576, 788, (c, w, h) => {
    c.fillStyle = cream;
    c.fillRect(0, 0, w, h);
    c.fillStyle = red;
    c.fillRect(0, 0, w, 62);
    type(c, 'S A T U R D A Y    /    2 0 2 6', 288, 116, 26);
    type(c, '26', w / 2, 330, 308, red);
    type(c, 'D E C E M B E R', w / 2, 512, 35);
    lines(c, navy, 2, [54, 558], [522, 558]);
    for (let i = 0; i < 31; i++) {
      const day = (i + 2) % 7;
      type(c, String(i + 1), 84 + 68 * day, 594 + 38 * Math.floor((i + 2) / 7), 23, day === 0 ? red : navy);
    }
    circle(c, 492, 708, 22, red, 3);
  });
}
function travel() {
  return ink(768, 1024, (c, w, h) => {
    c.fillStyle = '#e8d6b2';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#9ec7c1';
    c.fillRect(33, 33, w - 66, 740);
    dot(c, 560, 256, 122, '#e66132');
    for (let i = 0; i < 4; i++) {
      c.fillStyle = ['#729b93', '#508488', '#316275', '#1b4051'][i];
      c.beginPath();
      c.moveTo(33, 773);
      for (let x = 33; x <= 735; x += 2)
        c.lineTo(
          x,
          340 + 105 * i + 44 * Math.sin(x * 0.012 + i * 2) + 37 * Math.cos(x * 0.007) + 6 * Math.sin(0.15 * x),
        );
      c.lineTo(735, 773);
      c.fill();
    }
    type(c, 'S E T O U C H I', 384, 870, 63);
    type(c, 'I N L A N D    S E A    •    J A P A N', 384, 949, 25);
  });
}
function clock() {
  return ink(512, 512, c => {
    dot(c, 256, 256, 256, cream);
    circle(c, 256, 256, 231, '#a4946c', 2);
    for (let i = 0; i < 60; i++) {
      const a = (i * tau) / 60,
        r = i % 5 ? 215 : 202;
      lines(
        c,
        navy,
        i % 5 ? 2 : 7,
        [256 + r * Math.sin(a), 256 - r * Math.cos(a)],
        [256 + 224 * Math.sin(a), 256 - 224 * Math.cos(a)],
      );
      if (!(i % 5)) type(c, String(i / 5 || 12), 256 + 173 * Math.sin(a), 256 - 173 * Math.cos(a), 40);
    }
    type(c, 'S O R A', 256, 170, 16, red);
    type(c, 'MADE IN JAPAN', 256, 325, 12);
  });
}
export function room(scene: T.Scene, m: Palette, p: Prints, o: Tools) {
  const { back: shell, reveal, complete, sky } = studio(scene, m, p, o);
  const upper = group(scene),
    desk = group(scene),
    lower = group(scene),
    end = group(scene);
  const glow = paint('#ffffff').clone();
  glow.emissive.set('#fff2d1').multiplyScalar(2.7);
  glow.userData.noShadow = true;
  // A tall, practical pair of bookcases under the running shelf.
  function shelf(g: Parent, x: number, y: number, z: number, w: number, h: number, d: number, n: number) {
    const dh = h / n;
    // The lid owns the top. Fit the posts beneath it and the shelf
    // between them, leaving no coincident outward-facing panels.
    const side = h - 2;
    for (const a of [-1, 1]) box(g, m.oak, x + a * (w / 2 - 1), y + side / 2, z, 2, side, d, 0.126);
    box(g, m.walnut, x, y + side / 2, z - d / 2 - 0.35, w, side, 0.7);
    for (let j = 0; j < n; j++) {
      const yy = y + dh * j;
      box(g, m.oak, x, yy + 1, z, w - 4, 2, d, 0.2);
      let xx = x - w / 2 + 2.5;
      while (xx < x + w / 2 - 6) {
        const thick = Math.min(1.9 + 2.24 * rng(), x + w / 2 - 2 - xx),
          height = (dh - 4.2) * (0.7 + 0.3 * rng());
        const volume = o.book(
          g,
          xx + thick,
          yy + 2 + height * 0.5,
          z + d / 2 - 8.48 - rng() * 1.2,
          height,
          thick,
          16,
          Math.floor(rng() * 12),
        );
        volume.rotation.z = half;
        xx += thick + 0.064;
        if (xx < x + w / 2 - 30 && rng() < 0.068) xx += 5;
      }
    }
    box(g, m.birch, x, y + h - 1, z, w + 1.76, 2, d + 1.54, 0.32);
  }
  // Brass ticket frames and numbered labels share a single print sheet.
  // The lettering stays legible when the viewer zooms up to a drawer.
  const labelSheet = ink(3840, 960, c => {
    c.scale(2, 2);
    const fibre = rand(937);
    const letters = 'ABCDEFGH';
    for (let n = 0; n < 80; n++) {
      c.save();
      c.translate(192 * (n % 10), 60 * Math.floor(n / 10));
      c.fillStyle = n % 7 === 0 ? '#edd2a3' : '#f8e7c6';
      c.fillRect(0, 0, 192, 60);
      for (let i = 0; i < 720; i++) {
        c.fillStyle = i % 2 ? '#51341a1f' : '#fffbe453';
        c.fillRect(fibre() * 192, fibre() * 60, 2.8 * fibre(), 0.26 + fibre() * 0.58);
      }
      const code = letters[Math.floor(n / 10)] + ' – ' + String((n % 10) + 1).padStart(2, '0');
      type(c, code, 96, 32, 31, navy, 'bold', 'Georgia, serif');
      lines(c, '#995735', 1.5, [8, 7], [184, 7], [184, 53], [8, 53], [8, 7]);
      for (const x of [21, 171]) dot(c, x, 30, 2.5, red);
      c.restore();
    }
  });
  labelSheet.userData.noShadow = true;
  let label = 0;
  function drawers(
    g: Parent,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    nx: number,
    ny: number,
    extension = 0,
  ) {
    // One uninterrupted grain per work surface. The first version ran
    // the carcass right up through the lid and added a third coplanar
    // board under the keys. All three would win the depth test in turn.
    const dw = (w - 2) / nx,
      dh = (h - 2) / ny,
      thickness = 1.04,
      body = h - thickness;
    box(g, m.walnut, x, y + body / 2, z, w, body, d, 0.315);
    box(g, m.oak, x, y + h - thickness / 2, z + extension / 2, w + 0.5, thickness, d + 2 + extension, 0.21);
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const a = x - w / 2 + 1 + dw * (i + 0.5),
          b = y + 1 + dh * (j + 0.5),
          c = z + d / 2;
        box(g, (i + j) % 3 ? m.wood : m.oak, a, b, c + 0.28, dw - 0.37, dh - 0.37, 0.71, 0.18);
        box(g, m.brass, a, b, c + 0.77, 6.48, 2.68, 0.22, 0.108);
        box(g, m.walnut, a, b, c + 0.9, 5.6, 1.88, 0.08, 0.035);
        const print = panel(g, labelSheet, a, b, c + 0.95, 5.35, 1.69);
        const uv = print.geometry.attributes.uv;
        for (let q = 0; q < 4; q++)
          uv.setXY(
            q,
            (uv.getX(q) * 0.984 + 0.008 + (label % 10)) / 10,
            (uv.getY(q) * 0.96 + 0.02 + 7 - Math.floor(label / 10)) / 8,
          );
        label++;
        for (const s of [-1, 1]) {
          const sx = a + 3.01 * s;
          cylinder(g, m.zinc, sx, b, c + 0.91, 0.124, 0.13, 16).rotation.x = half;
          box(g, m.graphite, sx, b, c + 0.98, 0.19, 0.032, 0.018).rotation.z = 1.78 * label + s * 0.38;
        }
        cylinder(g, m.walnut, a, b - 1.66, c + 0.72, 0.713, 0.118, 18).rotation.x = half;
        cylinder(g, m.brass, a, b - 1.66, c + 1.01, 0.337, 0.58, 18).rotation.x = half;
        ball(g, m.brass, a, b - 1.66, c + 1.47, 0.775, 0.67, 0.44, 16);
      }
  }
  // Thin parts of the desk sit just below the physical tabletop.
  for (const x of [-129, 129])
    for (const z of [-64, 65]) {
      box(desk, m.wood, x, -39, z, 7, 68.7, 7, 0.33);
      box(desk, m.walnut, x, -68, z, 7.4, 5.7, 7.4, 0.34);
    }
  for (const z of [-64, 65]) box(desk, m.oak, 0, -10, z, 251, 11, 4, 0.16);
  for (const x of [-129, 129]) {
    box(desk, m.oak, x, -10, 0.5, 4, 11, 122, 0.16);
    box(desk, m.walnut, x, -54, 0.5, 4.6, 6.4, 122, 0.28);
    for (const z of [-64, 65]) box(desk, m.brass, x, -72, z, 7.4, 2.73, 7.4, 0.24);
  }
  box(desk, m.walnut, 0, -54, -64, 251, 5.7, 4, 0.16);
  drawers(lower, -94.5, 0, -65, 95, 37, 37, 5, 3);
  shelf(upper, -67, 37, -65, 150, 40.76, 36, 1);
  drawers(lower, -19.5, 0, -65, 53.8, 37, 37, 3, 3);
  // Leave the sightline to the second lap clear of the drawer corner.
  drawers(upper, 29.25, 0, -62.8, 41.5, 64.4, 19, 3, 5, 4.4);
  box(upper, m.birch, 29.25, 63.03, -50.13, 41.3, 0.66, 3.73, 0.17);
  drawers(lower, 80, 0, -36.5, 39, 38, 48, 2, 3);
  drawers(lower, -114.8, 0, 3, 46.2, 28, 61, 2, 2);
  o.stack(lower, -80.3, 0, 24, 17.78, 28, 17.1, 6);
  // The tilted jar bears on an actual wedge. Its top is tangent to
  // the foot ring and its underside is parallel to the book cover.
  const height = 12.81,
    centre = -61 - 13.53 * Math.sin(0.12);
  o.stack(lower, -62.1, 0, 24, 15.99, height, 16.37, 3);
  const wedge = box(lower, m.walnut, centre, height + 0.012, 24, 15.55, 2.1, 15.6);
  wedge.geometry = wedge.geometry.clone();
  const corners = wedge.geometry.attributes.position;
  for (let i = 0; i < corners.count; i++) {
    const x = centre + corners.getX(i);
    const top = 28.35 - 13.53 / Math.cos(0.12) - (x + 61) * Math.tan(0.12);
    corners.setY(i, corners.getY(i) > 0 ? top - wedge.position.y : 0);
  }
  wedge.geometry.computeVertexNormals();
  wedge.geometry.computeBoundingBox();
  wedge.geometry.computeBoundingSphere();
  drawers(lower, -16, 0, -20, 149.2, 33, 24, 8, 3);
  // A massive pair of brass journals supports the arm between the bowl and the rails.
  for (const z of [BASIN - 3.12, RAIL - 8.3]) {
    box(desk, m.wood, -48, 5.42, z, 3.16, 10.84, 2.3, 0.21);
    cylinder(desk, m.brass, -48, 11.5, z, 1.64, 2.28, 32).rotation.x = half;
    box(desk, m.brass, -48, 0.31, z, 6.18, 0.63, 4, 0.19);
    for (const dx of [-2.34, 2.34]) bolt(desk, m, -48 + dx, 0.65, z);
  }
  // Paper ephemera on the sage wall give the camera parallax even at the
  // first close-up, when the rest of the desk is still out of shot.
  const poster = travel();
  for (const [x, y, w, h] of [
    [-98, 130, 55, 75],
    [46, 122, 51, 38],
  ]) {
    box(shell, m.wood, x, y, -89.2, w + 3, h + 3, 2.41, 0.33);
    box(shell, m.note, x, y, -87.87, w, h, 0.32);
    panel(shell, x < 0 ? poster : p.wallPrint, x, y, -87.64, w - 3, x < 0 ? h - 3 : w * 0.6);
  }
  const cal = group(shell, -33, 104, -88.3, -0.02);
  box(cal, m.paper, 0, -0.24, 0, 21.22, 29, 1.94, 0.33);
  panel(cal, calendar(), 0, 0, 1, 21.1, 29);
  for (let i = 0; i < 12; i++)
    ring(cal, m.graphite, -9 + i * 1.63, 14, 0.15, 1.3, 0.099, 18).rotation.set(0, half, 0);
  // Attach both ends of the cotton line to real screw hooks.
  for (const [x, y, z] of [
    [-161, 104, -79],
    [-35, 142, -84],
  ]) {
    rod(shell, m.brass, [x, y, -90.8], [x, y, z + 0.15], 0.19, 12);
    cylinder(shell, m.brass, x, y, -90.31, 0.84, 0.38, 24).rotation.x = half;
    ball(shell, m.brass, x, y, z + 0.21, 0.48, 0.48, 0.31, 14);
  }
  cord(
    shell,
    m.wood,
    [
      [-161, 104, -79],
      [-128, 100, -76],
      [-95, 103, -77],
      [-35, 142, -84],
    ],
    0.12,
  );
  for (let i = 0; i < 3; i++) {
    const card = group(shell, -152 + 13 * i, 96.3 - (i % 2), -75.74);
    card.rotation.z = 0.079 * i - 0.11;
    box(card, m.note, 0, 0, 0, 10.07, 11.55, 0.135);
    panel(card, p.tags[i], 0, 0, 0.084, 7, 10.73);
    o.pin(card, 0, 5.3, 0.34, 0.15).rotation.z = half;
  }
  // Useful clutter. The cut ends of pencils, coils, wire and page edges
  // remain physical objects when viewed from behind.
  o.pencils(upper, -136, 77.76, -71);
  o.can(upper, -66, 77.76, -73, 5.45, 13.9, 1, -0.2);
  o.spool(upper, -56, 77.76, -69, 3.91, 8.8, m.red);
  o.spool(upper, -48, 77.76, -73, 3.51, 10.3, m.forest);
  o.mug(upper, -14, 77.76, -72, 5.2, 10.8, m.cobalt, -0.1, true);
  o.pencils(upper, 15, 64.4, -67);
  o.can(upper, 41, 64.4, -66, 5.8, 13.3, 2);
  o.plant(upper, 107, 0, -75, 1.46);
  o.plant(upper, -131, 28, -17, 0.91);
  o.pencils(lower, -84, 33, -26);
  o.stack(lower, -98.9, 28, -15, 11, 5, 12.8, 4);
  o.letter(lower, -52.4, 33, -25.75, 17, 0.1);
  o.pin(lower, -52.4, 34.19, -25.45, 0.69);
  o.stack(lower, 50, 0, 17, 32, 11.1, 22, 8);
  o.mug(lower, 49, 11.16, 17, 5.6, 11.25, m.forest, 0.3, true);
  o.spool(lower, 72, 0, 8, 4.52, 13.32, m.ochre);
  o.pencils(lower, 123, 0, 21);
  o.can(lower, 105, 0, 29, 7.35, 17.9, 1);
  o.stack(lower, 116, 0, -47, 27.4, 24.32, 28, 2);
  // Keep the highest leaves below the low tracking shot on the last lap.
  o.plant(lower, 119, 24.32, -48, 0.98);
  o.letter(desk, 5, 0, 27, 23, 0.37);
  o.letter(desk, 8, 0.156, 28, 21, 0.17);
  o.tape(desk, 22, 0, 9, 5.6, 2.8, m.red);
  o.tape(desk, 22, 2.82, 9, 5.7, 2.2, m.forest);
  o.letter(desk, -106, 0, 55, 24, 0.15);
  o.clip(desk, -96, 0.19, 53, m.steel, 0.7, 1.7);
  o.clip(desk, -99, 0.19, 57, m.red, -0.5, 1.5);
  o.pin(desk, -106, 1, 57, 0.21);
  o.plant(desk, -131, 0, 58, 1.19);
  for (let i = 0; i < 7; i++) {
    const q = o.pencil(
      desk,
      31,
      0.53,
      29 + 2.1 * i,
      15 + 4 * rng(),
      [m.red, m.ochre, m.forest, m.blue, m.birch, m.ink, m.ochre][i],
      0.035 + i * 0.015 + 0.048 * rng(),
    );
    q.rotation.order = 'YXZ';
    q.rotation.z = -half;
  }
  for (let j = 0; j < 4; j++) o.clip(desk, 68 + 6 * j, 0, 37 + 4 * rng(), j % 2 ? m.red : m.brass, 1 - j * 0.9, 1.68);
  o.letter(desk, 74, 0.01, 18, 20, -0.12);
  o.letter(desk, 75, 0.15, 20, 18, -0.24);
  const stamp = group(desk, 80, 0.31, 19, 0.63);
  box(stamp, m.oak, 0, 1, 0, 5.7, 2, 4.66, 0.32);
  lathe(stamp, m.red, 0, 2, 0, [
    [1.9, 0],
    [1.8, 0.6],
    [1.1, 1.3],
    [0.94, 2.6],
    [2, 3.86],
    [1.94, 4.63],
    [1.5, 5.12],
    [0, 5.21],
  ]);
  ring(stamp, m.brass, 0, 2.52, 0, 1.82, 0.14);
  const mat = ink(768, 528, (c, w, h) => {
    c.fillStyle = '#315851';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 35; i++) lines(c, '#bed1a57d', i % 5 ? 1 : 2, [14 + i * 22, 13], [14 + i * 22, h - 17]);
    for (let i = 0; i < 23; i++) lines(c, '#bed1a57d', i % 5 ? 1 : 2, [14, 14 + i * 22], [w - 18, 14 + i * 22]);
    lines(c, '#b9ceb5', 1, [15, 14], [w - 17, h - 17]);
    type(c, 'A3    /    1 : 1', w - 86, h - 31, 14, cream);
  });
  box(desk, m.forest, 2, -0.012, 19, 47, 0.064, 37, 0.021);
  panel(desk, mat, 2, 0.028, 19, 46.88, 36.77, -half);

  function wallClock() {
    const g = group(shell, 117, 108, -85);
    cylinder(g, m.wood, 0, 0, 0, 18, 7.8, 64).rotation.x = half;
    panel(g, clock(), 0, 0, 3.93, 34.55, 34.55).material.alphaTest = 0.3;
    ring(g, m.brass, 0, 0, 3.9, 17.4, 0.64, 72).rotation.x = 0;
    rod(g, m.ink, [0, 0, 4.3], [7.2, -3.9, 4.3], 0.53);
    rod(g, m.ink, [0, 0, 4.5], [-8.52, 10.24, 4.5], 0.32);
    cylinder(g, m.ink, 0, 0, 4.67, 0.56, 0.29, 18).rotation.x = half;
    ball(g, m.gold, 0, 0, 4.65, 0.89);
  }
  wallClock();
  // Counterweighted architect's lamp with an articulated brass arm.
  const lamp = group(upper, 141, 0, 0);
  lathe(lamp, m.forest, 0, 0, 0, [
    [0, 0],
    [11, 0],
    [10.8, 1.53],
    [9.31, 2.2],
    [3.6, 3.73],
    [0, 3.74],
  ]);
  for (const z of [-1.42, 1.42]) {
    rod(lamp, m.forest, [0, 2, z], [8, 44, z], 0.81);
    rod(lamp, m.forest, [8, 44, z], [-26, 65, z], 0.813);
    rod(lamp, m.brass, [0, 8, z], [12, 45, z], 0.31);
  }
  for (const [x, y] of [
    [0, 4],
    [8, 44],
    [-26, 65],
  ])
    rod(lamp, m.gold, [x, y, -2.8], [x, y, 2.8], 1.42, 24);
  const shade = group(lamp, -26, 65, 0);
  shade.rotation.z = -0.5;
  lathe(shade, m.forest, 0, 0, 0, [
    [11, -15],
    [10.1, -11],
    [7.32, -7.85],
    [4.1, -6],
    [3.56, -4],
    [3.56, 0],
    [0, 0],
  ]);
  const lining = m.milk.clone();
  lining.emissive.set('#ffdb9b').multiplyScalar(1.7);
  const inside = lathe(shade, lining, 0, 0, 0, [
    [3, -4.5],
    [4, -6.33],
    [7, -8.11],
    [9.95, -11],
    [10.88, -15],
  ]);
  inside.material.side = T.DoubleSide;
  ring(shade, m.brass, 0, -15, 0, 11, 0.221);
  ball(shade, glow, 0, -11.85, 0, 3.4, 4.1, 3.4);
  // The filament sits inside the metal shade. Follow the socket's actual
  // axis so the pool of tungsten light falls on the paper below its rim.
  const fill = new T.SpotLight('#ffd79a', 3800, 112, 0.93, 0.74, 2);
  fill.position.copy(shade.localToWorld(new T.Vector3(0, -11.85, 0)));
  fill.target.position.copy(shade.localToWorld(new T.Vector3(0, -60, 0)));
  fill.castShadow = true;
  fill.shadow.mapSize.set(512, 512);
  fill.shadow.camera.near = 4.5;
  fill.shadow.bias = -0.00023;
  fill.shadow.normalBias = 0.04;
  fill.shadow.radius = 5;
  scene.add(fill, fill.target);
  // The receiver has an open slot, guides and a dark inner well.
  const mail = group(end, 110, 0, RAIL);
  box(mail, m.walnut, 0, 0.46, 0, 25, 1, 15, 0.43);
  for (const z of [-4.83, 4.83]) {
    box(mail, m.red, 0, 8.44, z, 22, 15.85, 5.37, 0.74, 3);
    box(mail, m.red, 0, 16.52, z, 23, 1.33, 6.74, 0.46, 2);
    box(mail, m.brass, 0, 15.57, z, 22.47, 0.29, 6.37, 0.083);
  }
  box(mail, m.rubber, 0, 0.929, 0, 19, 0.142, 3.44);
  for (const x of [-10.6, 10.6]) {
    box(mail, m.red, x, 8.74, 0, 1.6, 15.9, 5.98, 0.33);
    for (const y of [2, 14]) bolt(mail, m, x * 0.89, y, 7.58, 0.38).rotation.x = half;
  }
  panel(mail, p.logo, 0, 10, 7.572, 8.53, 8.53);
  panel(mail, p.mail, 0, 3.7, 7.56, 15.33, 4.12);
  cylinder(mail, m.brass, -11.61, 6.68, 0, 2.42, 2.73, 32).rotation.z = half;
  const seal = ink(512, 512, c => {
    dot(c, 256, 256, 256, marigold);
    postage(c, 256, 256, 350);
  });
  seal.alphaTest = 0.5;
  panel(mail, seal, 0, 10, -7.56, 8.44, 8.44, 0, pi);
  for (const g of [upper, desk, lower, end]) batch(g);
  complete();
  const sweep = group(shell, 117, 108, -80.26);
  rod(sweep, m.red, [-3, 0, 0], [14.26, 0, 0], 0.126);
  ball(sweep, m.red, -2.32, 0, 0, 0.56, 0.56, 0.13, 16);
  const tick = (t: number) => {
    const pct = t - Math.floor(t);
    sweep.rotation.z = 0.08 - ((Math.floor(t) + 1 - Math.cos(35 * pct) * Math.exp(-23 * pct)) * tau) / 60;
  };
  tick(0);
  return { reveal, tick, sky, fill };
}
