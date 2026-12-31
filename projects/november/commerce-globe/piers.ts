// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { mesh, point, random, rod, tex } from '../shared/studio';
import {
  bridges,
  ramps,
  grindLane,
  railDirection,
  type Ramp,
  bridgeWidth,
  junction,
  pointAt,
  type Route,
} from './connections';
import { pipe, weathered } from './finish';
import {
  air,
  at,
  dropGuard,
  guardHeight,
  gateRadius,
  gates,
  hoop,
  hoopHeight,
  kickerLength,
  funbox,
  funboxHeight,
  landing,
  lines,
  lip,
  paintDepth,
  mouthWidth,
  ridge,
  tide,
  type Line,
} from './lines';

const navy = '#192b61',
  cream = '#fff1d3',
  gold = '#ffbf27';
const paint = { air: '#fa4c31', tide: '#008c94', ridge: '#5251bf' };
const names = { air: 'SKY RING', tide: 'TIDE RUN', ridge: 'HIGH LINE' };

// Split launch lanes have a diagonal arrow pointing out over the water.
// The double-sided red wedges return to the same deck.
function rampPaint(c: CanvasRenderingContext2D, r: Ramp) {
  const w = r.width,
    length = r.run;
  c.save();
  c.translate(r.offset, -r.s);
  c.fillStyle = navy;
  c.fillRect(-w, -length, 2 * w, 2 * length);
  c.fillStyle = r.target ? '#00b8b3' : paint.air;
  c.fillRect(0.12 - w, 0.11 - length, 2 * w - 0.24, 2 * length - 0.22);
  for (const sign of [1, -1]) {
    c.save();
    c.scale(1, sign);
    for (let i = 0; i < 10; i++) {
      c.fillStyle = i % 2 ? navy : cream;
      c.fillRect(-w + (i * w) / 5, 0, w / 5, 0.28);
    }
    if (r.target) {
      if (sign < 0) {
        c.fillStyle = '#027e8d';
        for (let j = 0; j < 5; j++) c.fillRect(-w + 0.15, 0.55 + j * 0.78, 2 * w - 0.3, 0.32);
        c.restore();
        continue;
      }
      c.scale(Math.sign(r.offset), 1);
      c.strokeStyle = cream;
      c.lineWidth = 0.24;
      c.beginPath();
      c.moveTo(-0.52, 2.91);
      c.lineTo(-0.52, 1.98);
      c.lineTo(0.62, 0.88);
      c.lineTo(-0.38, 0.88);
      c.moveTo(0.62, 0.88);
      c.lineTo(0.62, 1.88);
      c.stroke();
      c.scale(Math.sign(r.offset), 1);
      c.translate(0, length - 0.47);
      c.scale(0.01, 0.01);
      c.fillStyle = navy;
      c.font = 'italic 900 57px Helvetica, sans-serif';
      c.textAlign = 'center';
      c.fillText('GAP', 0, 0, 175);
    } else {
      for (let i = 0; i < 3; i++) {
        c.strokeStyle = i === 2 ? gold : cream;
        c.lineWidth = 0.2;
        const y = 0.93 + (i * (length - 1.4)) / 2;
        c.beginPath();
        c.moveTo(-w * 0.67, y + 0.32);
        c.lineTo(0, y - 0.26);
        c.lineTo(w * 0.67, y + 0.32);
        c.stroke();
      }
    }
    c.restore();
  }
  if (!r.target) {
    c.scale(1, railDirection(r.id));
    const x = 0.1 - w;
    c.fillStyle = navy;
    c.fillRect(x, 0.28, grindLane - x, length - 0.38);
    c.translate((x + grindLane) / 2, length / 2 + 0.1);
    c.scale(1, railDirection(r.id));
    c.rotate(-Math.PI / 2);
    c.scale(0.01, 0.01);
    c.textAlign = 'center';
    c.fillStyle = cream;
    c.font = 'italic 900 46px Helvetica, sans-serif';
    c.fillText('GRIND', 0, 16, (length - 0.65) * 100);
  }
  c.restore();
}

