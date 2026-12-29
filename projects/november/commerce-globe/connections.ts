// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { air, at, laneAt, ridge, tide, type Line } from './lines.ts';

export const junction = { air: 16.3, tide: 3.7, ridge: 11.5 };
export const bridgeWidth = 3.1;
type Knot = [x: number, z: number, handleX: number, handleZ: number];
type Sample = { x: number; z: number; dx: number; dz: number; s: number };

// Each pair of handles is collinear. The end tangents are perpendicular to
// the host straight so the whole bridge width meets the flat painted edge.
function bridge(id: 'swell' | 'cape' | 'skip', from: Line, to: Line, knots: Knot[], out: number, into: number) {
  const start = at(from, from.length - junction[from.id], -from.width);
  const end = at(to, junction[to.id], -to.width);
  const controls: Knot[] = [
    [start.x, start.z, -from.fz * out, from.fx * out],
    ...knots,
    [end.x, end.z, -to.fz * into, to.fx * into],
  ];
  const nodes: Sample[] = [];
  let length = 0;
  for (let i = 1; i < controls.length; i++) {
    const [x0, z0, hx, hz] = controls[i - 1]!;
    const [x1, z1, kx, kz] = controls[i]!;
    for (let j = i === 1 ? 0 : 1; j <= 96; j++) {
      const t = j / 96,
        u = 1 - t;
      const a = t * t * (3 - 2 * t),
        b = 3 * t * u * u,
        c = -3 * t * t * u;
      const x = x0 + (x1 - x0) * a + hx * b + kx * c;
      const z = z0 + (z1 - z0) * a + hz * b + kz * c;
      const dx = u * u * hx + 2 * t * u * (x1 - kx - x0 - hx) + t * t * kx;
      const dz = u * u * hz + 2 * t * u * (z1 - kz - z0 - hz) + t * t * kz;
      const norm = Math.hypot(dx, dz);
      const prev = nodes.at(-1);
      if (prev) length += Math.hypot(x - prev.x, z - prev.z);
      nodes.push({ x, z, dx: dx / norm, dz: dz / norm, s: length });
    }
  }
  return { id, from, to, nodes, length, width: bridgeWidth, apron: 0 };
}

export const bridges = [
  bridge(
    'swell',
    ridge,
    air,
    [
      [-20, -35, 10, 0],
      [-3, -30, 6, 0],
      [14, -39, 7, 0],
    ],
    12,
    6,
  ),
  bridge(
    'cape',
    air,
    tide,
    [
      [49, 6, 0, 10],
      [33, 25, -8, 0],
    ],
    7,
    8,
  ),
  bridge('skip', tide, ridge, [[-26, 26, -5, 0]], 5, 8),
];
export type Bridge = (typeof bridges)[number];
export type Route = Line | Bridge;

// Distances run clockwise. Coral kickers work both ways; the offset
// turquoise lips send a rider across the channel to another run.
export type Ramp = {
  id: Bridge['id'];
  s: number;
  offset: number;
  width: number;
  run: number;
  rise: number;
  target?: { line: Line; s: number };
};
export const grindLane = -0.48;
export const railDirection = (id: Bridge['id']) => (id === 'swell' ? -1 : 1);
export const ramps: Ramp[] = [
  { id: 'swell', s: 30, offset: 0, width: 2.05, run: 3.8, rise: 0.94 },
  { id: 'cape', s: 12, offset: 0, width: 1.88, run: 3.25, rise: 0.74 },
  { id: 'skip', s: 7.5, offset: 0, width: 1.7, run: 2.7, rise: 0.55 },
  { id: 'swell', s: 64.5, offset: 1.83, width: 1.27, run: 4.8, rise: 1.16, target: { line: air, s: 14.5 } },
  { id: 'cape', s: 56, offset: -1.83, width: 1.27, run: 4.8, rise: 1.25, target: { line: tide, s: 14 } },
];

function lipHeight(id: Bridge['id'], s: number, offset: number) {
  for (const ramp of ramps) {
    if (ramp.id !== id) continue;
    const along = Math.max(0, Math.abs(s - ramp.s) - 0.13) / (ramp.run - 0.13);
    const across = Math.abs(offset - ramp.offset) / ramp.width;
    if (along >= 1 || across >= 1) continue;
    const shoulder = Math.min(1, (1 - across) * 2.5);
    return ramp.rise * (1 - along) ** 2 * shoulder ** 2 * (3 - 2 * shoulder);
  }
  return 0;
}

