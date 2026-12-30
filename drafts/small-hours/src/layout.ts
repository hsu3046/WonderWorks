// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The kitchen counter as numbers. The rules, the picture and the shadows all read this file,
// so a wheel never floats above what it stands on. One unit is one centimetre.
// x runs along the counter, z points from the wall towards the room, y is up.

export const HALF_X = 150, HALF_Z = 46;
/** A wheel climbs anything lower than this. Taller things are walls. */
export const STEP = .52;

export type Matter = 'wood' | 'flour' | 'coffee' | 'cloth' | 'board' | 'metal' | 'dough' | 'glass' | 'biscuit' | 'clay' | 'paper';
export interface Solid {
  kind: 'disc' | 'box' | 'ramp';
  x: number; z: number;
  top: number;
  matter: Matter;
  /** Radius of a disc. */
  r?: number;
  /** Half sizes of a box, along its own axes, and how far it is turned. */
  hw?: number; hd?: number; yaw?: number; round?: number;
  /** A spoon or a rim is rounded, so a wheel rolls over it instead of up a step. */
  dome?: boolean;
  /** Too tall for the car but nothing to shade the counter with, such as the side of an arch. */
  bare?: boolean;
}

const TAU = Math.PI * 2;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The same dice for everyone: a counter that looks alike on every visit can be tested. */
export function dice(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(x: number, y: number) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}
export function fbm(x: number, y: number, octaves = 4) {
  let sum = 0, gain = .5, total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += gain * noise(x, y);
    total += gain;
    x = x * 2.03 + 17.1; y = y * 1.97 - 9.4;
    gain *= .5;
  }
  return sum / total;
}

// Flour -------------------------------------------------------------------

/** The heap in front of the fallen sack. */
export const heap = {x: -61, z: -17, r: 13, h: 3.1};
/** Rolled dough, cleared of loose flour. */
export const dough = {x: -78, z: 23, r: 12.5, top: .42};
export const doughEdge = (angle: number) => dough.r * (1 + .05 * Math.sin(2 * angle + .6) + .035 * Math.sin(3 * angle + 2) + .016 * Math.sin(7 * angle));

/** Depth of untouched flour. */
export function flour(x: number, z: number) {
  if (x < -106 || x > -8) return 0;
  const edge = 7 * (fbm(x * .11 + 3, z * .11, 3) - .5) + 3 * (noise(x * .5, z * .5) - .5);
  const dx = (x + 58) / 41, dz = (z + 3) / 44;
  const inside = 1 - Math.hypot(Math.abs(dx) ** 1.25, Math.abs(dz) ** 1.6);
  const spread = smooth(-.02, .30, inside + edge * .025);
  let depth = spread * (.34 + .62 * fbm(x * .085, z * .085 + 5, 3) + .10 * fbm(x * .42, z * .42, 2));
  const d = Math.hypot(x - heap.x, (z - heap.z) * 1.08) / heap.r;
  depth += heap.h * Math.exp(-d * d * 1.7) * (.93 + .14 * noise(x * .33, z * .33));
  // The baker's rolling pin and forearm left the dough and the space around it almost clean.
  const cleared = 1 - smooth(dough.r - .5, dough.r + 5, Math.hypot(x - dough.x, z - dough.z));
  depth *= 1 - .93 * cleared;
  return Math.max(0, depth);
}
/** How far a wheel presses the flour down. */
export const sink = (depth: number) => Math.min(.62 * depth, .5);

// Coffee ------------------------------------------------------------------

export const spill = {x: 17, z: -2, level: .34};
/** 0 on dry wood, 1 where the pool has its full depth, with a rounded rim between. */
export function coffee(x: number, z: number) {
  const dx = x - spill.x, dz = z - spill.z;
  if (Math.abs(dx) > 32 || Math.abs(dz) > 26) return 0;
  const a = Math.atan2(dz / .74, dx), r = Math.hypot(dx, dz / .74);
  const rim = 21.5 * (1 + .10 * Math.sin(2 * a + .5) + .085 * Math.sin(3 * a - 1.1) + .05 * Math.sin(5 * a + 2) + .022 * Math.sin(9 * a));
  let inside = (rim - r) * .86;
  // A tongue still leads back to the mouth of the mug.
  const t = clamp(((x - 1) * 13 + (z + 21) * 12) / 313, 0, 1);
  const tongue = 4.3 - .7 * Math.sin(3 * t) - Math.hypot(x - 1 - 13 * t, z + 21 - 12 * t);
  inside = Math.max(inside, tongue);
  // Two drops that landed beside it.
  inside = Math.max(inside, 2.1 - Math.hypot(x - 43, z - 15), 1.3 - Math.hypot(x - 39.6, z - 19.6));
  return clamp(inside / 1.7, 0, 1);
}

