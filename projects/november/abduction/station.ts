// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { box, lamp, material, mesh, point, random, rod, tex } from '../shared/studio';
import { downlight, shadows, solid } from '../shared/film';
import { batch, detail, enamel } from './finish';
import { stockShelves } from './drinks';
import { glow } from './roadside';

const dark = material('#241f1e', 0.84);
const rubber = material('#151414');
const steel = material('#887d69', 0.38, 0.55);
const paint = enamel('#dbd1b8', 0.08, 11);
const green = enamel('#37615b', 0.18, 33);
const iron = enamel('#544941', 0.22, 21);
const concrete = enamel('#978e7f', 0.15, 17);
const timber = enamel('#aea584', 0.2, 23, true);
const red = material('#992f1e');
const tube = new T.MeshBasicMaterial({ color: new T.Color(3.6, 3.77, 3.39) });
const bulb = new T.MeshBasicMaterial({ color: new T.Color(5, 3.1, 1.35) });
const randomize = random(482);

function decal(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  bg: string,
  text: string,
  color: string,
  subtitle = '',
  turn = 0,
) {
  const map = tex(512, 192, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 512, 192);
    c.strokeStyle = color;
    c.lineWidth = 5;
    c.strokeRect(10, 10, 492, 172);
    c.fillStyle = color;
    c.textAlign = 'center';
    c.font = '900 105px Helvetica Neue, Arial, sans-serif';
    c.fillText(text, 256, subtitle ? 109 : 131, 451);
    if (subtitle) {
      c.font = 'bold 38px Helvetica Neue, Arial, sans-serif';
      c.fillText(subtitle, 256, 161, 426);
    }
    for (let i = 0; i < 3200; i++) {
      c.fillStyle = 'rgba(63,32,14,.23)';
      c.fillRect(randomize() * 512, randomize() * 192, randomize() * 4, randomize() * 4);
    }
    c.fillStyle = '#342a23';
    for (const a of [21, 491])
      for (const b of [21, 171]) {
        c.beginPath();
        c.arc(a, b, 4, 0, 2 * Math.PI);
        c.fill();
      }
  });
  map.anisotropy = 8;
  const m = material('#ffffff', 0.67, 0.1);
  m.map = map;
  mesh(parent, new T.PlaneGeometry(w, h), m, x, y, z).rotation.y = turn;
}

const barrelBand = new T.CylinderGeometry(0.334, 0.334, 0.036, 24);
function barrel(parent: T.Object3D, x: number, z: number, y = 0) {
  const drum = new T.Group();
  drum.position.y = y;
  parent.add(drum);
  rod(drum, green, point(x, 0, z), point(x, 0.82, z), 0.32, 0.32, 24);
  for (const y of [0.04, 0.26, 0.59, 0.82]) mesh(drum, barrelBand, iron, x, y + 0.018, z);
  rod(drum, timber, point(x, 0.27, z), point(x, 0.56, z), 0.325, 0.325, 24);
  rod(drum, dark, point(x + 0.1, 0.85, z), point(x + 0.1, 0.87, z), 0.076);
}