function elevation(line: Bridge, s: number, offset: number) {
  const t = Math.max(0, Math.min(1, s / line.length));
  const wave = (n: number) => Math.sin(n * Math.PI * t) ** 2;
  // A long summit, a late drop and two low pump rollers. All meet the
  // existing decks level, including the upturned shoulders.
  const rise =
    line.id === 'swell' ? 6.6 * wave(1) : line.id === 'cape' ? 3.9 * wave(1) * (0.42 + 1.1 * t) : 1.24 * wave(2);
  const side = offset / line.width;
  return (
    rise +
    lipHeight(line.id, s, offset) +
    wave(1) * (line.id === 'cape' ? 1.9 * Math.max(0, -side) ** 2 : 0.86 * side ** 2)
  );
}

function interpolate(a: Sample, b: Sample, f: number) {
  const x = a.x + (b.x - a.x) * f,
    z = a.z + (b.z - a.z) * f;
  const dx = a.dx + (b.dx - a.dx) * f,
    dz = a.dz + (b.dz - a.dz) * f;
  const norm = Math.hypot(dx, dz);
  return { x, z, dx: dx / norm, dz: dz / norm };
}

export function pointAt(line: Route, s: number, offset = 0) {
  if (!('nodes' in line)) return at(line, s, offset);
  const nodes = line.nodes;
  let low = 0,
    high = nodes.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (nodes[mid]!.s < s) low = mid;
    else high = mid;
  }
  const a = nodes[low]!,
    b = nodes[high]!;
  const p = interpolate(a, b, (s - a.s) / (b.s - a.s));
  return { x: p.x - p.dz * offset, z: p.z + p.dx * offset, y: elevation(line, s, offset) };
}

// Only inspect nearby sections during wheel contact and landing prediction.
const grid = new Map<number, { line: Bridge; a: Sample; b: Sample }[]>();
const cell = (x: number) => Math.floor(x / 6);
for (const line of bridges) {
  for (let i = 1; i < line.nodes.length; i++) {
    const a = line.nodes[i - 1]!,
      b = line.nodes[i]!;
    const r = line.width + 0.5;
    for (let x = cell(Math.min(a.x, b.x) - r); x <= cell(Math.max(a.x, b.x) + r); x++) {
      for (let z = cell(Math.min(a.z, b.z) - r); z <= cell(Math.max(a.z, b.z) + r); z++) {
        const key = x * 128 + z;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key)!.push({ line, a, b });
      }
    }
  }
}

export function pathAt(x: number, z: number, margin = 0) {
  // An actual deck takes priority over the virtual shoulder used for grade.
  return laneAt(x, z) ?? bridgeAt(x, z, margin) ?? (margin ? laneAt(x, z, margin) : undefined);
}

function bridgeAt(x: number, z: number, margin: number) {
  const near = grid.get(cell(x) * 128 + cell(z));
  if (!near) return;
  for (const { line, a, b } of near) {
    const start = (x - a.x) * a.dx + (z - a.z) * a.dz;
    if (start < -1e-8) continue;
    const end = (x - b.x) * b.dx + (z - b.z) * b.dz;
    if (end > 1e-8) continue;
    const f = start / (start - end);
    const p = interpolate(a, b, f);
    const offset = (z - p.z) * p.dx - (x - p.x) * p.dz;
    if (Math.abs(offset) > line.width + margin + 1e-6) continue;
    const s = a.s + (b.s - a.s) * f;
    return { line, s, offset, y: elevation(line, s, offset) };
  }
}

// Extend the centre line across the width of the junction, then turn onto
// the next segment. Looking past that corner rounds off the 90-degree turn.
export function circuitTarget(line: Route, s: number, dir: number, look: number) {
  if ('nodes' in line) {
    const host = dir > 0 ? line.to : line.from;
    const remaining = dir > 0 ? line.length - s : s;
    const beyond = look - remaining;
    if (beyond <= 0) return pointAt(line, s + dir * look);
    const join = dir > 0 ? junction[host.id] : host.length - junction[host.id];
    return at(host, join + dir * Math.max(0, beyond - host.width), Math.min(0, beyond - host.width));
  }
  const join = dir > 0 ? line.length - junction[line.id] : junction[line.id];
  const beyond = look - (join - s) * dir;
  if (beyond <= 0) return at(line, s + dir * look, 0);
  if (beyond < line.width) return at(line, join, -beyond);
  const next = bridges.find((b) => (dir > 0 ? b.from : b.to) === line)!;
  return pointAt(next, dir > 0 ? beyond - line.width : next.length - beyond + line.width);
}
