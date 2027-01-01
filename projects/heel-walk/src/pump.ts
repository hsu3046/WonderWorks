// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The shoes themselves, pointed ones on a high heel, all over one last and cut the way a shoemaker would: an outline on the floor, a line round
// the opening, and leather drawn from one to the other. Sole, lining, edge and heel are separate parts.
// Metres, y up from the floor, +z is the toe. Everything is in the measurements of the last and is scaled at the end.
import {BufferAttribute, BufferGeometry, Vector3} from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {last, SIZE} from './shoe.ts';
import {clamp, keyed, mix, smooth} from './signal.ts';

/** The leather goes a little further back than the heel tip that touches the floor. */
const BACK = -.062, TOE = last.toe, SEAT = .094;
/** Thickness of the sole, and how far it stands out under the leather. */
const SOLE = .0032, WELT = .0008;
/** The leather lies at least this far outside the skin. */
const CLEAR = .0013;

/** Underside of the sole: flat under the heel, steep through the arch, and level from the ball to the toe. */
export const under = (z: number): number => {
  if (z > last.ball) return last.spring * smooth((z - last.ball) / (TOE - last.ball));
  const k = clamp((last.ball - .012 - z) / (last.ball - .012 - last.heelBack), 0, 1.1);
  return SEAT * k * k * (2.5 - 1.5 * k);
};
const rounded = (k: number): number => { const x = 1 - clamp(k, 0, 1); return Math.sqrt(1 - x * x); };
const pointed = (k: number): number => { const x = clamp(k, 0, 1); return .62 * x ** .72 + .38 * Math.sqrt(x); };

const half = keyed([[-.062, .0232], [-.035, .0238], [-.005, .0205], [.025, .0186], [.05, .0238], [.078, .0322], [.096, .0333], [.115, .0308], [.165, .026]]);
const aside = keyed([[-.05, 0], [.02, -.0028], [.08, .0022], [.165, .0006]]);
/** Half width of the shoe at the floor and the bend of its middle line. `right` is −1 for the left foot. */
export const across = (z: number, right: number): [number, number] =>
  [half(z) * rounded((z - BACK) / .025) * pointed((TOE - z) / .058), right * aside(z)];

/** The line round the opening, from `cup` behind the heel to `throat` over the toes: how wide it stands open and how high it runs. `sink` draws the leather down to the foot where a cover is long. */
interface Line {cup: number; throat: number; open: (z: number) => number; top: (z: number) => number; sink: number}
const CUP = -.0578, open = keyed([[-.058, .0206], [-.035, .0222], [0, .0202], [.03, .0184], [.055, .0212], [.075, .0236], [.092, .0236]]);
export const lines = {
  /** A cup behind the heel, low at the arch, and a short cover over the toes. */
  pump: {cup: CUP, throat: .0915, open, sink: 0, top: keyed([[-.0578, .1425], [-.047, .137], [-.022, .1035], [.01, .0705], [.04, .0445], [.062, .0355], [.08, .0365], [.0915, .0392]])},
  /** Cut away at the arch on both sides, down to a little above the sole. */
  dorsay: {cup: CUP, throat: .0915, open: keyed([[-.058, .0206], [-.035, .0222], [0, .0202], [.03, .0184], [.05, .0225], [.066, .0255], [.08, .0265], [.0915, .0265]]), sink: 0, top: keyed([[-.0578, .1425], [-.047, .135], [-.032, .108], [-.014, .0795], [.008, .0605], [.036, .0325], [.052, .0235], [.062, .0212], [.069, .0232], [.075, .0285], [.082, .0328], [.0915, .0385]])},
  /** Without a cup: only the seat of the heel is left, and a strap goes round behind it. */
  sling: {cup: CUP, throat: .0915, open, sink: 0, top: keyed([[-.0578, .1055], [-.047, .1035], [-.022, .0875], [.006, .0705], [.04, .0445], [.062, .0355], [.08, .0365], [.0915, .0392]])},
  /** The cover goes up over the instep. */
  vamp: {cup: CUP, throat: .0725, open: keyed([[-.058, .0206], [-.035, .0222], [0, .0208], [.03, .0206], [.05, .0222], [.0725, .021]]), sink: .012, top: keyed([[-.0578, .1425], [-.047, .137], [-.022, .1045], [.01, .0745], [.032, .0615], [.052, .059], [.0725, .0575]])},
  /** The lower half of an ankle boot. Its edge is tucked into the shaft, which moves with the ankle, so `feet.ts` lays that. */
  boot: {cup: -.0505, throat: .0625, open: keyed([[-.0505, .0186], [-.03, .0202], [0, .0226], [.025, .0172], [.045, .0095], [.0625, .005]]), sink: .012, top: keyed([[-.0505, .119], [-.03, .12], [0, .119], [.025, .109], [.045, .091], [.0625, .0665]])},
} as const satisfies Record<string, Line>;
export type ShoeCut = keyof typeof lines;
export type Heel = 'slim' | 'block';

