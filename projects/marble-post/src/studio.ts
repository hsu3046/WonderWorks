// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The outside view is a cutaway of the same room. Each wall carries its
// fittings, so a poster or a windowsill never hangs in mid-air.
import * as T from 'three';
import {
  batch,
  box,
  cylinder,
  group,
  half,
  ink,
  lathe,
  panel,
  pi,
  rand,
  ring,
  rod,
  tau,
  type Parent,
  type Palette,
} from './kit.ts';
import { cream, lines, navy, type, type Prints } from './printing.ts';
import type { Tools } from './objects.ts';
import { wovenPrint } from './fabric.ts';
import { curtain } from './curtain.ts';
import { garden } from './window.ts';

function wovenMat(m: Palette) {
  const seed = rand(1995);
  const rug = ink(1536, 896, (c, w, h) => {
    c.fillStyle = '#99483b';
    c.fillRect(0, 0, w, h);
    const sand = '#e5bf87',
      saffron = '#e5a758',
      indigo = '#284850',
      blue = '#609694';
    const trim = [indigo, sand, '#ad5339', saffron, indigo];
    for (const [k, offset] of [10, 28, 38, 104, 121].entries()) {
      c.strokeStyle = trim[k];
      c.lineWidth = k === 0 || k === 4 ? 18 : 6;
      c.strokeRect(offset, offset, w - 2 * offset, h - 2 * offset);
    }
    function diamond(x: number, y: number, r: number, colors: string[]) {
      for (const color of colors) {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(x - r, y);
        c.lineTo(x, y + r);
        c.lineTo(x + r, y);
        c.lineTo(x, y - r);
        c.fill();
        r *= 0.67;
      }
    }
    for (let x = 74; x < w - 70; x += 63) for (const y of [71, h - 71]) diamond(x, y, 29, [sand, indigo, saffron]);
    for (let y = 132; y < h - 120; y += 63) for (const x of [71, w - 71]) diamond(x, y, 29, [sand, indigo, saffron]);
    for (let i = -4; i <= 4; i++)
      for (let j = -2; j <= 2; j++) {
        const x = w / 2 + 142 * i,
          y = h / 2 + 142 * j;
        if ((i + j) % 2 === 0 && Math.abs(i) < 4 && Math.abs(j) < 2) {
          diamond(x, y, 134, [indigo, blue, sand, indigo]);
          for (const d of [-1, 1]) {
            diamond(x + 56 * d, y, 17, [saffron]);
            diamond(x, y + 56 * d, 17, [saffron]);
          }
        } else diamond(x, y, 23, [saffron, indigo]);
      }
    for (let y = 1; y < h; y += 2) lines(c, y % 4 === 1 ? '#47211244' : '#fddcab33', 1, [0, y], [w, y]);
    for (let x = 0; x < w; x += 3) lines(c, 'rgba(255,235,197,' + seed() * 0.18 + ')', 1.4, [x, 0], [x, h]);
  });
  wovenPrint(rug, m.linen, 12.7, 7.4, 0.86);
  rug.roughness = 0.98;
  return rug;
}

function floorboards(g: Parent, m: Palette) {
  // Different cuts and a little colour variation from board to board.
  const boards = ['#bd9776', '#ba8e69', '#c69d7d', '#bc9273', '#b39379'].map((tint, index) => {
    const plank = m.wood.clone();
    plank.color.set(tint);
    plank.userData.span = 118 + index * 6.7;
    return plank;
  });
  const select = rand(930);
  box(g, m.walnut, 38, -77.5, 91.5, 440, 5, 370);
  // Stagger the joints rather than repeating a square of parquet.
  for (let i = 0; i < 26; i++) {
    const depth = 370 / 26,
      offset = 48 + ((101 * i) % 124);
    let a = -182;
    for (const b of [a + offset, a + offset + 211, 258]) {
      const base = boards[Math.floor(select() * boards.length)];
      box(g, base, (a + b) / 2, -74.3, -93.5 + (i + 0.5) * depth, b - a - 0.11, 1.6, depth - 0.12, 0.069);
      a = b;
    }
  }
  const carpet = group(g, -14, -73.41, 153, 0.018);
  // Map the weave onto the pile itself. A separate decal 0.11 mm above
  // the backing fell into the same depth sample across the room.
  const rug = box(carpet, wovenMat(m), 0, 0.2225, 0, 247, 0.411, 144, 0.12);
  rug.geometry = rug.geometry.clone();
  const { position, uv } = rug.geometry.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, 0.5 + position.getX(i) / 247, 0.5 - position.getZ(i) / 144);
  for (const j of [-1, 1])
    for (let i = 0; i < 112; i++)
      box(
        carpet,
        m.linen,
        j * 124.95,
        0.125,
        -71.02 + i * 1.28,
        3 + Math.sin(i * 12.6) * 0.72,
        0.15,
        0.72,
      ).rotation.y = Math.sin(i * 0.87) * 0.121;
  // A low, splayed oak stool beside the foot of the machine.
  const stool = group(g, -67, -72.97, 125, 0.42);
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4,
      x = Math.sin(a),
      z = Math.cos(a);
    rod(stool, m.oak, [x * 17, 1, z * 17], [x * 13, 41, z * 13], 2.04, 16);
    cylinder(stool, m.rubber, x * 17, 0.77, z * 17, 2.07, 1.45, 18);
    cylinder(stool, m.brass, x * 16.86, 2.22, z * 16.86, 2.071, 1.67, 18);
    // Cut the ends inside the leg instead of letting adjacent rails cross.
    rod(
      stool,
      m.wood,
      [x * 14.7 + z * 0.9, 16, z * 14.7 - x * 0.9],
      [z * 14.7 + x * 0.9, 16, -x * 14.7 + z * 0.9],
      1.08,
      12,
    );
  }
  lathe(stool, m.oak, 0, 40, 0, [
    [0, 0],
    [18, 0],
    [19, 0.54],
    [19.7, 1.75],
    [19.55, 2.83],
    [18, 3.22],
    [0, 3.22],
  ]);
  lathe(stool, m.jadeWood, 0, 43, 0, [
    [0, 0],
    [18, 0],
    [17.85, 0.49],
    [17, 1.5],
    [12, 2.35],
    [0, 2.53],
  ]);
  ring(stool, m.brass, 0, 42.3, 0, 19.73, 0.137, 64);
}

