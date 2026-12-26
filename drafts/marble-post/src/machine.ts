// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {
  ball,
  batch,
  bolt,
  box,
  cylinder,
  group,
  half,
  mesh,
  panel,
  pi,
  ring,
  rod,
  tau,
  type Ink,
  type Palette,
} from './kit.ts';
import { layout, pulley, R, MID, RAIL, wheels, type Body, type Surface } from './plan.ts';
import type { Prints } from './printing.ts';
import type { Tools } from './objects.ts';
import { catsEye, cradleSteel } from './marble.ts';
import type { Tracks } from './track.ts';

export function machine(scene: T.Scene, m: Palette, p: Prints, tools: Tools, tracks: Tracks) {
  const moving = group(scene),
    actors: Record<string, T.Group> = {};
  const units = layout().slice(1);
  const map: Record<Surface, Ink> = {
    beech: m.birch,
    brass: m.brass,
    steel: m.steel,
    pencil: m.red,
    enamel: m.forest,
    tin: m.mint,
    rubber: m.rubber,
    paper: m.note,
    glass: m.glass,
    felt: m.forest,
  };
  const marbles: string[] = [];
  function tile(g: T.Group, i: number) {
    const c = i % 7 === 0 ? m.red : i % 7 === 4 ? m.forest : m.ivory;
    const dots = c === m.ivory ? m.ink : m.ivory;
    box(g, c, 0, 0, 0, 1.14, 6.1, 3.3, 0.033, 2);
    const sep = c === m.ivory ? m.gold : m.bright;
    for (const s of [-1, 1]) {
      box(g, sep, 0.565 * s, 0, 0, 0.012, 0.039, 3, 0.005);
      ball(g, sep, s * 0.526, 0, 0, 0.046, 0.118, 0.118, 12);
      for (const y of [-1, 1]) {
        const count = ((i * 3 + (y > 0 ? 2 : Math.floor(i / 3) + 5)) % 6) + 1;
        const dot = (dy: number, z: number) => {
          const disc = cylinder(
            g,
            count === 1 && c === m.ivory ? m.red : dots,
            s * 0.5606,
            1.48 * y + dy,
            z,
            count === 1 ? 0.34 : 0.218,
            0.021,
            12,
          );
          disc.rotation.z = half;
        };
        if (count % 2) dot(0, 0);
        for (const corner of [-1, 1]) {
          if (count >= 2) dot(corner * 0.81, corner * 0.8);
          if (count >= 4) dot(-corner * 0.81, corner * 0.8);
          if (count === 6) dot(0, corner * 0.8);
        }
      }
    }
  }
  function wheel(g: T.Group) {
    rod(g, m.steel, [0, 0, -6.1], [0, 0, 6.1], 0.217);
    const { centre, tread, flange, inner, lip } = wheels;
    for (const a of [-1, 1]) {
      const z = a * centre;
      cylinder(g, m.rubber, 0, 0, z, tread, 1.5, 72).rotation.x = half;
      cylinder(g, m.red, 0, 0, z, 1.86, 1.59, 40).rotation.x = half;
      cylinder(g, m.steel, 0, 0, a * inner, flange, lip, 48).rotation.x = half;
      cylinder(g, m.red, 0, 0, a * (inner + 0.5), 1.78, 1.08, 32).rotation.x = half;
      ring(g, m.gold, 0, 0, z + a * 0.815, 1.58, 0.094, 28).rotation.x = 0;
      cylinder(g, m.brass, 0, 0, z + a * 0.89, 0.61, 0.25, 24).rotation.x = half;
      for (let i = 0; i < 6; i++) {
        const t = (tau * i) / 6;
        cylinder(g, m.walnut, 1.17 * Math.cos(t), 1.17 * Math.sin(t), z + a * 0.803, 0.198, 0.047, 10).rotation.x =
          half;
      }
    }
  }
  function coach(g: T.Group) {
    // The long centre sill clears the inboard flanges. The wheelsets
    // turn under the deck and the paper rests directly on the flatbed.
    const floor = 2.28;
    box(g, m.red, 0, 0.43, 0, 19, 2.66, 5.75, 0.24, 2);
    box(g, m.red, 0, floor - 0.27, 0, 19, 0.54, 11.8, 0.14, 2);
    for (const s of [-1, 1]) {
      const z = s * 5.79;
      box(g, m.rubber, 9.9 * s, -0.42, 0, 1, 1.45, 2.9, 0.09);
      box(g, m.gold, 0, 2, z, 18.45, 0.146, 0.41, 0.068);
      box(g, m.red, -2.2, 3.51, z, 14.45, 2.69, 0.38, 0.15);
      panel(g, p.mail, -2.2, 3.55, z + s * 0.21, 12.85, 2.61, 0, s < 0 ? pi : 0);
      for (const x of [-6.35, 6.35]) cylinder(g, m.brass, x, -0.87, s * 2.71, 0.486, 0.42, 24).rotation.x = half;
    }
    box(g, m.birch, -9.18, 3.41, 0, 0.62, 2.6, 11.5, 0.15);
    box(g, m.gold, 5.8, 3.81, 0, 2.02, 3.32, 2.02, 0.17);
    box(g, m.forest, 5.8, 5.825, 0, 2.1, 1, 2.1, 0.026, 2);
    box(g, m.forest, 6.24, 3.24, 0, 4.81, 2.1, 9, 0.4);
    for (let i = 0; i < 9; i++) tools.letter(g, -2.52, floor + 0.139 * i, 0, 11.62, 0.108 * Math.sin(i * 8));
    // Two straps wrap the stack. Their legs are outside the envelope edges.
    for (const x of [-6.18, 0.48]) {
      for (const z of [-4.05, 4.05]) box(g, m.walnut, x, 2.89, z, 0.29, 1.36, 0.127, 0.048);
      box(g, m.walnut, x, 3.586, 0, 0.29, 0.112, 8.226, 0.051);
      box(g, m.brass, x, 3.66, 1.68, 0.386, 0.12, 0.46, 0.034);
    }
    for (const z of [-3.73, 3.73]) ball(g, m.bright, 8.56, 3.25, z, 0.45, 0.64, 0.64);
  }
  function makeBody(b: Body) {
    const g = (actors[b.id] = group(moving));
    g.name = b.id;
    if (b.parts[0].surface === 'glass') {
      marbles.push(b.id);
      return;
    }
    if (b.id.startsWith('tile')) tile(g, +b.id.slice(4));
    else if (b.id.startsWith('bob')) {
      ball(g, m.chrome, 0, -16, 0, R, R, R, 52);
      for (const s of [-1, 1]) {
        rod(g, m.zinc, [0, -14.43, 0.43 * s], [0, 0, 4.85 * s], 0.04, 7);
        ring(g, m.bright, 0, 0, 4.87 * s, 0.48, 0.091, 16).rotation.x = 0;
      }
      cylinder(g, m.gold, 0, -14.4, 0, 0.51, 0.28, 18);
    } else if (b.id.startsWith('wheels')) wheel(g);
    else if (b.id === 'coach') coach(g);
    else if (b.id === 'mill') {
      for (let i = 0; i < 6; i++) {
        const vane = group(g);
        vane.rotation.z = (i * pi) / 3;
        box(vane, i % 2 ? m.ochre : m.red, 0, -3.6, 0, 0.21, 5.45, 3.25, 0.019);
        panel(vane, p.ticket, 0.106, -3.57, 0, 3.1, 5.4, 0, half);
        panel(vane, p.ticket, -0.106, -3.57, 0, 3.1, 5.4, 0, -half);
        box(vane, i % 2 ? m.red : m.forest, 0.29, -3.55, 1.65, 0.47, 5.47, 0.079);
        for (const j of [-1, -5.97]) ball(vane, m.gold, 0.28, j, 1.705, 0.109, 0.109, 0.05, 12);
        box(vane, m.gold, 0, -6.13, 0, 0.214, 0.14, 3.3, 0.018);
      }
      rod(g, m.red, [0, 0, -2.31], [0, 0, 2.31], 1.13, 24);
      for (const z of [-2.26, 2.26]) ring(g, m.bright, 0, 0, z, 0.83, 0.21, 26).rotation.x = 0;
    } else if (b.id.startsWith('tag')) {
      const i = +b.id.slice(3);
      // Hang below the pin, with only the two eyelets around its axle.
      box(g, m.note, 0, -5.145, 0, 0.29, 9.71, 6, 0.019);
      for (const s of [-1, 1]) {
        panel(g, p.tags[i], s * 0.146, -5.145, 0, 5.94, 9.68, 0, s * half);
        ring(g, m.brass, 0, 0, s * 2, 0.54, 0.121, 14).rotation.x = 0;
      }
      box(g, m.red, 0, -9.9, 0, 0.294, 0.16, 5.97);
    } else if (b.id === 'letter') {
      box(g, m.note, 0, 0.0725, 0, 19.2, 11.855, 0.56, 0.149, 2);
      panel(g, p.card, 0, 0, 0.288, 19.07, 11.85);
      panel(g, p.cardBack, 0, 0, -0.288, 19.07, 11.85, 0, pi);
      box(g, m.walnut, 0, -5.875, 0, 19.1, 0.25, 0.94, 0.107);
      for (const x of [-6.8, 6.8]) {
        box(g, m.brass, x, -5.55, 0, 1.16, 0.832, 1.01, 0.083);
        bolt(g, m, x, -5.68, 0.54, 0.241).rotation.x = half;
      }
    } else {
      for (const q of b.parts) {
        const [w, h, d] = q.size;
        const col =
          q.name === 'latch'
            ? m.red
            : q.name === 'knob'
              ? m.brass
              : q.name === 'weight'
                ? m.brass
                : q.name === 'stop'
                  ? m.forest
                  : map[q.surface];
        if (b.id === 'scale' && q.name === 'rim') {
          const [x, y, z] = q.at;
          // The viewing window takes the lateral reaction of the
          // marble. Keep its inner face flush with the folded tin wall.
          const span = w > d ? w - 0.2 : w; // Butt the inset lips against the ends.
          box(g, m.mint, x, y - 1.0125, z, span, 1.025, d, 0.025);
          box(g, m.glass, x, y + 0.41, z, span, 1.82, d, 0.014);
          box(g, m.brass, x, y + 1.41, z, span, 0.18, d, 0.021);
          for (const sign of [-1, 1])
            rod(
              g,
              m.brass,
              [x + sign * (w / 2 - 0.151), y - 1.4, z + sign * (d / 2 - 0.151)],
              [x + sign * (w / 2 - 0.151), y + 1.49, z + sign * (d / 2 - 0.151)],
              0.118,
            );
        } else if (q.name === 'axle') rod(g, m.brass, [0, 0, -4.42], [0, 0, 21.12], 0.48);
        else if (b.id === 'pan' && q.name === 'edge') {
          // Butt the long sides up to the inner faces of the two folded ends.
          box(g, col, ...q.at, w - 1.4, h, d, 0.173, 2);
        } else if (b.id === 'scale' && q.name === 'finger') {
          box(g, col, 2.725, 0, q.at[2], 5.45, h, d, 0.135, 2);
        } else box(g, col, ...q.at, w, h, d, Math.min(0.176, h * 0.22), 2).rotation.z = q.angle;
      }
      if (b.id === 'scale') {
        for (const z of [-4.49, 21.19]) {
          const o = bolt(g, m, 0, 0, z, 0.79);
          o.rotation.x = half;
        }
        for (const x of [-16, -14]) cylinder(g, m.steel, x, 2.68, 0, 0.5, 0.24, 6);
      }
      if (b.id === 'button') {
        // A guided pushrod joins the moving head to the fixed receiver.
        rod(g, m.steel, [1.06, 0, 0], [3.54, 0, 0], 0.73, 24);
      }
      if (b.id === 'gate') {
        box(g, m.brass, 0, 5.53, 0, 1, 0.68, 11.1, 0.15);
        for (const z of [-1.43, 1.43]) {
          bolt(g, m, 0, 5.91, z, 0.33);
          bolt(g, m, -0.33, 1.44, z, 0.24).rotation.z = half;
        }
        for (const z of [-5.2, 5.2]) rod(g, m.gold, [-2.03, 5.53, z], [0.11, 5.53, z], 0.18);
      }
      if (b.id === 'pan') {
        for (const z of [-4.45, 4.45]) {
          rod(g, m.gold, [-8.68, 4.16, z], [8.68, 4.16, z], 0.129);
          for (const x of [-7, 7]) rod(g, m.brass, [x, 0, z], [1.9, 8.55, z * 1.17], 0.135);
        }
        panel(g, p.mail, 0, 2.1, 4.515, 14.2, 3.52);
      }
    }
    batch(g);
  }
  units.forEach(makeBody);
  const cords: Array<{ line: T.Mesh; id: string; h: number }> = [];
  for (const z of [MID - 5.2, MID + 5.2]) {
    for (const id of ['pan', 'gate']) {
      const x = id === 'pan' ? pulley.pan + 1.9 : pulley.gate - 1.9;
      const line = mesh(moving, m.red, new T.CylinderGeometry(0.094, 0.094, 1, 10), x, 0, z);
      cords.push({ line, id, h: id === 'pan' ? 8.55 : 5.53 });
    }
  }
  // The card rises on two sliding shafts. Their bottoms stay inside the
  // box even when the carrier is parked against its felt stop.
  const guides = [-6.8, 6.8].map(dx => {
    const shaft = cylinder(moving, m.brass, 110 + dx, 0, RAIL, 0.216, 1, 16);
    for (const s of [-1, 1])
      for (let k = 0; k < 3; k++)
        cylinder(moving, k === 2 ? m.gold : m.zinc, 110 + dx, 15.85 + 0.37 * k, RAIL + s * 1.18, 0.54, 0.32, 20);
    return shaft;
  });
  const centres = [...Array.from({ length: 4 }, () => new T.Vector3()), actors.honey.position, actors.jade.position];
  const position = (t: number) => {
    for (const b of units) {
      const o = actors[b.id];
      tracks[b.id].sample(t, o.position, o.quaternion);
    }
    for (let i = 0; i < 4; i++) {
      const pivot = actors['bob' + i];
      centres[i].set(0, -16, 0).applyQuaternion(pivot.quaternion).add(pivot.position);
    }
    for (const shaft of guides) {
      const tip = actors.letter.position.y - 5.94;
      shaft.scale.y = Math.max(0.01, tip - 1.06);
      shaft.position.y = 1.06 + shaft.scale.y / 2;
    }
    for (const { line, id, h } of cords) {
      const y = actors[id].position.y + h;
      line.scale.y = 80.7 - y;
      line.position.y = (y + 80.7) * 0.5;
    }
  };
  position(0);
  function addGlass(probe: T.CubeTexture, cradle: T.CubeTexture) {
    for (const id of marbles) actors[id].add(catsEye(id, probe));
    const steel = cradleSteel(cradle, centres);
    moving.traverse(o => {
      if (o instanceof T.Mesh && o.material === m.chrome) o.material = steel;
    });
  }
  return { moving, actors, position, addGlass };
}