function serviceVan(parent: T.Group) {
  const van = new T.Group();
  parent.add(van);
  van.position.set(-0.04, 0, 0.84);
  van.rotation.y = -0.041;
  const body = enamel('#fff9e0', -0.075, 45);
  const window = material('#2f2b2a', 0.33, 0.35);
  function panel(x: number, y: number, z: number, w: number, h: number, d: number, r: number) {
    mesh(van, new RoundedBoxGeometry(w, h, d, 2, r), body, x, y, z);
  }
  panel(-0.51, 1.12, 0, 2.95, 1.65, 1.65, 0.115);
  panel(1.16, 0.73, 0, 1.54, 0.89, 1.64, 0.09);
  panel(-0.49, 1.938, 0, 2.93, 0.088, 1.57, 0.04);
  box(van, dark, 0, 0.32, 0, 3.94, 0.17, 1.48);
  for (const s of [-1, 1]) {
    const side = s * 0.83;
    const glass = new T.Shape();
    glass.moveTo(0.53, 1.18);
    glass.lineTo(1.55, 1.18);
    glass.lineTo(0.92, 1.822);
    glass.lineTo(0.53, 1.822);
    const tint = window.clone();
    tint.side = T.DoubleSide;
    mesh(van, new T.ShapeGeometry(glass), tint, 0, 0, side);
    for (const x of [0.42, 1.57]) box(van, iron, x, 0.748, side, 0.014, 0.79, 0.015);
    box(van, iron, 1.009, 0.36, side, 1.15, 0.02, 0.015);
    box(van, dark, 0.65, 1.04, side, 0.19, 0.043, 0.038);
    box(van, steel, 1.31, 1.17, s * 0.918, 0.042, 0.04, 0.23);
    box(van, dark, 1.36, 1.28, s * 1.045, 0.105, 0.213, 0.104);
    box(van, dark, 0.968, 1.506, side, 0.031, 0.7, 0.022).rotation.z = 0.004;
    for (const x of [-1.32, 1.32]) {
      const center = point(x, 0.35, s * 0.86);
      rod(van, rubber, point(x, 0.35, s * 0.68), center, 0.36, 0.36, 32);
      rod(van, steel, center, point(x, 0.35, s * 0.885), 0.217, 0.217, 28);
      detail(van, body, x, 0.35, s * 0.89, 0.167, 0.167, 0.033);
      for (let i = 0; i < 6; i++)
        detail(
          van,
          dark,
          x + 0.093 * Math.cos((i * Math.PI) / 3),
          0.35 + 0.093 * Math.sin((i * Math.PI) / 3),
          s * 0.922,
          0.015,
          0.015,
          0.007,
        );
    }
    box(van, red, -1.99, 0.78, s * 0.705, 0.048, 0.43, 0.127);
    box(van, paint, 1.93, 0.92, s * 0.535, 0.04, 0.17, 0.354);
    box(van, red, 1.93, 0.76, s * 0.65, 0.043, 0.075, 0.14);
  }
  box(van, window, 1.238, 1.52, 0, 0.045, 0.98, 1.55).rotation.z = 0.75;
  for (const z of [-0.799, 0.799]) box(van, body, 1.239, 1.52, z, 0.081, 1.05, 0.055).rotation.z = 0.75;
  box(van, iron, 1.939, 0.776, 0, 0.03, 0.32, 0.67);
  for (let i = 0; i < 5; i++) box(van, rubber, 1.96, 0.66 + i * 0.053, 0, 0.017, 0.028, 0.665);
  for (const s of [-1, 1]) box(van, steel, 1.985 * s, 0.443, 0, 0.16, 0.146, 1.69);
  box(van, iron, -1.997, 1.12, 0, 0.023, 1.42, 0.013);
  for (const z of [-0.56, 0.56])
    for (const y of [0.68, 1.56]) box(van, steel, -2.01, y, z, 0.042, 0.11, 0.064);
  box(van, dark, -2.01, 1.02, 0.17, 0.046, 0.054, 0.215);
  const logo = tex(768, 196, (c) => {
    c.fillStyle = '#a74524';
    c.beginPath();
    c.arc(93, 94, 81, Math.PI / 2, (3 * Math.PI) / 2);
    c.lineTo(133, 13);
    c.lineTo(70, 119);
    c.lineTo(751, 119);
    c.lineTo(720, 175);
    c.lineTo(93, 175);
    c.fill();
    c.fillStyle = '#f39947';
    c.fillRect(83, 128, 634, 10);
    c.fillStyle = '#342e28';
    c.font = 'italic 900 86px Helvetica Neue,Arial,sans-serif';
    c.fillText('NIGHT FREIGHT', 122, 103, 608);
    c.fillStyle = '#ffe4b7';
    c.font = 'bold 21px Arial';
    c.fillText('EXPRESS    •    24 HOUR SERVICE', 240, 165);
  });
  logo.anisotropy = 6;
  mesh(
    van,
    new T.PlaneGeometry(2.21, 0.548),
    new T.MeshStandardMaterial({ map: logo, alphaTest: 0.35 }),
    -0.76,
    1.42,
    0.831,
  );
  decal(van, -2.014, 0.648, 0, 0.41, 0.152, '#dbc596', 'LZ 782', '#2a2219', '', -Math.PI / 2);
}

