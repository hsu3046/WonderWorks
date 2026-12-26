// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {
  group,
  box,
  ring,
  cylinder,
  ball,
  lathe,
  panel,
  rod,
  cord,
  half,
  pi,
  tau,
  paint,
  rand,
  canvas,
  painted,
  type Parent,
  type Palette,
  type Ink,
} from './kit.ts';
import { wovenPrint } from './fabric.ts';
import { spines, type Prints } from './printing.ts';
const random = rand(277);
export function workshop(m: Palette, p: Prints) {
  for (const spine of p.spines) wovenPrint(spine, m.linen, 4.3, 0.58, 0.45);
  const cloth = spines.map(color => {
    const mat = m.linen.clone();
    mat.color.set(color);
    mat.roughness = 0.82;
    mat.userData.span = 5.12;
    return mat;
  });
  const threadMap = canvas(512, 1024, (c, w, h) => {
    const rng = rand(222);
    c.fillStyle = '#fffbeb';
    c.fillRect(0, 0, w, h);
    // Laid strands with the odd loose turn running back across the wind.
    for (let j = -1; j <= 170; j++) {
      const y = j * 6.05,
        shift = (rng() - 0.525) * 6;
      c.strokeStyle = 'rgba(51,38,19,' + (0.14 + rng() * 0.21) + ')';
      c.lineWidth = 0.9 + rng() * 0.92;
      c.beginPath();
      c.moveTo(0, y);
      c.bezierCurveTo(160, y + shift, 450, y - 0.84 * shift, w, y);
      c.stroke();
      for (let i = 0; i < 260; i++) {
        c.fillStyle = i % 2 ? '#35161118' : '#ffffff88';
        c.fillRect(w * rng(), y + rng() * 6, 5 * rng(), 1);
      }
    }
  });
  const threads = new Map<Ink, T.MeshStandardMaterial>();
  function winding(ink: Ink) {
    let mat = threads.get(ink);
    if (!mat) {
      const base = typeof ink === 'string' ? ink : '#' + ink.color.getHexString();
      mat = painted(threadMap, base, 0.87);
      mat.bumpMap = threadMap;
      mat.bumpScale = 0.033;
      threads.set(ink, mat);
    }
    return mat;
  }
  // Folded ends of the jacket wrap around a block of separate page edges.
  function book(g: Parent, x: number, y: number, z: number, w: number, h: number, d: number, i: number, a = 0) {
    const b = group(g, x, y, z, a),
      k = i % p.spines.length;
    const c = cloth[k];
    box(b, m.paper, 0, h / 2, -0.25, w - 0.61, h - 0.39, d - 0.53, 0.115);
    for (const j of [0.106, h - 0.106]) box(b, c, 0, j, 0, w, 0.212, d, 0.082);
    box(b, c, 0, h / 2, d / 2 - 0.22, w - 0.02, h - 0.08, 0.58, 0.19);
    panel(b, p.spines[k], 0, h / 2, d / 2 + 0.08, w - 0.27, h - 0.23);
    for (const y of [0.26, h - 0.26]) box(b, c, 0, y, d / 2 + 0.06, w, 0.043, 0.05, 0.02);
    if (i % 4 === 0) box(b, '#af3529', w * 0.48, h * 0.42, -d * 0.17, w * 0.18, 0.044, d * 0.08).rotation.z = -0.14;
    return b;
  }
  function stack(g: Parent, x: number, y: number, z: number, w: number, h: number, d: number, i: number) {
    const count = Math.max(1, Math.round(h / (w * 0.132)));
    for (let j = 0; j < count; j++) {
      const b = book(
        g,
        x + Math.sin(i + j) * 0.44,
        y + (j * h) / count,
        z,
        w * (1 + random() * 0.05),
        h / count,
        d + random(),
        i + j,
        (random() - 0.5) * 0.097,
      );
      if (j === count - 1) {
        panel(b, p.covers[(j + i) % 3], 0, h / count + 0.012, 0, w * 0.97, d * 0.977, -half);
        box(b, m.walnut, 0, h / count + 0.003, d * 0.46, w * 0.996, 0.014, 0.041);
      }
    }
  }
  function can(g: Parent, x: number, y: number, z: number, r: number, h: number, i: number, a = 0) {
    const tin = group(g, x, y, z, a);
    cylinder(tin, m.brass, 0, h / 2, 0, r - 0.065, h, 64);
    const body = new T.Mesh(new T.CylinderGeometry(r, r, h - 1.21, 84, 1, true), p.tins[i % 3]);
    tin.add(body);
    body.castShadow = body.receiveShadow = true;
    body.position.y = h / 2 - 0.21;
    body.rotation.y = -half;
    for (const j of [0.16, 0.4, h - 0.82, h - 0.14]) ring(tin, m.brass, 0, j, 0, r, 0.119, 64);
    cylinder(tin, i === 1 ? m.red : m.brass, 0, h - 0.49, 0, r + 0.12, 0.65, 64);
    ring(tin, m.gold, 0, h - 0.08, 0, r * 0.83, 0.132, 64);
    const lid = cylinder(tin, m.milk, 0, h + 0.018, 0, r * 0.58, 0.044, 56);
    lid.receiveShadow = true;
    panel(tin, p.logo, 0, h + 0.061, 0, 1.1 * r, 1.1 * r, -half);
    return tin;
  }
  function spool(g: Parent, x: number, y: number, z: number, r: number, h: number, thread: Ink) {
    const o = group(g, x, y, z);
    cylinder(o, winding(thread), 0, h / 2, 0, r * 0.821, h - 0.43, 48);
    for (const y of [0.18, h - 0.18]) {
      cylinder(o, m.birch, 0, y, 0, r, 0.36, 48);
      ring(o, m.oak, 0, y, 0, r - 0.053, 0.065, 48);
    }
    cylinder(o, m.wood, 0, h + 0.01, 0, r * 0.21, 0.037, 20);
    ring(o, m.brass, 0, h + 0.043, 0, r * 0.24, 0.034);
    ring(o, m.wood, 0, h + 0.014, 0, r * 0.8, 0.031);
    for (let j = 0; j < 7; j++) {
      const L = ring(o, thread, 0, 1.24 + ((h - 2.35) * j) / 6, 0, r * 0.821, 0.035, 52);
      L.rotation.z = 0.159 * Math.cos(j * 2.24);
    }
    return o;
  }
  function mug(g: Parent, x: number, y: number, z: number, r: number, h: number, c: Ink, a: number, coffee = false) {
    const o = group(g, x, y, z, a);
    lathe(o, c, 0, 0, 0, [
      [0, 0],
      [0.7 * r, 0],
      [r - 0.28, 0.5],
      [r, h - 0.27],
      [r - 0.05, h],
      [r - 0.38, h],
      [r - 0.47, h - 0.27],
      [r - 0.5, 1],
      [0.7 * r, 0.72],
      [0, 0.72],
    ]);
    ring(o, m.milk, 0, h - 0.058, 0, r - 0.2, 0.209);
    ring(o, m.ink, 0, h - 0.59, 0, r - 0.02, 0.07);
    cord(
      o,
      c,
      [
        [r - 0.1, h * 0.81, 0],
        [r + 2, h * 0.87, 0],
        [r + 3.5, h * 0.68, 0],
        [r + 2.5, h * 0.33, 0],
        [r - 0.1, h * 0.25, 0],
      ],
      0.49,
      false,
      30,
      14,
    );
    if (coffee) {
      cylinder(o, paint('#2f1409', 0.096), 0, h - 1.7, 0, r - 0.43, 0.43, 48);
      ring(o, '#c4813a', 0, h - 1.474, 0, r - 0.55, 0.055);
      for (let i = 0; i < 45; i++) {
        const t = random() * tau;
        ball(o, '#bd7732', (r - 0.7) * Math.cos(t), h - 1.471, (r - 0.7) * Math.sin(t), 0.06, 0.03, 0.06, 7);
      }
    }
    return o;
  }
  function pencil(g: Parent, x: number, y: number, z: number, len: number, c: Ink, rot = 0) {
    const o = group(g, x, y, z, rot);
    cylinder(o, c, 0, len / 2, 0, 0.38, len, 6);
    for (const v of [0, 0.12, 0.51, 0.65]) cylinder(o, m.gold, 0, v + 0.09, 0, 0.406, 0.09, 18);
    cylinder(o, m.steel, 0, 0.43, 0, 0.391, 0.66, 20);
    cylinder(o, '#db806b', 0, -0.22, 0, 0.39, 0.55, 20);
    cylinder(o, m.birch, 0, len + 0.76, 0, 0.068, 1.53, 14, 0.38);
    cylinder(o, m.graphite, 0, len + 1.66, 0, 0.006, 0.32, 12, 0.078);
    return o;
  }
  function pencils(g: Parent, x: number, y: number, z: number) {
    mug(g, x, y, z, 4.8, 10.2, m.ivory, 0.3);
    for (let i = 0; i < 16; i++) {
      const t = (tau * i) / 16,
        q = i % 2 ? 0.35 : 0.25;
      const o = pencil(
        g,
        x + 0.62 * Math.cos(t),
        y + 1.4,
        z + 0.62 * Math.sin(t),
        14 + random() * 7,
        [m.ochre, m.red, m.mint, m.blue, m.forest, m.ink, m.birch][i % 7],
        -t,
      );
      o.rotation.order = 'YXZ';
      o.rotation.z = -q;
    }
  }
  function letter(g: Parent, x: number, y: number, z: number, w = 18, a = 0) {
    const o = group(g, x, y, z, a);
    box(o, m.note, 0, 0.064, 0, w, 0.128, w * 0.56, 0.045);
    panel(o, p.parcel, 0, 0.138, 0, w - 0.08, w * 0.56 - 0.055, -half);
    return o;
  }
  function clip(g: Parent, x: number, y: number, z: number, c: Ink, a: number, s = 1) {
    const o = group(g, x, y + 0.07, z, a);
    o.scale.setScalar(s);
    cord(
      o,
      c,
      [
        [0.2, 0, 1.1],
        [0.2, 0, -1],
        [0, 0, -1.25],
        [-0.21, 0, -1],
        [-0.24, 0, 1.4],
        [0.05, 0.065, 1.66],
        [0.4, 0.09, 1.37],
        [0.42, 0.05, -1.25],
        [0, 0, -1.65],
        [-0.45, 0, -1.24],
        [-0.45, 0, 0.85],
      ],
      0.055,
      false,
      60,
      8,
    );
  }
  // Scalloped tape edge and contrasting metal spring wire.
  function pin(g: Parent, x: number, y: number, z: number, a = 0) {
    const o = group(g, x, y, z, a);
    for (const s of [-1, 1]) {
      const t = group(o, 0, s * 0.44, 0);
      t.rotation.z = -s * 0.081;
      box(t, m.birch, -2.12, 0, 0, 3.82, 0.59, 1.34, 0.13);
      box(t, m.oak, 1.38, 0.01, 0, 2.54, 0.48, 1.32, 0.1);
      box(t, m.birch, 3.31, -0.02 * s, 0, 1.3, 0.59, 1.34, 0.13);
      rod(o, m.steel, [-0.14, 0.06, s * 0.69], [-1.3, 0.75 * s, s * 0.69], 0.067);
    }
    for (let i = -4; i <= 4; i++) ring(o, m.steel, 0, 0, 0.14 * i, 0.4, 0.073, 16).rotation.x = 0;
    return o;
  }
  function tape(g: Parent, x: number, y: number, z: number, r: number, h: number, c: Ink) {
    const o = group(g, x, y, z);
    lathe(o, c, 0, 0, 0, [
      [r * 0.73, 0],
      [r, 0],
      [r, h],
      [r * 0.73, h],
      [r * 0.73, 0],
    ]);
    lathe(o, m.paper, 0, 0, 0, [
      [r * 0.69, 0],
      [r * 0.73, 0],
      [r * 0.73, h],
      [r * 0.69, h],
      [r * 0.69, 0],
    ]);
    for (let i = 0; i < 5; i++) ring(o, m.note, 0, h, 0, r * (0.77 + 0.05 * i), 0.014, 44);
    return o;
  }
  // A stamped network of veins curves with the actual leaf surface.
  const greens = ['#436733', '#759641', '#496632', '#739344', '#4a7137'];
  const veins = canvas(384, 576, (c, w, h) => {
    const r = rand(807);
    const fill = c.createLinearGradient(0, 0, w, 0);
    for (const [k, v] of ['#fdfbdd', '#d6e5cf', '#b5c998', '#e0e7c7', '#fffbe4'].entries())
      fill.addColorStop(k / 4, v);
    c.fillStyle = fill;
    c.fillRect(0, 0, w, h);
    c.lineCap = 'round';
    for (const s of [-1, 1]) {
      for (let j = 0; j < 88; j++) {
        const y = h * (0.08 + (0.91 * (j + r() * 0.4)) / 88);
        const reach = w * (0.36 + 0.15 * r());
        c.strokeStyle = j % 9 === 0 ? '#fff8beba' : j % 2 === 0 ? '#516e412e' : '#eeffcd40';
        c.lineWidth = j % 9 === 0 ? 2.7 : 1 + r();
        c.beginPath();
        c.moveTo(w / 2, y);
        c.bezierCurveTo(
          w / 2 + s * reach * 0.44,
          y - 19,
          w / 2 + s * reach * 0.62,
          y - 28,
          w / 2 + s * reach,
          y - 104,
        );
        c.stroke();
      }
    }
    c.fillStyle = '#f9eea9';
    c.beginPath();
    c.moveTo(w / 2 - 4, h);
    c.lineTo(w / 2, 0);
    c.lineTo(w / 2 + 4, h);
    c.fill();
    for (let i = 0; i < 22000; i++) {
      c.fillStyle = i % 3 ? '#30502320' : '#ffffd665';
      c.fillRect(r() * w, r() * h, r() * 2.5, r() * 3.6);
    }
  });
  const leaves = greens.map(color => {
    const leaf = painted(veins, color, 0.48);
    leaf.bumpMap = veins;
    leaf.bumpScale = 0.017;
    leaf.defines = { ...leaf.defines, AIB_LEAF: 1 };
    return leaf;
  });
  const clay = m.plaster.clone();
  clay.color.set('#bc6241');
  clay.normalScale.setScalar(0.25);
  const soil = m.plaster.clone();
  soil.color.set('#3e251b');
  soil.normalScale.setScalar(0.85);
  function plant(g: Parent, x: number, y: number, z: number, s = 1) {
    const o = group(g, x, y, z);
    o.scale.setScalar(s);
    lathe(o, clay, 0, 0, 0, [
      [0, 0],
      [4.35, 0],
      [5.6, 8],
      [6.25, 8.1],
      [6.25, 9.5],
      [5.3, 9.5],
      [5.35, 8],
    ]);
    ring(o, '#d59169', 0, 9.36, 0, 6.14, 0.14);
    cylinder(o, soil, 0, 8.2, 0, 5.32, 1, 32);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.399,
        h = 10 + random() * 22,
        w = 3 + random() * 10;
      const end = group(o, 0, 8, 0, a);
      rod(end, greens[i % greens.length], [0, 0, 0], [w * 0.7, h * 0.8, 0], 0.088, 6);
      const leaf = group(end, w * 0.7, h * 0.8, 0);
      leaf.rotation.z = -0.6 - random() * 1.58;
      leaf.rotation.y = random() * pi;
      const shape = new T.SphereGeometry(1, 12, 9);
      const pos = shape.attributes.position;
      for (let j = 0; j < pos.count; j++) {
        const u = pos.getX(j),
          v = pos.getY(j),
          q = pos.getZ(j);
        shape.attributes.uv.setXY(j, 0.5 + 0.485 * u, 0.5 + 0.49 * v);
        const curl = 0.18 * q + 0.79 * u * u - 0.97 * v * (v + 1) + 0.1 * u * Math.sin(8 * v + i);
        pos.setXYZ(j, u * 2.55 * (1 - v * 0.33) * (1 - 0.27 * v * v), (v + 1) * 4.3, curl);
      }
      shape.computeVertexNormals();
      const surface = new T.Mesh(shape, leaves[(i + 1) % leaves.length]);
      leaf.add(surface);
      surface.castShadow = surface.receiveShadow = true;
    }
    return o;
  }
  return { book, stack, can, spool, mug, pencils, letter, clip, pin, pencil, tape, plant };
}
export type Tools = ReturnType<typeof workshop>;