// Paint in metres so stripes follow the banking and end at the actual take-off edge.
function livery(line: Route) {
  const length = line.length + 2 * line.apron,
    width = line.width,
    color = 'nodes' in line ? gold : paint[line.id];
  const map = tex(512, 4096, (c) => {
    c.translate(256, 4096);
    c.scale(256 / width, 4096 / length);
    c.translate(0, -line.apron);
    function band(x: number, w: number, fill: string) {
      c.fillStyle = fill;
      c.fillRect(x, line.apron, w, -length);
    }
    const base = 'nodes' in line ? '#ffe5a0' : line === tide ? '#a6e2d1' : line === ridge ? '#ced1ec' : '#ffd7ad';
    band(-width, 2 * width, base);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      band(width - 0.85, 0.85, color);
      band(width - 0.93, 0.08, cream);
      band(width - 1.06, 0.045, navy);
      band(width - 0.17, 0.17, navy);
      for (let i = -5; i < length; i++) {
        c.fillStyle = i % 2 ? cream : navy;
        c.fillRect(width - 0.56, -i, 0.39, -1);
      }
      c.restore();
    }
    if ('straight' in line && line !== tide) {
      // Draw the bowl's waterline below the steepest part of the transition.
      const start = line.straight;
      const span = line.length - 2 * start;
      for (const [i, fill] of [navy, cream, color, cream].entries()) {
        c.fillStyle = fill;
        c.fillRect(1.32 - width + i * 0.11, -start, 0.11, -span);
      }
    }
    const rand = random(317);
    for (let i = 0; i < 65; i++) {
      c.lineWidth = 0.018;
      c.strokeStyle = '#25326124';
      const x = (rand() - 0.5) * 6,
        y = -rand() * length;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + rand() - 0.5, y + 1.6, x + 2 * rand() - 1, y + 3);
      c.stroke();
    }
    for (let i = 0; i < line.length; i += 2) {
      c.fillStyle = '#31377040';
      c.fillRect(-width, -i, width * 2, 0.018);
      c.fillStyle = '#ffffff87';
      c.fillRect(-width, -i + 0.018, width * 2, 0.018);
    }
    function arrows(start: number, count: number, fill: string) {
      c.strokeStyle = fill;
      c.lineWidth = 0.24;
      for (let i = 0; i < count; i++) {
        const y = -start - i * 0.77;
        c.beginPath();
        c.moveTo(-1.35, y);
        c.lineTo(0, y - 0.53);
        c.lineTo(1.35, y);
        c.stroke();
      }
    }
    if ('nodes' in line) {
      // Paired chevrons face the summit from both shores.
      for (const side of [-1, 1]) {
        c.save();
        if (side < 0) {
          c.translate(0, -length);
          c.rotate(Math.PI);
        }
        for (let d = 3; d < length / 2 - 3; d += 10) {
          arrows(d, 3, navy);
          arrows(d + 0.1, 3, '#f68b24');
        }
        c.restore();
      }
      c.save();
      c.translate(0, -length / 2);
      c.rotate(Math.PI / 4);
      for (const [w, fill] of [
        [1.44, navy],
        [1.24, cream],
        [1.08, gold],
      ] as const) {
        c.fillStyle = fill;
        c.fillRect(-w, -w, w * 2, w * 2);
      }
      c.rotate(-Math.PI / 4);
      c.fillStyle = navy;
      c.beginPath();
      c.moveTo(0.24, -1.14);
      c.lineTo(-0.64, 0.15);
      c.lineTo(-0.07, 0.15);
      c.lineTo(-0.23, 1.14);
      c.lineTo(0.64, -0.15);
      c.lineTo(0.07, -0.15);
      c.fill();
      c.restore();
      for (const ramp of ramps) if (ramp.id === line.id) rampPaint(c, ramp);
      return;
    }
    // Open the checkered strip at each fork. The gold arrows point
    // seaward from either direction of travel.
    for (const d of [junction[line.id], line.length - junction[line.id]]) {
      c.save();
      c.translate(-width, -d);
      c.fillStyle = base;
      c.fillRect(0, -bridgeWidth, 1.12, 2 * bridgeWidth);
      c.fillStyle = gold;
      c.fillRect(0, -bridgeWidth, 0.4, 2 * bridgeWidth);
      c.rotate(-Math.PI / 2);
      arrows(-2.13, 2, navy);
      arrows(-2.03, 2, gold);
      c.restore();
    }
    function pad(s: number) {
      c.fillStyle = navy;
      c.fillRect(-2.25, -s, 4.5, kickerLength);
      c.fillStyle = color;
      c.fillRect(-2.05, -s, 4.1, 3.1);
      arrows(s - 1.98, 2, gold);
      c.save();
      c.translate(0, 2.95 - s);
      c.scale(0.01, 0.01);
      c.fillStyle = cream;
      c.font = 'italic 900 63px Helvetica, sans-serif';
      c.fillText('AUTO JUMP', 0, 0, 380);
      c.restore();
      c.fillStyle = cream;
      c.fillRect(-width, -s, 2 * width, 0.17);
    }
    for (const reverse of [false, true]) {
      c.save();
      if (reverse) {
        c.translate(0, -line.length);
        c.rotate(Math.PI);
      }
      const start = 0.2 - line.apron;
      c.fillStyle = navy;
      c.fillRect(-width + 0.9, -start, 2 * width - 1.8, -1.65);
      c.textAlign = 'center';
      c.fillStyle = cream;
      c.save();
      c.translate(0, -start - 0.5);
      c.scale(0.01, 0.01);
      c.font = 'italic 900 94px Helvetica, sans-serif';
      c.fillText(names[line.id], 0, 0, 420);
      c.restore();
      if (line === air) pad(reverse ? line.length - landing : lip);
      else arrows(2.25, 3, color);
      c.restore();
    }
    for (const ramp of ramps) {
      if (ramp.target?.line !== line) continue;
      c.save();
      c.translate(0, -ramp.target.s);
      for (const radius of [1.9, 1.48]) {
        c.strokeStyle = radius > 1.6 ? navy : '#00c4bc';
        c.lineWidth = 0.25;
        c.setLineDash([0.65, 0.27]);
        c.beginPath();
        c.arc(0, 0, radius, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }
    if (line === tide)
      for (const { s, offset } of gates) {
        for (const [radius, fill] of [
          [1.7, navy],
          [1.58, cream],
          [1.42, color],
          [1.15, gold],
        ] as const) {
          c.fillStyle = fill;
          c.beginPath();
          c.arc(offset, -s, radius, 0, Math.PI * 2);
          c.fill();
        }
      }
    if (line === ridge)
      for (let i = -5; i <= 5; i++) {
        c.fillStyle = i % 2 ? color : cream;
        c.fillRect(-width + 1, -line.length / 2 + i * 0.48, width * 2 - 2, 0.47);
      }
  });
  map.anisotropy = 8;
  return weathered({ map }, { bald: 0.26 });
}