const AROUND = 112, UP = 16;
/** Points along the outline, close together where it turns sharply. */
const angleAt = (i: number): number => i / AROUND * Math.PI * 2;
const spread = (angle: number, from: number, to: number): number => mix(from, to, (1 - Math.cos(angle)) / 2);
/** A point on the outline of the sole. `grow` moves it outwards. */
function edge(angle: number, right: number, grow = 0): Vector3 {
  const z = spread(angle, BACK, TOE), [w, x] = across(z, right), p = new Vector3((angle < Math.PI ? w : -w) + x, 0, z);
  if (grow) { // Along the normal in the plane of the floor, measured on both sides of the point.
    const h = .02, a = edge(angle - h < 0 ? angle - h + 2 * Math.PI : angle - h, right), b = edge((angle + h) % (2 * Math.PI), right);
    p.add(new Vector3(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(grow));
  }
  return p;
}
const outwards = (angle: number, right: number): Vector3 => edge(angle, right, 1).sub(edge(angle, right));

export interface Part {geometry: BufferGeometry; of: 'leather' | 'heel' | 'lining' | 'sole' | 'metal' | 'rubber' | 'thread'; bends: boolean}
/** A sheet of points, `wide` in one direction and joined at its ends if it goes all the way round. */
function sheet(rows: Vector3[][], round: boolean, flip = false): BufferGeometry {
  const wide = rows[0]!.length, index: number[] = [], points = new Float32Array(rows.length * wide * 3);
  rows.forEach((row, r) => row.forEach((p, i) => { p.toArray(points, (r * wide + i) * 3); }));
  for (let r = 1; r < rows.length; r++) for (let i = 0; i < (round ? wide : wide - 1); i++) {
    const n = (i + 1) % wide, a = (r - 1) * wide + i, b = (r - 1) * wide + n, c = r * wide + i, d = r * wide + n;
    if (flip) index.push(a, b, c, b, d, c); else index.push(a, c, b, b, c, d);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(points, 3)); g.setIndex(index);
  return g;
}
const from = (count: number, make: (i: number) => Vector3): Vector3[] => Array.from({length: count}, (_, i) => make(i));

/** Top of the foot above the floor, from behind the heel over the ankle to the toes. */
const instep = keyed([[-.06, .1], [-.053, .115], [-.044, .134], [-.024, .152], [.012, .152], [.034, .118], [.06, .073], [.082, .0425], [.1, .031], [.12, .025], [.14, .014]]);
/** Where the toes end, well before the point of the shoe. */
const TOES = .138;
/** The foot in the shoe, cut across at `z`: half its width, the height it stands at and the height of it, and how much narrower it is at the top: narrow over the arch, rounder round the heel. */
const slice = (z: number, right: number): {wide: number; floor: number; top: number; slim: number} => {
  const floor = under(z) + SOLE + .0016;
  return {wide: Math.max(.0004, Math.min(across(z, right)[0] - .0022, .0305) * rounded((TOES - z) / .02) * rounded((z - CUP) / .016)), floor, top: instep(z) - floor, slim: mix(.12, .3, smooth((z + .04) / .06))};
};
/** How far out the skin goes at this height. */
function girth(z: number, y: number, right: number): number {
  const {wide, floor, top, slim} = slice(z, right), s = clamp((y - floor) / top, 0, 1) ** (1 / .95);
  return wide * (1 - s * s) ** .4 * (1 - slim * s);
}

/** The leather between sole and opening. `v` is 0 at the sole and 1 at the edge. */
function leather({cup, throat, open, top: topline, sink}: Line, angle: number, v: number, right: number): Vector3 {
  const low = edge(angle, right), n = outwards(angle, right), front = smooth((spread(angle, 0, 1) - .55) / .45);
  low.y = under(low.z) + SOLE;
  const z = spread(angle, cup, throat), w = open(z) * rounded((z - cup) / .022) * rounded((throat - z) / .034);
  const top = new Vector3((angle < Math.PI ? w : -w) + right * aside(z), topline(z), z);
  const wall = low.clone().addScaledVector(n, .0017); wall.y += mix(.018, .0098, smooth((low.z - BACK) / .1));
  const lead = top.clone().lerp(wall, .42).addScaledVector(n, .0022 * (1 - front)); lead.y += (.0026 - sink) * front;
  const a = (1 - v) ** 3, b = 3 * (1 - v) ** 2 * v, c = 3 * (1 - v) * v * v, d = v ** 3;
  const p = new Vector3().addScaledVector(low, a).addScaledVector(wall, b).addScaledVector(lead, c).addScaledVector(top, d);
  // It lies over the foot and never in it. Where it is cut low it would go in over the side of the ball, and the skin would look like a hole in the shoe.
  const middle = right * aside(p.z), side = Math.abs(p.x - middle), skin = girth(p.z, p.y, right) + CLEAR, soft = .0006, far = skin - side;
  if (far > -soft && side > .004) p.x += Math.sign(p.x - middle) * (far > soft ? far : (far + soft) ** 2 / (4 * soft)) * smooth(v * 6);
  return p;
}

/** The heel. A block keeps more of its width down to the floor, and both roll over the same back edge. Every point of its top follows the seat, so that heel and shoe run into each other. */
function heelRing(k: number, right: number, grow = 1, heel: Heel = 'slim'): Vector3[] {
  const breast = -.0175, arc = Math.acos(1 - 2 * (breast - BACK) / (TOE - BACK)), round = 26, flat = 10;
  const seat = [...from(round + 1, i => edge(((-arc + 2 * arc * i / round) + 2 * Math.PI) % (2 * Math.PI), right)), ...from(flat - 1, i => {
    const a = edge(arc, right), b = edge(2 * Math.PI - arc, right), p = a.lerp(b, (i + 1) / flat); p.z -= .006 * Math.sin(Math.PI * (i + 1) / flat); return p; // Hollow towards the arch.
  })];
  const block = heel === 'block', slim = block ? .25 * k + .75 * k ** 2.2 : .09 * k + .91 * k ** 5, wide = mix(block ? .6 : .0047 / .0236, .985, slim), behind = mix(last.heelBack, BACK + .0006, k ** 2.6) + .0034 * Math.sin(Math.PI * k) * (1 - .55 * k), ahead = mix(last.heelFront + (block ? .0135 : 0), breast, .05 * k + .95 * k ** 6) + .0012 * Math.sin(Math.PI * k);
  const middle = (behind + ahead) / 2;
  return seat.map(p => {
    const e = clamp((p.z - BACK) / (breast - BACK), 0, 1), z = mix(behind, ahead, e);
    return new Vector3(p.x * wide * grow, (under(p.z) + .0006) * k, middle + (z - middle) * grow);
  });
}
/** Close a ring with a flat face that has its own sharp edge. */
const lid = (ring: Vector3[], flip: boolean): BufferGeometry => {
  const c = ring.reduce((a, p) => a.add(p), new Vector3()).divideScalar(ring.length);
  return sheet([ring, ring.map(() => c)], true, flip);
};

/** Short raised stitches along a line, each a small spindle. */
function stitches(line: Vector3[], right: number): BufferGeometry {
  const long = .0021, every = .0031, points: number[] = [], index: number[] = [], total = line.slice(1).reduce((sum, p, i) => sum + p.distanceTo(line[i]!), 0), count = Math.floor(total / every);
  const walk = (at: number): Vector3 => { let left = at; for (let i = 1; i < line.length; i++) { const d = line[i]!.distanceTo(line[i - 1]!); if (left <= d) return line[i - 1]!.clone().lerp(line[i]!, left / d); left -= d; } return line.at(-1)!.clone(); };
  for (let i = 0; i < count; i++) {
    const a = walk((i + .5) * total / count - long / 2), b = walk((i + .5) * total / count + long / 2), way = b.clone().sub(a).normalize(), c = a.clone().add(b).multiplyScalar(.5);
    const out = new Vector3(c.x - right * aside(c.z), .004, c.z > .07 ? .012 : c.z < -.045 ? -.03 : 0).cross(way).cross(way).negate().normalize(), side = way.clone().cross(out), first = points.length / 3;
    for (const p of [a, c.clone().addScaledVector(side, .00032), c.clone().addScaledVector(out, .0004), c.clone().addScaledVector(side, -.00032), b]) points.push(p.x, p.y, p.z);
    index.push(first, first + 1, first + 2, first, first + 2, first + 3, first + 4, first + 2, first + 1, first + 4, first + 3, first + 2);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(points), 3)); g.setIndex(index); return g;
}