function merchandise(parent: T.Group) {
  const levels = Array.from({ length: 5 }, (_, i) => 0.72 + i * 0.391);
  for (const level of levels) {
    const y = level - 0.03;
    box(parent, iron, -2.24, y, -4.41, 6.82, 0.06, 0.6);
    box(parent, timber, -2.24, y, -4.1, 6.82, 0.029, 0.018);
  }
  stockShelves(parent, levels);
  for (let i = 0; i <= 4; i++) box(parent, iron, -5.63 + 1.7 * i, 1.43, -4.068, 0.046, 2.27, 0.056);
  box(parent, iron, -4.12, 0.527, -2.22, 3.05, 1.05, 0.74);
  box(parent, timber, -4.12, 1.076, -2.22, 3.17, 0.075, 0.81);
  box(parent, paint, -3.08, 1.26, -2.22, 0.44, 0.296, 0.422);
  box(parent, dark, -3.08, 1.39, -2.015, 0.38, 0.11, 0.033);
  box(parent, red, -3.08, 1.17, -1.982, 0.382, 0.035, 0.14);
  rod(parent, dark, point(-2.3, 2.68, -2.14), point(-2.3, 2.13, -2.14), 0.014);
  rod(parent, iron, point(-2.3, 2.06, -2.14), point(-2.3, 2.23, -2.14), 0.285, 0.064, 24);
  detail(parent, bulb, -2.3, 2.05, -2.14, 0.27, 0.035, 0.27);
  lamp(parent, 0xffad5e, 3.7, 4, -2.3, 1.96, -2.14);
  for (const x of [-4.5, -0.6]) {
    box(parent, tube, x, 2.675, -3.65, 1.32, 0.03, 0.075);
    downlight(parent, 0xffc389, 6.7, x, 2.56, -3.35);
  }
}