function dispatchShelf(g: Parent, m: Palette, p: Prints, o: Tools) {
  // Kraft parcels tied with cotton string. The ends of each cubby are
  // modelled because the room can be examined from the open side too.
  const h = group(g, 225.5, -73.5, 9, -half);
  for (const x of [-72, 72]) box(h, m.oak, x, 66.5, 0, 3, 133, 34, 0.21);
  box(h, m.walnut, 0, 66.5, -17.965, 141, 133, 1.93);
  for (const y of [2, 35, 68, 101]) box(h, m.wood, 0, y, 0, 141, 3, 34, 0.33);
  box(h, m.wood, 0, 134.5, 0, 147, 3, 37.9, 0.33);
  const seed = rand(794);
  const ticket = ink(512, 232, (c, w, h) => {
    c.fillStyle = cream;
    c.fillRect(0, 0, w, h);
    type(c, 'A I B   P O S T', 256, 50, 39, navy);
    type(c, 'FRAGILE    •    119', 256, 113, 51, '#b3442d');
    for (let x = 64; x < 449;) {
      const len = 1 + Math.floor(seed() * 7);
      c.fillStyle = navy;
      c.fillRect(x, 155, len, 49);
      x += len + 3;
    }
  });
  const paper = ['#bf8752', '#dba96f', '#b87f56', '#ce9c62'].map(c => {
    const a = m.plaster.clone();
    a.color.set(c);
    a.userData.span = 31;
    return a;
  });
  function parcel(x: number, y: number, w: number, hh: number, d: number) {
    const b = group(h, x, y, 1, seed() * 0.095 - 0.05);
    box(b, paper[Math.floor(seed() * 4)], 0, hh / 2, 0, w, hh, d, 0.22);
    for (const s of [-1, 1]) {
      box(b, m.linen, w * 0.198, hh * 0.5, s * (d * 0.5 + 0.05), 0.24, hh, 0.12, 0.05);
      box(b, m.linen, s * (w * 0.5 + 0.05), hh * 0.5, 1, 0.12, hh, 0.24, 0.05);
      box(b, m.linen, w * 0.198, s === 1 ? hh : 0.012, 0, 0.24, 0.12, d, 0.05);
      box(b, m.linen, 0, s === 1 ? hh + 0.047 : 0.023, 1, w, 0.12, 0.24, 0.05);
    }
    panel(b, ticket, -w * 0.141, hh * 0.5, d * 0.5 + 0.04, 13.4, 6.06);
  }
  for (let i = 0; i < 3; i++) {
    const y = 3.5 + i * 33;
    parcel(-49, y, 34, 15 + seed() * 12, 26);
    parcel(-8, y, 39, 11, 29);
    parcel(-7, y + 11.1, 33, 12, 24);
    if (i === 2) o.stack(h, 41, y, 0, 34, 25, 27, 3);
    else parcel(40, y, 48, 18 + seed() * 11, 27);
  }
  o.stack(h, 35, 102.5, 1, 31, 23, 28, 4);
  o.can(h, -51, 102.5, 5, 9, 21, 2);
  o.can(h, -25, 102.5, 5, 8, 25, 0);
  o.plant(h, -38, 136, 1, 1.64);
  box(h, m.jadeWood, 22, 148, 1, 45, 24, 24, 0.61);
  box(h, m.forest, 22, 159, 1, 46, 4, 25, 0.39);
  panel(h, p.logo, 22, 147, 13.012, 15.5, 15.5);
}