/** All parts of one shoe. `right` is −1 for the left foot. The ankle joint is the origin. */
export function makePump(right: number, cut: ShoeCut = 'pump', heel: Heel = 'slim'): Part[] {
  const line = lines[cut];
  const parts: Part[] = [], put = (geometry: BufferGeometry, of: Part['of'], bends = true): void => { parts.push({geometry, of, bends}); };
  const outside = Array.from({length: UP + 1}, (_, r) => from(AROUND, i => leather(line, angleAt(i), r / UP, right)));
  put(sheet(outside, true), 'leather');

  // The lining lies against the inside of the leather.
  const probe = sheet(outside, true); probe.computeVertexNormals(); const facing = probe.getAttribute('normal');
  put(sheet(outside.slice(5).map((row, r) => row.map((p, i) => p.clone().addScaledVector(new Vector3().fromBufferAttribute(facing, (r + 5) * AROUND + i), -.0016))), true, true), 'lining');
  // A narrow rolled edge runs round the opening.
  const rim = outside.at(-1)!, thick = .00135;
  put(sheet(Array.from({length: 9}, (_, r) => rim.map((p, i) => {
    const a = r / 8 * Math.PI * 2, n = new Vector3().fromBufferAttribute(facing, UP * AROUND + i), up = p.clone().sub(outside[UP - 1]![i]!).normalize();
    return p.clone().addScaledVector(n, thick * Math.cos(a) - .0007).addScaledVector(up, thick * Math.sin(a));
  })), true), 'leather');

  // Stitches a few millimetres below that edge, and down the seam at the back.
  put(stitches(from(AROUND * 3 + 1, i => leather(line, i / AROUND / 3 * Math.PI * 2 % (2 * Math.PI), .9, right)), right), 'thread');
  for (const angle of [.085, 2 * Math.PI - .085]) put(stitches(from(24, i => leather(line, angle, .04 + .84 * i / 23, right)), right), 'thread');

  // Inner sole, sole edge and sole.
  const flat = (y: number, grow: number, sides: number, flip: boolean): BufferGeometry => sheet(Array.from({length: sides + 1}, (_, s) => from(AROUND / 2 + 1, i => {
    const a = edge(angleAt(i), right, grow), b = edge((2 * Math.PI - angleAt(i)) % (2 * Math.PI), right, grow), p = a.lerp(b, s / sides); p.y = under(p.z) + y; return p;
  })), false, flip);
  put(flat(SOLE + .0012, -.0012, 6, false), 'lining');
  put(sheet([[.0, .1], [.0005, .8], [SOLE - .0004, 1], [SOLE, .5], [SOLE, -2]].map(([y, grow]) => from(AROUND, i => { const p = edge(angleAt(i), right, WELT * grow!); p.y = under(p.z) + y!; return p; })), true), 'sole');
  put(flat(0, WELT * .1, 6, true), 'sole');

  // The heel, a metal ring near its end, and the tip that wears down.
  const ring = .078, tip = .046, steps = (a: number, b: number, n: number): number[] => Array.from({length: n + 1}, (_, i) => mix(a, b, i / n));
  const at = (k: number, grow = 1): Vector3[] => heelRing(k, right, grow, heel);
  put(sheet(steps(ring, 1, 30).map(k => at(k)), true), 'heel', false);
  put(sheet(heel === 'block' ? [at(tip, .995), at(tip, 1.02), at(ring, 1.02), at(ring, .995)] : [at(tip, .98), at(tip, 1.1), at(tip + .004, 1.17), at(ring - .004, 1.17), at(ring, 1.1), at(ring, .98)], true), 'metal', false);
  put(sheet([0, .003, tip].map((k, i) => at(k, i ? 1 : .94)), true), 'rubber', false); put(lid(at(0, .94), true), 'rubber', false);

  for (const part of parts) {
    part.geometry.translate(0, -last.ankle, 0); part.geometry.scale(SIZE, SIZE, SIZE);
    // Points that lie on each other at the tip of the toe would leave a seam in the light.
    part.geometry = mergeVertices(part.geometry, 1e-6);
    part.geometry.computeVertexNormals();
  }
  return parts;
}

/** The foot in the shoe. */
export function makeFoot(right: number): BufferGeometry {
  const rows = 56, around = 40;
  const g = sheet(Array.from({length: rows + 1}, (_, r) => {
    const z = mix(CUP + .0008, TOES, (1 - Math.cos(r / rows * Math.PI)) / 2), {wide, floor, top, slim} = slice(z, right), shift = right * aside(z);
    return from(around, a => {
      const angle = a / around * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle);
      return new Vector3(wide * Math.abs(c) ** (s > 0 ? .8 : .5) * Math.sign(c) * (1 - slim * Math.max(0, s)) + shift, floor + (s > 0 ? s ** .95 * top : s * .0008), z);
    });
  }), true, true);
  g.translate(0, -last.ankle, 0); g.scale(SIZE, SIZE, SIZE); g.computeVertexNormals();
  return g;
}