export function station(scene: T.Scene) {
  const shop = new T.Group();
  scene.add(shop);
  const wall = enamel('#a99f89', 0.14, 42);
  wall.map!.repeat.set(2, 1);
  box(shop, wall, -4, 1.6, -6.15, 11.8, 3.24, 0.2);
  box(shop, wall, -7.93, 1.61, -3.62, 3.95, 3.25, 4.88);
  box(shop, wall, 1.79, 1.61, -3.62, 0.22, 3.25, 4.88);
  box(shop, concrete, -2.05, 0.063, -3.65, 7.86, 0.124, 4.95);
  box(shop, wall, -2.05, 2.94, -3.65, 7.86, 0.46, 4.95);
  box(shop, green, -5.46, 0.245, -1.16, 8.9, 0.49, 0.12);
  box(shop, green, -0.043, 0.245, -1.16, 3.7, 0.49, 0.12);
  box(shop, iron, -4, 3.34, -3.5, 12.21, 0.4, 5.75);
  for (const y of [3.11, 3.53]) box(shop, steel, -4, y, -0.61, 12.26, 0.042, 0.093);
  box(shop, steel, -4, 2.92, -0.99, 11.9, 0.09, 0.18);
  box(shop, iron, -8.7, 3.98, -4.1, 0.35, 1.28, 0.45);
  box(shop, dark, -8.7, 4.65, -4.1, 0.51, 0.094, 0.61);
  box(shop, dark, -9.92, 1.17, -2.97, 0.135, 2.35, 1.29);
  box(shop, green, -10.008, 1.15, -2.97, 0.076, 2.26, 1.12);
  box(shop, steel, -10.09, 1.04, -2.53, 0.085, 0.065, 0.12);
  decal(shop, -10.055, 1.61, -2.97, 0.51, 0.181, '#d1bb89', 'STAFF ONLY', '#462b21', '', -Math.PI / 2);
  decal(shop, -9.13, 1.82, -1.167, 0.91, 0.663, '#882b21', 'SOUTH', '#efd2a5', 'SUPER PLUS');
  decal(shop, -7.19, 1.75, -1.16, 0.72, 0.78, '#ede1bc', 'MOTOR', '#913024', 'OIL  •  10W-30');
  decal(shop, -6.37, 1.86, -1.16, 0.62, 0.29, '#e4d6b6', 'FUEL', '#293735', 'UNLEADED');
  decal(shop, -3.98, 3.32, -0.59, 3.59, 0.309, '#423930', 'MOTOR  SERVICE', '#c5ad86');
  box(shop, dark, -6.032, 1.54, -1.042, 0.34, 0.61, 0.18);
  box(shop, steel, -6.032, 1.54, -0.938, 0.296, 0.54, 0.04);
  box(shop, dark, -6.032, 1.6, -0.906, 0.19, 0.104, 0.029);
  for (const x of [-9.73, -6.13]) box(shop, iron, x, 1.53, -1.057, 0.046, 3.07, 0.04);
  for (const x of [-7.19, -9.24]) {
    glow(shop, x, 2.56, -0.81, 2.8, 2.8, 0xffac5c, 0.34);
    detail(shop, bulb, x, 2.56, -0.954, 0.086, 0.116, 0.087);
    box(shop, iron, x, 2.71, -0.994, 0.28, 0.064, 0.331);
    for (const dx of [-0.084, 0, 0.084]) box(shop, iron, x + dx, 2.56, -0.86, 0.011, 0.24, 0.014);
    const light = downlight(shop, 0xffb365, x === -7.19 ? 8 : 2, x, 2.65, -0.64, 1.288);
    if (x === -7.19) shadows(light);
  }
  glow(shop, -10.33, 2.53, -2.97, 3, 2.5, 0xffbb79, 0.4);
  detail(shop, bulb, -10.16, 2.54, -2.97, 0.11, 0.09, 0.14);
  downlight(shop, 0xffc181, 7, -10.46, 2.63, -2.97);
  const glass = tex(512, 512, (c) => {
    c.fillStyle = '#55535a';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = 'rgba(213,207,178,.19)';
      c.fillRect(randomize() * 512, randomize() * 512, randomize() * 2, randomize() * 4);
    }
    const haze = c.createLinearGradient(0, 0, 0, 512);
    haze.addColorStop(0, '#201c1e');
    haze.addColorStop(0.48, '#76747a');
    haze.addColorStop(1, '#1d1716');
    c.globalAlpha = 0.68;
    c.fillStyle = haze;
    c.fillRect(0, 0, 512, 512);
  });
  const pane = new T.MeshBasicMaterial({ map: glass, transparent: true, opacity: 0.23, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const x = -5.22 + 1.52 * i;
    mesh(shop, new T.PlaneGeometry(1.49, 2.18), pane, x, 1.585, -1.135);
    box(shop, dark, x - 0.75, 1.598, -1.12, 0.081, 2.22, 0.113);
    for (const y of [0.509, 2.66]) box(shop, iron, x, y, -1.12, 1.52, 0.072, 0.109);
    for (let j = 0; j < 4; j++) box(shop, iron, x, 2.616 - j * 0.059, -1.22, 1.51, 0.041, 0.046);
  }
  for (const x of [-1.33, -1.129]) {
    box(shop, steel, x, 1.32, -0.988, 0.029, 0.511, 0.054);
    for (const y of [1.09, 1.55]) box(shop, steel, x, y, -1.053, 0.035, 0.039, 0.13);
  }
  decal(shop, -1.861, 1.76, -1.105, 0.58, 0.25, '#122923', 'OPEN', '#ffda8d');
  merchandise(shop);
  lamp(shop, 0xffb378, 2.75, 5, -3.69, 1.68, -1.76);
  // Hinged ice chest, worn plank bench and litter bins.
  box(shop, paint, -6.95, 0.486, -0.554, 1.56, 0.943, 0.941);
  box(shop, iron, -6.95, 0.082, -0.554, 1.59, 0.15, 0.96);
  box(shop, steel, -6.95, 1.012, -0.554, 1.63, 0.115, 1.05).rotation.x = 0.175;
  box(shop, paint, -6.95, 1.066, -0.546, 1.6, 0.081, 1.03).rotation.x = 0.175;
  box(shop, dark, -6.95, 0.931, -0.017, 0.26, 0.053, 0.076);
  decal(shop, -6.95, 0.516, -0.071, 1.44, 0.66, '#d9ceb3', 'I C E', '#9b3522');
  for (let j = 0; j < 4; j++) {
    box(shop, timber, -3.93, 0.54 + j * 0.105, -0.424, 2.65, 0.094, 0.066);
    box(shop, timber, -3.93, 0.436, -0.333 + j * 0.119, 2.65, 0.064, 0.105);
    for (const x of [-5.064, -2.796]) box(shop, dark, x, 0.538 + j * 0.105, -0.386, 0.021, 0.021, 0.012);
  }
  for (const x of [-5.064, -2.796]) {
    box(shop, iron, x, 0.454, -0.49, 0.054, 0.91, 0.06);
    box(shop, iron, x, 0.2, 0.051, 0.064, 0.4, 0.064);
    box(shop, iron, x, 0.384, -0.21, 0.07, 0.057, 0.602);
  }
  barrel(shop, -8.27, -0.502);
  barrel(shop, -5.698, -0.36);
  // The road sign passes the lens as the camera approaches the first island.
  const marker = new T.Group();
  marker.position.set(-9.8, 0, 13.08);
  marker.rotation.y = -1.27;
  shop.add(marker);
  box(marker, iron, 0, 0.69, 0, 0.101, 1.38, 0.09);
  box(marker, timber, 0, 1.21, 0.011, 1.96, 0.477, 0.085);
  decal(marker, 0, 1.21, 0.056, 1.938, 0.45, '#b9a889', '←  SERVICE', '#632e21', 'GAS   •   OIL   •   ICE');
  serviceVan(shop);
  batch(shop);
  solid(shop);

  const court = new T.Group();
  scene.add(court);
  box(court, iron, 4.3, 4.134, 0.5, 8.63, 0.298, 11.98);
  const panels = enamel('#b3aea4', 0.13, 71);
  panels.map!.repeat.set(3, 5);
  box(court, panels, 4.3, 3.96, 0.5, 8.54, 0.056, 11.87);
  box(court, green, 4.3, 4.146, 6.501, 8.65, 0.116, 0.073);
  box(court, green, -0.035, 4.146, 0.5, 0.072, 0.116, 12);
  for (let i = 0; i < 9; i++) box(court, iron, 0.48 + i * 0.953, 3.928, 0.5, 0.015, 0.017, 11.879);
  for (let i = 0; i < 6; i++) box(court, iron, 4.3, 3.928, -4.5 + i * 2, 8.56, 0.017, 0.015);
  const x = 4.3;
  const column = enamel('#cdc6ac', 0.224, 41);
  column.map!.repeat.y = 5;
  const pump = new RoundedBoxGeometry(0.761, 1.721, 0.661, 2, 0.087);
  for (const z of [-2.85, 3.85]) {
    box(court, column, x, 1.96, z, 0.384, 3.93, 0.436);
    box(court, green, x, 0.63, z, 0.419, 1.26, 0.468);
    box(court, iron, x, 1.26, z, 0.43, 0.072, 0.48);
    for (const s of [-1, 1]) {
      box(court, iron, x + s * 0.336, 3.656, z, 0.077, 0.713, 0.1).rotation.z = -s * 0.69;
      const lx = x + s * 2.23;
      box(court, steel, lx, 3.89, z, 0.305, 0.07, 1.78);
      for (const dx of [-0.071, 0.071]) box(court, tube, lx + dx, 3.841, z, 0.042, 0.035, 1.66);
      // These fill the frame as the camera passes. Shadows on one alone cost up to 5 ms a frame.
      downlight(court, 0xfff5da, 18, lx, 3.76, z);
      lamp(court, 0xfff4da, 2.05, 5, lx, 3.56, z);
    }
    box(court, concrete, x, 0.076, z, 1.6, 0.157, 2.49);
    const pz = z - 0.747;
    mesh(court, pump, paint, x, 1.025, pz);
    box(court, green, x, 0.263, pz, 0.78, 0.191, 0.67);
    box(court, iron, x, 1.071, pz, 0.774, 0.066, 0.669);
    for (const s of [-1, 1]) {
      const face = x + s * 0.386;
      box(court, iron, face, 1.479, pz, 0.045, 0.492, 0.571);
      decal(
        court,
        face + s * 0.026,
        1.487,
        pz,
        0.496,
        0.365,
        '#e4d7b9',
        '  087.9  ',
        '#30241a',
        'GALLONS    •    TOTAL',
        (s * Math.PI) / 2,
      );
      decal(
        court,
        face + s * 0.007,
        0.741,
        pz,
        0.42,
        0.212,
        '#99352b',
        'PREMIUM',
        '#ead3a7',
        '',
        (s * Math.PI) / 2,
      );
    }
    const hose = new T.CatmullRomCurve3([
      point(x, 1.64, pz + 0.33),
      point(x + 0.17, 1.25, pz + 0.46),
      point(x + 0.237, 0.34, pz + 0.53),
      point(x + 0.035, 0.266, pz + 0.614),
      point(x, 0.73, pz + 0.495),
      point(x, 1.18, pz + 0.379),
    ]);
    mesh(court, new T.TubeGeometry(hose, 36, 0.029, 7, false), rubber);
    box(court, dark, x, 1.326, pz + 0.373, 0.132, 0.421, 0.11);
    box(court, steel, x, 1.301, pz + 0.462, 0.064, 0.246, 0.057).rotation.x = -0.33;
    barrel(court, x, z + 0.728, 0.155);
  }
  batch(court);
}