export function studio(scene: T.Scene, m: Palette, p: Prints, o: Tools) {
  const back = group(scene),
    west = group(scene),
    east = group(scene),
    front = group(scene),
    roof = group(scene),
    floor = group(scene);
  const wall = m.plaster.clone();
  wall.color.set('#ced1b4');
  const ceiling = m.plaster.clone();
  ceiling.userData.noShadow = true;
  box(back, wall, 38, 75, -92, 440, 298, 3);
  box(east, m.plaster, 256, 75, 91.5, 3, 298, 364);
  box(roof, ceiling, 38, 225.5, 91.5, 440, 3, 370);
  box(front, m.plaster, 38, 75, 275, 440, 298, 3);
  // Trim fits between the corner posts. Running it through the timber
  // would put two species of wood on the same outward-facing plane.
  const depth = 347.5,
    centre = 91.25;
  box(back, m.oak, 37, -8, -88, 418, 3, 4);
  box(back, m.oak, 37, 191, -87, 418, 8, 7);
  for (const y of [-68, 219]) {
    box(back, m.wood, 37, y, -88, 418, 10, 4);
    box(front, m.wood, 37, y, 271, 418, 10, 4);
    for (const [g, x] of [
      [west, -177],
      [east, 251],
    ] as const)
      box(g, m.wood, x, y, centre, 7, 10, depth);
  }
  for (const x of [-176, 250]) {
    box(back, m.oak, x, 75, -86.5, 8, 298, 8);
    box(front, m.oak, x, 75, 269, 8, 298, 8);
  }
  // Daylight and the outside street share an opening. Hide the view
  // through the glass with its frame when looking in from the west.
  const outside = garden();
  panel(west, outside, -181.8, 110, 91.5, 364, 214, 0, half);
  for (const y of [3, 184]) box(west, m.oak, -174, y, centre, 12, 6, depth);
  for (const y of [59, 124]) box(west, m.ivory, -179, y, centre, 3, 2.3, depth);
  for (let i = 1; i < 6; i++) {
    const z = -89 + i * 60.25;
    box(west, m.ivory, -178, 93.5, z, 4, 175, 3.1);
    box(west, m.ivory, -178, 199.5, z, 4, 25, 3.1);
  }
  box(west, m.oak, -178, -31.5, centre, 6, 63, depth);
  box(west, m.oak, -178, 213, centre, 6, 2, depth);
  curtain(west, m);

  // Finish the room after the main shot props so surface variation on
  // the desk is unchanged by additions to the perimeter.
  function complete() {
    floorboards(floor, m);
    dispatchShelf(east, m, p, o);
    const exhibition = group(front, 34, 65, 271.6, pi);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 39;
      // One printed sheet in a real rebate. Overlaying a second sheet
      // 0.22 mm in front produced moving white streaks at shallow angles.
      const print = ink(496, 784, (c, w, h) => {
        c.fillStyle = cream;
        c.fillRect(0, 0, w, h);
        c.drawImage(p.tags[i].map!.image as HTMLCanvasElement, 48, 56, 400, 672);
      });
      print.roughness = 0.84;
      box(exhibition, print, x, 0, 0, 31, 49, 2.22);
      for (const side of [-1, 1]) {
        box(exhibition, m.wood, x + side * 16.5, 0, 0, 2, 53, 3, 0.158);
        box(exhibition, m.wood, x, side * 25.5, 0, 31, 2, 3, 0.158);
      }
    }
    const door = group(front, 200, 29.5, 269, pi);
    box(door, m.walnut, 0, -1, 0, 83.8, 203.7, 5, 0.38);
    for (const x of [-45, 45]) box(door, m.oak, x, -1, 0.58, 6, 204, 6.2, 0.11);
    box(door, m.oak, 0, 104, 0.58, 96, 6, 6.2, 0.11);
    for (const i of [-1, 1]) box(door, m.wood, 0, i * 47, 2.62, 66, 77, 2.15, 0.64);
    box(door, m.brass, -38, -5, 3, 4, 19, 1, 0.42);
    rod(door, m.brass, [-38, -1, 3.37], [-38, -1, 9], 1.65);
    rod(door, m.brass, [-39, -1, 9], [-26, -1, 9], 1.53);
    for (const g of [back, front, west, east, floor, roof]) batch(g);
    // A distance-dependent penumbra for this plane is evaluated in radiance.ts.
    for (const part of west.children) part.castShadow = false;
  }
  // This is purely a visibility decision. It never changes the course,
  // the contact positions or the material assignment of a moving part.
  function reveal({ x, y, z }: T.Vector3) {
    const left = x > -165,
      right = x < 213,
      far = z > -79,
      near = z < 262,
      above = y > -72;
    const inside = left && right && far && near && above && y < 222;
    let changed = false;
    const show = (g: T.Group, visible: boolean) => {
      if (g.visible !== visible) {
        g.visible = visible;
        changed = true;
      }
    };
    show(west, left);
    show(east, right);
    show(back, far);
    show(front, near);
    show(roof, inside);
    show(floor, above);
    return { inside, changed };
  }
  return { back, complete, reveal, sky: outside.emissiveMap! };
}