// Towel -------------------------------------------------------------------

export const towel = {x: 73, z: 14, hw: 22, hd: 26, yaw: -.13, thick: .14};
export function towelLocal(x: number, z: number) {
  const c = Math.cos(towel.yaw), s = Math.sin(towel.yaw), dx = x - towel.x, dz = z - towel.z;
  return {u: dx * c + dz * s, v: -dx * s + dz * c};
}
export function towelFold(u: number, v: number) {
  const ridge = (nx: number, nz: number, at: number, height: number, width: number, bend: number) => {
    const d = (u * nx + v * nz - at - bend * Math.sin((u * -nz + v * nx) * .13 + at)) / width;
    return height * Math.exp(-d * d);
  };
  const rim = smooth(0, 6.5, Math.min(towel.hw - Math.abs(u), towel.hd - Math.abs(v)));
  const folds = ridge(.94, .34, -10, 1.7, 4.4, 1.7) + ridge(.90, -.43, 7, 2.3, 5.2, 2.1) + ridge(.31, .95, -14, 1.2, 4.6, 1.4) + ridge(.2, .98, 16, 1.0, 4.2, 1.2);
  return towel.thick + rim * (folds + .28 * fbm(u * .19 + 4, v * .19, 2));
}
export function cloth(x: number, z: number) {
  const {u, v} = towelLocal(x, z);
  return Math.abs(u) > towel.hw || Math.abs(v) > towel.hd ? 0 : towelFold(u, v);
}

// Things that stand on the counter ----------------------------------------

export const board = {x: 95, z: -29, hw: 20, hd: 13.5, top: 1.9, yaw: 0};
export const ramp = {x: 65.4, z: -27, hw: 10.2, hd: 3.4};
export const pin = {x: -40, z: 25, yaw: -.42, body: 15, r: 2.7, reach: 22};
export const gate = {x: -84, z: -6, yaw: .06, r: 5.2};
export const spoon = {x: 3, z: 25, yaw: .34, length: 15};
export const house = {x: 101, z: -33, yaw: -.3};
export const music = {x: 137, z: 9};
export const goal = {x: 124.5, z: 9, r: 7};
export const cubes: readonly [x: number, z: number, y: number, yaw: number][] = [
  [48.5, 27, 0, .2], [50.5, 28.6, 0, .9], [48.2, 29.4, 0, 1.3], [49.2, 28.3, 1.5, .5],
  [27, 6.4, 0, .4], [9.4, 2.6, 0, 1.1], [36.5, 25.8, 0, .1],
];
const box = (x: number, z: number, hw: number, hd: number, yaw: number, top: number, matter: Matter, round = .3): Solid => ({kind: 'box', x, z, hw, hd, yaw, top, matter, round});
const disc = (x: number, z: number, r: number, top: number, matter: Matter): Solid => ({kind: 'disc', x, z, r, top, matter});
const along = (o: {x: number; z: number; yaw: number}, u: number, v = 0) => ({
  x: o.x + u * Math.cos(o.yaw) - v * Math.sin(o.yaw), z: o.z + u * Math.sin(o.yaw) + v * Math.cos(o.yaw),
});
const sides = [-1, 1].map(s => along(gate, 0, s * 4.55));

