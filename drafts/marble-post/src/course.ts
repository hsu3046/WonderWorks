// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {
  box,
  cylinder,
  rod,
  ball,
  ring,
  bolt,
  cord,
  group,
  mesh,
  half,
  tau,
  lathe,
  batch,
  panel,
  type Ink,
  type Parent,
  type Palette,
} from './kit.ts';
import { glaze } from './enamel.ts';
import {
  coil,
  bend,
  spiral,
  patch,
  bowl,
  funnel,
  pencils,
  leadAxis,
  pulley,
  layout,
  R,
  MID,
  START,
  RAIL,
  TURN,
  rampY,
  type Part,
  type Shell,
  type XYZ,
} from './plan.ts';
import type { Tools } from './objects.ts';
import type { Prints } from './printing.ts';

function surface(g: Parent, part: Shell, m: Ink) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(part.vertices, 3));
  geo.setIndex(part.indices);
  const uv = [];
  for (let i = 0; i < part.vertices.length; i += 3) uv.push(part.vertices[i] / 28, part.vertices[i + 2] / 28);
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const o = mesh(g, m, geo);
  o.material = o.material.clone();
  o.material.side = T.DoubleSide;
  return o;
}
export function workshopCourse(parent: Parent, m: Palette, p: Prints, tools: Tools) {
  const wood = group(parent),
    steel = group(parent),
    east = group(parent),
    west = group(parent),
    track = group(parent);
  const heads = [m.red, m.vermilion, m.ochre, '#8da447', m.mint, m.blue, m.cobalt, '#88425a'];
  function fixed(q: Part) {
    const {
      at: [x, y, z],
      size: [w, h, d],
      angle,
      name,
    } = q;
    if (name === 'table') {
      box(wood, m.table, x, y, z, w, h, d, 0.64, 3);
      return;
    }
    if (name === 'lead') {
      const pen = group(wood, x, y, z);
      pen.rotation.z = angle;
      const c = z > START ? m.ochre : m.red;
      const shaft = cylinder(pen, c, 0, 0, 0, w, h, 64);
      shaft.rotation.z = -half;
      const sign = z > START ? -1 : 1;
      // The far end is sharpened. Ferrules sit just beyond the running surface.
      if (sign === 1) {
        cylinder(pen, m.birch, -h / 2 - 1.04, 0, 0, 0.54, 2.1, 16, 0.09).rotation.z = -half;
        cylinder(pen, m.graphite, -h / 2 - 2.29, 0, 0, 0.092, 0.46, 14, 0.009).rotation.z = -half;
      } else {
        cylinder(pen, m.steel, -h / 2 - 0.92, 0, 0, 0.555, 1.88, 24).rotation.z = half;
        for (const i of [0.12, 0.27, 0.46, 1.42, 1.57])
          ring(pen, m.gold, -h / 2 - i, 0, 0, 0.574, 0.035, 32).rotation.set(0, half, 0);
        cylinder(pen, '#eb8c73', -h / 2 - 2.41, 0, 0, 0.54, 1.19, 24).rotation.z = half;
        for (const i of [-21.5, 7]) panel(pen, p.pencil, i, 0.188, 0.513, 13, 0.498, -0.351);
        for (const i of [-0.09, 0.14, 0.31])
          ring(pen, m.gold, i - h / 2, 0, 0, 0.54, 0.034, 32).rotation.set(0, half, 0);
      }
      cylinder(pen, m.birch, h / 2 + 0.006, 0, 0, 0.49, 0.03, 18).rotation.z = half;
      cylinder(pen, m.graphite, h / 2 + 0.028, 0, 0, 0.19, 0.028, 18).rotation.z = half;
      return;
    }
    if (name.startsWith('key')) {
      const g = group(steel, x, y, z);
      g.rotation.z = angle;
      const i = +name.slice(3);
      // A rolled top edge made the marble lose visible support at each step.
      // Preserve a small deburred edge on the stamped steel.
      box(g, heads[i], 0, 0, 0, w, h, d, 0.019, 2);
      // Small stamped numerals and a slotted head on each rubber washer.
      const stamp = panel(g, p.keys, -w * 0.29, h / 2 + 0.009, d / 2 - 1.07, 1.59, 1.59, -half);
      const uv = stamp.geometry.attributes.uv;
      for (let j = 0; j < 4; j++) uv.setX(j, (i + uv.getX(j)) / 8);
      for (const sign of [-1, 1]) {
        const offset = sign * (d / 2 - 0.78);
        cylinder(g, m.rubber, 0, 0.28, offset, 0.37, 0.12);
        ball(g, m.steel, 0, 0.33, offset, 0.29, 0.135, 0.29, 18);
        box(g, m.graphite, 0, 0.453, offset, 0.32, 0.027, 0.057, 0.008).rotation.y = i * 2.63 + sign;
        ring(g, m.brass, 0, 0.299, offset, 0.41, 0.033, 24);
        cylinder(g, m.rubber, 0, -0.61, sign * 2.6, 0.44, 0.82);
      }
      return;
    }
    if (q.mesh) {
      if (name === 'coil' || name === 'bend') {
        const a = name === 'coil' ? coil : bend;
        const g = a === coil ? east : west,
          n = Math.ceil(164 * a.laps);
        surface(g, q.mesh, m.birch);
        surface(
          g,
          patch(n, 1, (t, u) => spiral(a, t, (u - 0.5) * 5.4, -0.64)),
          m.oak,
        );
        for (const s of [-1, 1]) {
          surface(
            g,
            patch(n, 1, (t, u) => spiral(a, t, 2.7 * s, -0.64 * u)),
            m.walnut,
          );
          const wire = (height: number, at: number, r: number, mat: Ink) =>
            cord(
              g,
              mat,
              Array.from({ length: n / 2 + 1 }, (_, i) => spiral(a, (2 * i) / n, at * s, height)),
              r,
              false,
              n,
              8,
            );
          // Match the contact at the sphere's equator to the vertical
          // guide used by the solver, including the wire's round section.
          const guide = 2.66 - R + Math.sqrt((R + 0.154) ** 2 - (2.16 - R) ** 2);
          wire(2.16, guide, 0.154, m.brass);
          wire(0.85, 2.79, 0.123, m.gold);
          wire(-0.48, 2.71, 0.06, m.bright);
          for (let i = 0; i <= a.laps * 12; i++) {
            const t = i / (a.laps * 12);
            rod(g, m.brass, spiral(a, t, s * 2.85, -0.49), spiral(a, t, s * 2.85, 2.2), 0.115);
            ball(g, m.brass, ...spiral(a, t, s * 2.85, 2.17), 0.187, 0.187, 0.187, 12);
          }
        }
        for (let j = 0; j <= a.laps * 8; j++) {
          const t = j / (a.laps * 8);
          rod(g, m.brass, spiral(a, t, 2.73, -0.81), spiral(a, t, a === coil ? -8 : -3.2, -0.81), 0.205);
          if (a === bend) {
            const [xx, yy, zz] = spiral(a, t, 0, -0.81);
            const foot = j === 0 ? 33 : 28;
            cylinder(g, m.wood, xx, (yy + foot) / 2, zz, 0.52, yy - foot, 16);
          }
        }
      }
      if (name === 'funnel') {
        const { x, z, base, r, hole } = funnel;
        const at = (t: number, u: number) => bowl(t * tau, hole + (r - hole) * u);
        // Enamel washbasin, matching its actual conic section and rolled lip.
        const bowlSkin = surface(west, q.mesh, glaze());
        const { uv, position } = bowlSkin.geometry.attributes;
        for (let i = 0; i < uv.count; i++) {
          uv.setXY(i, 0.5 + (position.getX(i) - x) / (2 * r), 0.5 - (position.getZ(i) - z) / (2 * r));
        }
        surface(
          west,
          patch(160, 22, (t, u) => {
            const v = at(t, u);
            v[1] -= 0.24;
            return v;
          }),
          m.forest,
        );
        // Match the section count of the outlet collider. The collar sits
        // entirely outside the bore and the sleeve ends flush with the bowl.
        lathe(
          west,
          m.milk,
          x,
          base,
          z,
          [
            [hole, -3.1],
            [hole, 0],
            [hole + 0.155, -0.076],
            [hole + 0.155, -3.1],
            [hole, -3.1],
          ],
          160,
        );
        ring(west, m.brass, x, base - 0.5, z, hole + 0.286, 0.19, 160);
        // Clear the arm, axle and tracks below the bowl.
        for (const a of [0.9, 2.95, 5.27]) {
          const xx = x + Math.cos(a) * 15,
            zz = z + Math.sin(a) * 15;
          cylinder(west, m.wood, xx, 13.49, zz, 0.84, 26.95, 24, 1.18);
          for (const k of [0.56, 26.8]) cylinder(west, m.brass, xx, k, zz, 1.24, 1.08);
        }
        ring(west, m.brass, x, 27.32, z, 14.94, 0.39, 80);
      }
      if (name === 'bowl-lip') {
        // Fold the rolled green bead down the *outside* of the lip.
        // Its top and the interior keep the exact contact mesh, including
        // the low notch where the incoming marble strikes the enamel.
        const verts = q.mesh.vertices;
        const count = verts.length / 6 - 1;
        const band = (offset: number, drop: number, base = false): XYZ[] =>
          Array.from({ length: count + 1 }, (_, j) => {
            const i = j * 6 + (base ? 0 : 3),
              k = offset / funnel.r;
            return [
              verts[i] + (verts[i] - funnel.x) * k,
              verts[i + 1] - drop,
              verts[i + 2] + (verts[i + 2] - funnel.z) * k,
            ];
          });
        const strip = (a: XYZ[], b: XYZ[], mat: Ink) =>
          surface(
            west,
            patch(count, 1, (t, u) => (u ? b : a)[Math.round(t * count)]),
            mat,
          );
        const inner = band(0, 0.404),
          top = band(0, 0),
          fold = band(0.071, 0.068),
          side = band(0.201, 0.186),
          edge = band(0.145, 0.455),
          bottom = band(0.121, 0, true);
        strip(band(0, 0, true), inner, m.milk);
        strip(inner, top, m.forest);
        strip(top, fold, m.forest);
        strip(fold, side, m.forest);
        strip(side, edge, m.forest);
        strip(edge, bottom, m.milk);
        strip(bottom, band(0, 0, true), m.forest);
      }
      return;
    }
    if (name === 'drum') {
      const o = group(west, x, y, z);
      o.rotation.z = angle;
      // A red lacquered spring-steel lid on the preserving jar.
      cylinder(o, '#dd5732', 0, 0.46, 0, 7.55, 0.38, 64);
      for (const s of [0.07, 0.27, 0.48]) ring(o, m.red, 0, s, 0, 7.46, 0.17, 56);
      cylinder(o, m.glass, 0, -6.55, 0, 7.23, 13.6, 56, 7.55);
      cylinder(o, m.mint, 0, -10.68, 0, 7.42, 5.62, 56);
      ring(o, m.steel, 0, -13.25, 0, 7.38, 0.28);
      for (let i = 0; i < 10; i++) {
        const a = (tau * i) / 10;
        rod(
          o,
          m.gold,
          [7.5 * Math.cos(a), 0.04, 7.5 * Math.sin(a)],
          [7.6 * Math.cos(a), -9, 7.6 * Math.sin(a)],
          0.094,
        );
      }
      return;
    }
    const o = group(z < -40 ? wood : z >= 45 ? track : x > 0 ? east : west, x, y, z);
    o.rotation.z = angle;
    if (name === 'rule') {
      box(o, m.birch, 0, 0, 0, w, h, d, 0.019);
      panel(o, p.ruler, 0, h / 2 + 0.0006, 0, w - 0.08, d - 0.19, -half);
    } else if (name === 'mail-chute' || name === 'jump') {
      box(o, m.note, 0, 0, 0, w, h, d, 0.022);
      panel(o, p.ticket, 0, h / 2 + 0.0006, 0, Math.min(w - 1, 15), 4.55, -half);
    } else if (name === 'rail') {
      box(o, m.wood, 0, -0.26, 0, w, h - 0.31, d, 0.13);
      box(o, m.steel, 0, h / 2 - 0.16, 0, w, 0.32, d, 0.093);
      for (let i = -80; i <= 80; i += 10) bolt(o, m, i, h / 2 - 0.044, Math.sign(z - RAIL) * (d / 2 - 0.19), 0.116);
    } else if (name === 'guard' || name.endsWith('-lip') || name === 'rail-end') {
      const bars = name === 'guard' ? [0.4] : [-0.4, 0.4];
      for (const dy of bars) rod(o, m.brass, [-w / 2, dy * (h - 0.25), 0], [w / 2, dy * (h - 0.25), 0], 0.185);
      const n = name === 'guard' ? 8 : Math.ceil(w / 12);
      for (let i = 0; i <= n; i++) {
        const xx = (w - 0.43) * (i / n - 0.5);
        cylinder(o, m.brass, xx, -0.18, 0, 0.13, h + 0.32, 10);
        ball(o, m.gold, xx, 0.4 * (h - 0.25), 0, 0.206, 0.206, 0.206, 12);
      }
    } else if (name !== 'socket') {
      box(
        o,
        q.surface === 'felt' ? m.forest : name === 'domino-plinth' ? m.oak : m.birch,
        0,
        0,
        0,
        w,
        h,
        d,
        name === 'landing' ||
          name === 'domino-plinth' ||
          name === 'exit' ||
          name === 'tongue' ||
          name === 'cradle-in' ||
          name === 'cradle-out'
          ? 0.02
          : Math.min(0.174, h * 0.23),
      );
    }
  }
  for (const q of layout()[0].parts) fixed(q);

  // The working shelf, the legs of the toy metallophone and its little
  // metal nameplate. Each contact plank is supported from underneath.
  box(wood, m.wood, -33.8, 83.99, START, 81, 1.38, 12.4, 0.29);
  box(wood, m.gold, -33.8, 84.23, START + 6.2, 80, 0.09, 0.11, 0.049);
  for (const x of [-65, -35, 0])
    for (const z of [START - 3.6, START + 3.6]) {
      cylinder(wood, m.brass, x, 80.55, z, 0.79, 5.63, 20);
      for (const y of [78, 83]) cylinder(wood, m.gold, x, y, z, 1.14, 0.63);
    }
  const top = (x: number) => leadAxis(x) - pencils.radius - 2.52;
  for (const x of [-127, -101, -76]) {
    const y = top(x);
    tools.stack(wood, x, 77.76, START, 19.4, y - 77.76, 12, (x + 130) % 10);
    box(wood, m.walnut, x, y + 0.26, START, 5.12, 0.52, 5.42, 0.14);
    box(wood, m.brass, x, y + 0.55, START, 4.9, 0.13, 5.17, 0.065);
    for (const s of [-1, 1]) {
      const z = START + s * pencils.gap;
      cylinder(wood, m.brass, x, y + 1.44, z, 0.346, 1.84, 20);
      for (const dy of [0.71, 2.08]) cylinder(wood, m.gold, x, y + dy, z, 0.48, 0.21, 20);
      box(wood, m.rubber, x, y + 2.34, z, 1.68, 0.38, 1.16, 0.085).rotation.z = pencils.theta;
      for (const j of [-1, 1]) bolt(wood, m, x + 1.92 * j, y + 0.628, START + s * 1.98, 0.24);
    }
  }
  const arch = group(wood, -97, top(-101), START - 3.89);
  const rise = 97.6 - top(-101);
  cylinder(arch, m.red, 0, (rise + 0.65) / 2, 0, 0.33, rise - 0.65);
  cylinder(arch, m.brass, 0, 0.34, 0, 1.04, 0.68);
  ring(arch, m.bright, 0, 0.62, 0, 0.78, 0.09);
  ball(arch, m.bright, 0, rise, 0, 0.55, 0.55, 0.55, 16);
  rod(arch, m.brass, [0, rise, -0.45], [0, rise, 6.72], 0.192);
  ball(arch, m.gold, 0, rise, 6.73, 0.326);
  for (const z of [START - 2.6, START + 2.6]) {
    rod(steel, m.wood, [4.1, 84.45, z], [67.79, 73.04, z], 0.53, 10);
    for (const x of [10.2, 24, 39.35]) {
      const h = 84.45 - (x - 4.1) * 0.179 - 64.4;
      cylinder(steel, m.brass, x, 64.4 + h / 2, z, 0.55, h);
      cylinder(steel, m.wood, x, 64.66, z, 1.23, 0.55);
    }
  }

  tools.can(east, 74, 38, -35, 11.58, 15, 2, 0.87);
  tools.can(east, 74, 53, -35, 11.49, 20.3, 0, 0.67);
  ring(east, m.brass, 74, 53.5, -35, 11.6, 0.22);
  for (const x of [63, 70]) cylinder(east, m.gold, x, 45.35, MID, 0.46, 15.2);
  // Two strands carry the pan. Guide posts are behind its metal rim.
  const u = pulley;
  for (const z of [MID - 5.2, MID + 5.2]) {
    for (const x of [u.pan, u.gate]) {
      cylinder(east, m.brass, x, 80.7, z, 1.93, 0.68, 40).rotation.x = half;
      ring(east, m.walnut, x, 80.7, z, 1.89, 0.12).rotation.x = 0;
      rod(east, m.brass, [x, 80.7, z - 0.87], [x, 80.7, z + 0.87], 0.34);
    }
    rod(east, m.red, [u.gate, 82.6, z], [u.pan, 82.6, z], 0.094);
    for (const x of [u.gate, u.pan]) {
      const path: XYZ[] = [];
      for (let i = 0; i <= 10; i++) {
        const a = (i * half) / 10;
        path.push([x + (x === u.gate ? -1 : 1) * 1.9 * Math.cos(a), 80.7 + 1.9 * Math.sin(a), z]);
      }
      cord(east, m.red, path, 0.098, false, 24);
      for (const sign of [-1, 1]) {
        ring(east, m.gold, x, 80.7, z + sign * 0.36, 1.9, 0.108, 48).rotation.x = 0;
        cylinder(east, m.zinc, x, 80.7, z + sign * 0.423, 0.588, 0.184, 20).rotation.x = half;
        bolt(east, m, x, 80.7, z + sign * 0.57, 0.34).rotation.x = sign * half;
      }
    }
    box(east, m.walnut, 39.5, 80.7, z - 0.62, 26.2, 1.02, 0.56, 0.17);
    if (z > MID) {
      // Cantilever the upper felt stop from the guide upright. A brace
      // spanning the lower platform would cut through the descending pan.
      const front = MID + 5.12;
      rod(east, m.brass, [39.5, 48.33, front], [44.51, 48.33, front], 0.219);
      rod(east, m.brass, [39.5, 46.2, z - 0.8], [40.5, 48.33, front], 0.19);
      cylinder(east, m.zinc, 39.5, 48.33, z - 0.8, 0.941, 1.07);
    }
    cylinder(east, m.wood, 39.5, 56.82, z - 0.8, 0.7, 47.76);
    for (const y of [35.1, 79.65]) cylinder(east, m.brass, 39.5, y, z - 0.8, 0.95, 1.66);
  }
  for (const x of [-18, 5, 32]) {
    const y = 51 + ((x + 21) * 7.54) / 57 - 0.71;
    cylinder(east, m.wood, x, (y + 33) / 2, MID, 0.82, y - 33);
    box(east, m.brass, x, y - 0.3, MID, 1.9, 0.54, 6, 0.2);
    cylinder(east, m.zinc, x, 33.84, MID, 1.4, 1.62);
  }
  for (const z of [MID - 4.88, MID + 4.88]) {
    rod(west, m.brass, [-42, 68.65, z], [-19, 68.65, z], 0.34);
    for (const x of [-42, -19]) {
      if (z > MID && x === -42) continue;
      cylinder(west, m.brass, x, 50.7, z, 0.34, 35.9);
      cylinder(west, m.walnut, x, 35, z, 0.89, 4);
      ball(west, m.bright, x, 68.65, z, 0.54);
    }
  }
  rod(west, m.brass, [-42, 68.65, MID - 4.88], [-42, 68.65, MID + 4.88], 0.34);
  for (const x of [-42, -65, -96]) {
    const y = x === -42 ? 50.32 : 50.39 + ((44 + x) * 6) / 58;
    tools.spool(west, x, 33, x === -42 ? MID + 1.05 : MID, 4.72, y - 33, x === -65 ? m.red : m.ochre);
  }
  for (const x of [-77.5, -97]) {
    const top = 38.35 - (x + 102) * 0.04375;
    tools.spool(west, x, 28, TURN, 4.44, top - 28, x === -77.5 ? m.forest : m.red);
  }
  for (let x = -78; x < 98; x += 9) {
    const y = rampY(x) - 1.47;
    // Two separate sleepers where the arm swings through the rails.
    if (x < -52 || x > -35) box(track, m.oak, x, y - 0.56, RAIL, 2.74, 1.19, 14.4, 0.19).rotation.z = -0.073;
    else
      for (const z of [-4.8, 4.8])
        box(track, m.walnut, x, y - 0.6, RAIL + z, 2.74, 1.2, 4.6, 0.19).rotation.z = -0.073;
    if (x < -31 || x % 3 === 0)
      for (const z of [-4.8, 4.8]) {
        const h = y - 1.035;
        box(track, m.walnut, x, h / 2, RAIL + z, 1.83, h, 2.66, 0.13);
      }
  }
  for (let i = 0; i < 5; i++) {
    const x = -3 + 15 * i,
      y = rampY(x) + 18;
    cylinder(track, m.walnut, x, (y + 2.08) / 2, RAIL - 8.8, 0.53, y - 2.08);
    cylinder(track, m.gold, x, 1.05, RAIL - 8.8, 1.1, 2.1);
    rod(track, m.brass, [x, y, RAIL - 9.3], [x, y, RAIL + 4], 0.196);
    ball(track, m.gold, x, y, RAIL + 4, 0.323);
  }
  for (const g of [wood, steel, east, west, track]) batch(g);
}