type Spot = ReturnType<typeof at>;
const pos = (p: Spot, dy: number) => point(p.x, p.y + dy, p.z);
function ribbon(
  scene: T.Scene,
  line: Route,
  from: number,
  to: number,
  surface: T.Material,
  steel: T.Material,
  trim: T.Material,
) {
  const steps = Math.ceil((to - from) * ('nodes' in line ? 8 : 5));
  const widthAt = (s: number) => 'nodes' in line ? line.width : mouthWidth(line, Math.min(s, line.length - s));
  const slab = new T.PlaneGeometry(1, 1, 'nodes' in line ? 20 : 64, steps);
  const vertices = slab.attributes.position!,
    uv = slab.attributes.uv!;
  for (let i = 0; i < vertices.count; i++) {
    const s = from + uv.getY(i) * (to - from);
    const p = pointAt(line, s, (uv.getX(i) * 2 - 1) * widthAt(s));
    vertices.setXYZ(i, p.x, p.y + paintDepth(line), p.z);
    uv.setY(i, (s + line.apron) / (line.length + 2 * line.apron));
  }
  slab.computeVertexNormals();
  mesh(scene, slab, surface);
  // Give the deck a fascia on all four sides, including both faces of the gap.
  function fascia(count: number, edge: (t: number) => Spot) {
    const g = new T.PlaneGeometry(1, 1, count, 1),
      v = g.attributes.position!;
    for (let i = 0; i <= count; i++) {
      const p = edge(i / count);
      v.setXYZ(i, p.x, p.y + paintDepth(line), p.z);
      v.setXYZ(i + count + 1, p.x, p.y - 0.46, p.z);
    }
    g.computeVertexNormals();
    mesh(scene, g, trim);
  }
  for (const side of [-1, 1]) {
    fascia(steps, (t) => pointAt(line, from + t * (to - from), side * widthAt(from + t * (to - from))));
    fascia(20, (t) => pointAt(line, side < 0 ? from : to, (2 * t - 1) * widthAt(side < 0 ? from : to)));
    const spans = Math.ceil((to - from) / 3.3);
    let last: Spot | undefined;
    for (let i = 0; i <= spans; i++) {
      const p = pointAt(line, from + ((to - from) * i) / spans, side * (line.width - 0.68));
      rod(scene, steel, point(p.x, -1, p.z), pos(p, -0.51), 0.23, 0.19, 12);
      if (last) {
        rod(scene, steel, pos(last, -0.63), pos(p, -0.63), 0.115);
        if (p.y > 1) rod(scene, steel, point(last.x, -0.6, last.z), pos(p, -0.62), 0.085);
      }
      last = p;
    }
  }
}