export const solids: Solid[] = [
  // Biscuits, at the dark end where the drive begins.
  disc(-130, -29, 8.4, 19, 'glass'),
  disc(-111, -33, 3.9, 6.6, 'biscuit'),
  box(-137, 29, 8.2, 6, .22, 11.5, 'metal', .8),
  disc(-117, -37.5, 3.6, 1.3, 'biscuit'),
  disc(-117.5, 33.5, 3.7, 1.25, 'biscuit'),
  // Baking.
  box(-61, -36.5, 9.2, 7.2, .1, 11, 'paper', 3),
  disc(-91, -33.5, 2.6, 4.3, 'clay'), disc(-86.2, -36.6, 2.6, 4.3, 'clay'), disc(-95.8, -28.6, 2.6, 4.3, 'clay'),
  {...disc(sides[0]!.x, sides[0]!.z, .75, 7, 'metal'), bare: true},
  {...disc(sides[1]!.x, sides[1]!.z, .75, 7, 'metal'), bare: true},
  disc(-24.5, -31, 11.6, 12, 'clay'),
  box(pin.x, pin.z, pin.body, pin.r, pin.yaw, 5.4, 'wood', 1),
  box(along(pin, 18.4).x, along(pin, 18.4).z, 3.6, 1.15, pin.yaw, 3.6, 'wood', .8),
  box(along(pin, -18.4).x, along(pin, -18.4).z, 3.6, 1.15, pin.yaw, 3.6, 'wood', .8),
  // Coffee.
  box(-3.5, -26.5, 5.4, 4.5, .62, 9, 'clay', 2),
  disc(35, -33, 5.6, 19, 'metal'),
  ...cubes.filter(c => !c[2]).map(([x, z, , yaw]) => box(x, z, .78, .78, yaw, 1.5, 'biscuit', .12)),
  {...box(spoon.x, spoon.z, 5.4, .42, spoon.yaw, .42, 'metal', .3), dome: true},
  {...disc(along(spoon, 7.6).x, along(spoon, 7.6).z, 1.75, .5, 'metal'), dome: true},
  // The village on the chopping board.
  box(board.x, board.z, board.hw, board.hd, board.yaw, board.top, 'board', 2.4),
  {kind: 'ramp', x: ramp.x, z: ramp.z, hw: ramp.hw, hd: ramp.hd, yaw: 0, top: board.top + .12, matter: 'board'},
  box(house.x, house.z, 5.6, 5, house.yaw, 14, 'biscuit', .6),
  disc(87, -38.2, 2.1, 9, 'biscuit'), disc(110.4, -22.2, 1.9, 7.4, 'biscuit'),
  // The window end.
  disc(131, -30, 6.6, 12, 'clay'),
  box(music.x, music.z, 5.4, 7.2, 0, 7, 'wood', .5),
  box(117, 37, 9.5, 5.6, -.12, 5.2, 'paper', .3),
];

export interface Near { d: number; nx: number; nz: number }
/** Signed distance to the outline of a solid, and the way out of it. */
export function outline(s: Solid, x: number, z: number, out: Near) {
  const dx = x - s.x, dz = z - s.z;
  if (s.kind === 'disc') {
    const l = Math.hypot(dx, dz) || 1e-6;
    out.d = l - s.r!; out.nx = dx / l; out.nz = dz / l;
    return out;
  }
  const c = Math.cos(s.yaw!), n = Math.sin(s.yaw!), round = s.round ?? 0;
  const u = dx * c + dz * n, v = -dx * n + dz * c;
  const qu = Math.abs(u) - s.hw! + round, qv = Math.abs(v) - s.hd! + round;
  let a: number, b: number;
  if (qu > 0 && qv > 0) {
    const l = Math.hypot(qu, qv);
    out.d = l - round; a = qu / l; b = qv / l;
  } else if (qu > qv) { out.d = qu - round; a = 1; b = 0; }
  else { out.d = qv - round; a = 0; b = 1; }
  if (u < 0) a = -a;
  if (v < 0) b = -b;
  out.nx = a * c - b * n; out.nz = a * n + b * c;
  return out;
}
/** Height of the top of a solid under a point inside its outline. */
export function topAt(s: Solid, x: number, d: number) {
  if (s.kind === 'ramp') return s.top * clamp((x - s.x + s.hw!) / (2 * s.hw! - .6), 0, 1);
  if (!s.dome) return s.top;
  const half = s.kind === 'disc' ? s.r! : s.hd!;
  return s.top * Math.sqrt(clamp(1 - (1 + Math.min(0, d) / half) ** 2, 0, 1));
}

