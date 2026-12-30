// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What a room has to say about itself before a car can drive in it, and the arithmetic they share.
// The rules, the picture and the shadows all ask the same room, so a wheel never floats above
// what it stands on. One unit is one centimetre and y is up.

/** A wheel climbs anything lower than this. Taller things are walls. */
export const STEP = .52;

export type Matter = 'wood' | 'flour' | 'coffee' | 'cloth' | 'board' | 'metal' | 'dough' | 'glass' | 'biscuit' | 'clay' | 'paper' | 'pile' | 'fur' | 'sea' | 'salt' | 'horn' | 'soap' | 'rubber' | 'cork' | 'pumice';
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
  /** It floats: how much of a push it takes, from 0 to 1. */
  light?: number;
}

export interface Footing { y: number; matter: Matter }
export type Point = readonly [x: number, z: number];
export interface Place {
  name: 'kitchen' | 'living' | 'bath';
  /** Half the length and half the depth of the floor that can be driven on. */
  halfX: number; halfZ: number;
  /** What stands at each border: towards +x, -x, +z and -z. */
  walls: readonly [Matter, Matter, Matter, Matter];
  solids: readonly Solid[];
  stars: readonly Point[];
  start: {x: number; z: number; yaw: number};
  goal: {x: number; z: number; r: number};
  /** What the drive is heading for, if that stands apart from the goal: whoever comes this near has arrived as well. */
  landmark?: {x: number; z: number; r: number};
  /** The road the car takes by itself, as a dense line of points. */
  road: readonly Point[];
  /** What a wheel finds at a point, when it can climb no higher than `reach`. */
  ground: (x: number, z: number, reach: number, out: Footing) => Footing;
  /** How deep a soft or wet ground is there, from 0 to about 1. */
  depth: (matter: Matter, x: number, z: number) => number;
}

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


const near: Near = {d: 0, nx: 0, nz: 0};
/** Raise a footing to the highest solid under a point that a wheel can still climb. */
export function climb(solids: readonly Solid[], x: number, z: number, reach: number, out: Footing) {
  for (const s of solids) {
    const span = s.r ?? s.hw! + s.hd!;
    if (Math.abs(x - s.x) > span || Math.abs(z - s.z) > span) continue;
    if (outline(s, x, z, near).d > 0) continue;
    const top = topAt(s, x, near.d);
    if (top <= reach && top > out.y) { out.y = top; out.matter = s.matter; }
  }
  return out;
}

/** The same road as a dense line of points. */
export function trace(points: readonly Point[], spacing = .8) {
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