function sail(line: Line) {
  const map = tex(128, 512, (c) => {
    c.fillStyle = paint[line.id];
    c.fillRect(0, 0, 128, 512);
    c.fillStyle = navy;
    c.fillRect(0, 0, 128, 126);
    c.fillStyle = cream;
    c.textAlign = 'center';
    c.font = 'italic 900 78px Helvetica, sans-serif';
    c.fillText('0' + (1 + lines.indexOf(line)), 62, 100);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) if ((i + j) % 2) c.fillRect(i * 32, 448 + j * 32, 32, 32);
    c.translate(47, 287);
    c.rotate(Math.PI / 2);
    c.font = 'italic 900 50px Helvetica, sans-serif';
    c.fillText(names[line.id], 0, 0, 280);
  });
  return new T.MeshStandardMaterial({ map, roughness: 0.85 });
}

/** Two opposing kickers with a flat tabletop between their lips. */
function tableJump(scene: T.Scene, coping: T.Material) {
  const { x, z, half, width, table } = funbox;
  const slab = new T.PlaneGeometry(2 * half, 2 * width, 120, 48).rotateX(-Math.PI / 2);
  const v = slab.attributes.position!;
  for (let i = 0; i < v.count; i++) v.setY(i, funboxHeight(x + v.getX(i), z + v.getZ(i)) + 0.04);
  slab.computeVertexNormals();
  const map = tex(1536, 608, (c) => {
    c.fillStyle = '#f3b04b';
    c.fillRect(0, 0, 1536, 608);
    c.fillStyle = '#f7ddae';
    c.fillRect(0, 124, 1536, 360);
    c.translate(768, 304);
    c.fillStyle = navy;
    c.fillRect(-192, -304, 384, 608);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, side);
      for (let j = 0; j < 24; j++) {
        c.fillStyle = j % 2 ? cream : paint.air;
        c.fillRect(-768 + j * 64, 154, 64, 43);
      }
      for (const [i, fill] of [cream, navy, cream].entries()) {
        c.fillStyle = fill;
        c.fillRect(-768, 196 + i * 10, 1536, 10);
      }
      c.lineWidth = 23;
      for (let i = 0; i < 3; i++) {
        c.strokeStyle = i === 2 ? paint.air : navy;
        const start = 326 + i * 125;
        c.beginPath();
        c.moveTo(start + 57, -98);
        c.lineTo(start, 0);
        c.lineTo(start + 57, 98);
        c.stroke();
      }
      c.restore();
    }
    for (const [r, fill] of [
      [129, cream],
      [112, paint.air],
      [84, gold],
    ] as const) {
      c.fillStyle = fill;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = navy;
    c.beginPath();
    c.moveTo(8, -73);
    c.lineTo(-51, 7);
    c.lineTo(-6, 7);
    c.lineTo(-19, 73);
    c.lineTo(55, -14);
    c.lineTo(0, -14);
    c.fill();
  });
  map.anisotropy = 8;
  mesh(scene, slab, weathered({ map }, { bald: 0.32 }), x, 0, z);
  for (const side of [-1, 1]) {
    const edge = x + table * side,
      top = funboxHeight(edge, z) + 0.035;
    rod(scene, coping, point(edge, top, z - 1.1), point(edge, top, z + 1.1), 0.045, 0.045, 16);
  }
}