export interface Footing { y: number; matter: Matter }
const near: Near = {d: 0, nx: 0, nz: 0};
/** What a wheel finds at a point, when it can climb no higher than `reach`. */
export function ground(x: number, z: number, reach: number, out: Footing) {
  out.y = 0; out.matter = 'wood';
  const depth = flour(x, z);
  if (depth > .03) { out.y = depth - sink(depth); out.matter = 'flour'; }
  else if (coffee(x, z) > .25) out.matter = 'coffee';
  const fold = cloth(x, z);
  if (fold) { out.y = fold; out.matter = 'cloth'; }
  const a = Math.atan2(z - dough.z, x - dough.x);
  if (Math.hypot(x - dough.x, z - dough.z) < doughEdge(a) && !doughHole(x, z)) { out.y = dough.top; out.matter = 'dough'; }
  for (const s of solids) {
    if (Math.abs(x - s.x) > 23 || Math.abs(z - s.z) > 23) continue;
    if (outline(s, x, z, near).d > 0) continue;
    const top = topAt(s, x, near.d);
    if (top <= reach && top > out.y) { out.y = top; out.matter = s.matter; }
  }
  return out;
}

/** Shapes that were cut out of the dough: a star, a heart and a round. */
export const cuts = [{x: -83.5, z: 18.5, r: 3.1, kind: 'star'}, {x: -75, z: 17.6, r: 2.7, kind: 'round'}, {x: -72, z: 26.5, r: 3.1, kind: 'star'}, {x: -83, z: 28.5, r: 2.6, kind: 'round'}] as const;
export const starEdge = (angle: number, r: number) => {
  // A soft five-pointed cutter.
  const t = Math.abs(((angle * 5 / TAU) % 1 + 1) % 1 - .5) * 2;
  return r * mix(.56, 1.04, t * t * (3 - 2 * t));
};
export function doughHole(x: number, z: number) {
  return cuts.some(c => {
    const l = Math.hypot(x - c.x, z - c.z);
    return l < (c.kind === 'round' ? c.r : starEdge(Math.atan2(z - c.z, x - c.x), c.r));
  });
}

// The way ------------------------------------------------------------------

/** Twelve sugar stars, one for each bar of the music box's tune. */
export const stars: readonly (readonly [x: number, z: number])[] = [
  [-108, 10], [-93, -5.6], [-75, -7], [-61, -16], [-46, -2], [-62, 14],
  [-17, 12], [17, -3], [40, -17], [66, 7], [86, -24], [121, -13],
];
export const start = {x: -127, z: 8, yaw: 0};
/** The road the car takes by itself. It passes every star and ends at the music box. */
export const route: readonly (readonly [x: number, z: number])[] = [
  [-127, 8], [-117, 10], [-108, 10], [-101, 3], [-93, -5.4], [-84, -6], [-75, -7], [-68, -13], [-61, -16], [-53, -12],
  [-46, -2], [-48, 8], [-55, 13.5], [-62, 14], [-64, 7.5], [-57, 3], [-45, 5.5], [-31, 8.5], [-17, 12], [-4, 9], [8, 0], [17, -3], [28, -8], [40, -17],
  [49, -14], [54, -2], [59, 6], [66, 7], [71, 1], [68, -9], [58, -16], [48, -20.5], [46.5, -25], [51, -27], [58, -27], [68, -27], [78, -26], [86, -24], [92, -20], [100, -18.4], [111, -15], [121, -13],
  [125, -7], [122, 1], [119.5, 6], [121.5, 9], [124.5, 9],
];

/** The same road as a dense line of points. */
export function trace(points: readonly (readonly [number, number])[], spacing = .8) {
  const line: [number, number][] = [];
  const at = (i: number) => points[clamp(i, 0, points.length - 1)]!;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / spacing));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (p: 0 | 1) => .5 * (2 * b[p] + (c[p] - a[p]) * t + (2 * a[p] - 5 * b[p] + 4 * c[p] - d[p]) * t2 + (3 * b[p] - a[p] - 3 * c[p] + d[p]) * t3);
      line.push([f(0), f(1)]);
    }
  }
  const last = points[points.length - 1]!;
  line.push([last[0], last[1]]);
  return line;
}