export function buildPiers(scene: T.Scene) {
  const coping = pipe('z');
  tableJump(scene, coping);
  const steel = new T.MeshStandardMaterial({ color: navy, metalness: 0.24 });
  const yellow = new T.MeshStandardMaterial({ color: gold });
  const white = new T.MeshStandardMaterial({ color: cream });
  const red = new T.MeshStandardMaterial({ color: paint.air });
  const goldTrim = new T.MeshStandardMaterial({ color: gold, side: T.DoubleSide });
  // A continuous round handrail with a low wheel stop and striped uprights.
  const guard = new T.CurvePath<T.Vector3>();
  for (let i = 1; i < dropGuard.length; i++) {
    const a = dropGuard[i - 1]!, b = dropGuard[i]!;
    guard.add(new T.LineCurve3(point(a.x, 0, a.z), point(b.x, 0, b.z)));
  }
  mesh(scene, new T.TubeGeometry(guard, 96, .12, 12), steel, 0, .14, 0);
  mesh(scene, new T.TubeGeometry(guard, 96, .045, 10), white, 0, .65, 0);
  mesh(scene, new T.TubeGeometry(guard, 96, .085, 16), coping, 0, guardHeight, 0);
  const posts = Math.ceil(guard.getLength() / 1.4);
  for (let i = 0; i <= posts; i++) {
    const { x, z } = guard.getPoint(i / posts);
    rod(scene, steel, point(x, 0, z), point(x, guardHeight, z), .088, .072);
    rod(scene, red, point(x, .89, z), point(x, 1.06, z), .085, .085);
    if (i === 0 || i === posts) mesh(scene, new T.SphereGeometry(.09, 12, 8), coping, x, guardHeight, z);
  }
  for (const line of bridges) ribbon(scene, line, 0, line.length, livery(line), steel, goldTrim);
  for (const line of lines) {
    const trim = new T.MeshStandardMaterial({ color: paint[line.id], side: T.DoubleSide });
    const surface = livery(line),
      flag = sail(line);
    if (line === air) {
      ribbon(scene, line, -line.apron, lip, surface, steel, trim);
      ribbon(scene, line, landing, line.length + line.apron, surface, steel, trim);
    } else ribbon(scene, line, -line.apron, line.length + line.apron, surface, steel, trim);
    // Roll both lips down flush at the tangents, leaving every junction open.
    for (const side of [-1, 1]) {
      const start = line.straight;
      const edge = Array.from({ length: 121 }, (_, i) => {
        const s = start + ((line.length - 2 * start) * i) / 120;
        return pos(at(line, s, side * line.width), 0.06);
      });
      mesh(scene, new T.TubeGeometry(new T.CatmullRomCurve3(edge), 160, 0.145, 12, false), coping);
    }
    for (const s of [0, line.length, line.length / 2 - 4, line.length / 2, line.length / 2 + 4]) {
      for (const side of [-1, 1]) {
        if (side > 0 && s !== 0 && s !== line.length) continue;
        const p = at(line, s, side * mouthWidth(line, Math.min(s, line.length - s)));
        rod(scene, steel, pos(p, -0.4), pos(p, 4.5), 0.052, 0.026);
        const g = new T.PlaneGeometry(1, 1, 6, 16);
        const v = g.attributes.position!,
          uv = g.attributes.uv!;
        for (let i = 0; i < v.count; i++) {
          const u = uv.getX(i),
            t = uv.getY(i);
          v.setXYZ(
            i,
            0.93 * u * (1 - 0.42 * t ** 9),
            1.05 + 3.45 * t - 0.33 * u * u * t,
            u * 0.13 * Math.sin(t * 8 + u * 4),
          );
        }
        g.computeVertexNormals();
        const next = at(line, s + 0.01, side * line.width);
        const yaw = Math.atan2(next.x - p.x, next.z - p.z);
        // Print both faces so the type reads correctly from either direction.
        const back = g.clone();
        const indices = back.index!,
          backUV = back.attributes.uv!;
        for (let i = 0; i < indices.count; i += 3) {
          const first = indices.getX(i);
          indices.setX(i, indices.getX(i + 1));
          indices.setX(i + 1, first);
        }
        for (let i = 0; i < backUV.count; i++) backUV.setX(i, 1 - backUV.getX(i));
        back.computeVertexNormals();
        for (const face of [g, back])
          mesh(scene, face, flag, p.x, p.y, p.z).rotation.y = yaw + (side < 0 ? Math.PI : 0);
      }
    }
  }
  // The hoop is supported on pontoons, with alternating panels around its circumference.
  const centre = at(air, hoop, 0);
  const yaw = Math.atan2(air.fx, air.fz);
  function arc(radius: number, tube: number, angle: number, span: number, mat: T.Material) {
    const g = new T.TorusGeometry(radius, tube, 12, Math.ceil(span * 20), span).rotateZ(angle).rotateY(yaw);
    mesh(scene, g, mat, centre.x, hoopHeight, centre.z);
  }
  arc(2.43, 0.19, 0, 2 * Math.PI, red);
  arc(2.18, 0.057, 0, 2 * Math.PI, yellow);
  arc(2.68, 0.065, 0, 2 * Math.PI, steel);
  for (let i = 0; i < 16; i++) arc(2.43, 0.197, (i * Math.PI) / 8, 0.13, i % 2 ? white : steel);
  for (const side of [-1, 1]) {
    const p = { ...at(air, hoop, side * 2.39), y: 0 };
    rod(scene, steel, pos(p, -1), pos(p, hoopHeight - 0.23), 0.115);
    rod(scene, red, pos(p, -0.8), pos(p, 0.15), 0.7, 0.47, 20);
    rod(scene, white, pos(p, -0.24), pos(p, -0.04), 0.58, 0.53, 20);
  }
  for (const { s, offset } of gates)
    for (const side of [-1, 1]) {
      const p = at(tide, s, offset + side * (gateRadius + 0.12));
      rod(scene, steel, pos(p, 0), pos(p, 0.17), 0.24, 0.19, 16);
      rod(scene, red, pos(p, 0.17), pos(p, 2.02), 0.125, 0.09, 16);
      for (const y of [0.42, 1.43, 1.72]) rod(scene, white, pos(p, y), pos(p, y + 0.14), 0.13, 0.13, 16);
      mesh(scene, new T.SphereGeometry(0.145, 12, 8), yellow, p.x, p.y + 2.05, p.z);
    }
}
