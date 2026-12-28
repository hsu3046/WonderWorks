// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What was left behind in the ward, where it stands, and how people get past it. Every piece stands
// against a wall and counts as solid all the way back to it, so there is one free side to walk round
// and no pocket to get stuck in. In a room that is the wall at the back.
import { doors, END, HALL, halfOf, placeOf, ROOM, spaces, WALL, type Rect } from './ward.ts';

interface Spot {
  x: number;
  z: number;
}
type Box = readonly [x0: number, x1: number, z0: number, z1: number];
/** `body` is what touches or overhangs the floor and `shade` the part of the floor that it darkens, in metres. */
interface Shape {
  model?: Model;
  body?: Box;
  shade?: Box;
  /** Column and row in the picture of the shades. */
  tile?: readonly [number, number];
  /** Thrown over: turned round this axis, then lifted until it lies on the floor. */
  over?: readonly [axis: 'x' | 'z', angle: number, lift: number];
}
export const models = ['bed', 'chair', 'pole', 'trolley', 'table', 'monitor', 'arm', 'shock', 'curtain'] as const;
export type Model = (typeof models)[number];
export const shapes = {
  bed: { model: 'bed', tile: [0, 0], body: [-1.181, 1.099, -0.503, 0.504], shade: [-1.531, 1.449, -0.853, 0.854] },
  chair: { model: 'chair', tile: [1, 0], body: [-0.46, 0.407, -0.303, 0.303], shade: [-0.81, 0.757, -0.653, 0.653] },
  pole: { model: 'pole', tile: [2, 0], body: [-0.35, 0.321, -0.284, 0.285], shade: [-0.7, 0.671, -0.634, 0.635] },
  trolley: { model: 'trolley', tile: [3, 0], body: [-0.406, 0.343, -0.526, 0.389], shade: [-0.756, 0.693, -0.876, 0.739] },
  table: { model: 'table', tile: [0, 1], body: [-0.239, 0.222, -0.348, 0.225], shade: [-0.589, 0.572, -0.698, 0.575] },
  monitor: { model: 'monitor', tile: [1, 1], body: [-0.274, 0.3, -0.278, 0.249], shade: [-0.624, 0.65, -0.628, 0.599] },
  curtain: { model: 'curtain', tile: [2, 1], body: [-0.94, 0.94, -0.12, 0.12], shade: [-0.965, 0.966, -0.445, 0.431] },
  bedOver: { model: 'bed', tile: [3, 1], over: ['x', 1.38, 0.408], body: [-1.181, 1.099, -0.054, 0.882], shade: [-1.531, 1.449, -0.404, 1.232] },
  chairOver: { model: 'chair', tile: [0, 2], over: ['x', Math.PI / 2, 0.303], body: [-0.46, 0.407, 0.001, 0.819], shade: [-0.81, 0.757, -0.349, 1.169] },
  poleOver: { model: 'pole', tile: [1, 2], over: ['z', 1.417, 0.34], body: [-1.782, 0.025, -0.284, 0.285], shade: [-2.132, 0.375, -0.634, 0.635] },
  // Built with the walls and not a model.
  locker: { body: [-0.25, 0.25, -0.26, 0.26] },
  // On the wall and on top of a trolley.
  arm: { model: 'arm' },
  shock: { model: 'shock' },
} satisfies Record<string, Shape> as Record<string, Shape>;

export interface Piece extends Spot {
  kind: string;
  /** Round the vertical. */
  turn: number;
  y?: number;
}
const RIGHT = Math.PI / 2;
/** A bed that somebody has thrown on its side, half across the corridor. `overturn` finds a place for it. */
export const barrier: Piece = { kind: 'bedOver', x: 1.3, z: 0.43, turn: 0 };
/** In the corridor, from the one end to the other. */
const lined: Piece[] = [
  { kind: 'trolley', x: -1.94, z: -20.6, turn: 0.12 },
  { kind: 'chairOver', x: 1.5, z: -20.2, turn: RIGHT - 0.35 },
  { kind: 'bed', x: -1.83, z: -16.3, turn: -RIGHT + 0.045 },
  { kind: 'chair', x: 1.84, z: -15.7, turn: 2.6 },
  { kind: 'trolley', x: 2.0, z: -11.4, turn: Math.PI - 0.08 },
  { kind: 'pole', x: -1.98, z: -10.5, turn: 0.4 },
  { kind: 'monitor', x: -1.96, z: -4.5, turn: 0.35 },
  { kind: 'table', x: 2.12, z: -3.5, turn: Math.PI + 0.1 },
  { kind: 'bed', x: -1.83, z: 4.2, turn: -RIGHT - 0.05 },
  { kind: 'pole', x: -1.97, z: 6.05, turn: 1.2 },
  { kind: 'poleOver', x: 2.02, z: 9.3, turn: -RIGHT + 0.06 },
  { kind: 'trolley', x: -1.94, z: 12.4, turn: -0.15 },
  { kind: 'chair', x: 1.86, z: 16.8, turn: 2.5 },
  { kind: 'table', x: 2.1, z: 21, turn: Math.PI - 0.2 },
];

/** What stands in the rooms, against the wall at the back. The doorways and the floor in front of them stay free. */
const stored: Piece[] = [
  // The small room at the end of the ward.
  { kind: 'locker', x: ROOM - 0.3, z: -23.5, turn: 0.04 },
  { kind: 'locker', x: ROOM - 0.32, z: -22.92, turn: -0.09 },
  { kind: 'bedOver', x: ROOM - 0.12, z: -20.75, turn: -RIGHT + 0.05 },
  // Two beds and what belongs to them.
  { kind: 'table', x: ROOM - 0.34, z: -16.2, turn: Math.PI + 0.1 },
  { kind: 'bed', x: ROOM - 1.24, z: -15.35, turn: 0.03 },
  { kind: 'curtain', x: ROOM - 1.15, z: -14.7, turn: 0 },
  { kind: 'arm', x: ROOM - 0.02, z: -13.92, y: 1.55, turn: 0 },
  { kind: 'monitor', x: ROOM - 0.45, z: -13.2, turn: Math.PI + 0.35 },
  { kind: 'bed', x: ROOM - 1.26, z: -12.3, turn: -0.05 },
  { kind: 'pole', x: ROOM - 1.9, z: -11.55, turn: 0.8 },
  // The room beside which the game begins.
  { kind: 'bed', x: ROOM - 1.24, z: -7.6, turn: 0.04 },
  { kind: 'table', x: ROOM - 0.34, z: -6.75, turn: Math.PI - 0.06 },
  { kind: 'locker', x: ROOM - 0.3, z: -5.1, turn: 0.07 },
  { kind: 'chairOver', x: ROOM - 0.9, z: -4.1, turn: 0.5 },
  { kind: 'pole', x: ROOM - 0.5, z: -3.5, turn: 2 },
  // The large ward with two doorways.
  { kind: 'pole', x: ROOM - 0.45, z: 0.1, turn: 1.4 },
  { kind: 'bed', x: ROOM - 1.24, z: 0.95, turn: -0.03 },
  { kind: 'curtain', x: ROOM - 1.2, z: 1.62, turn: 0.02 },
  { kind: 'bed', x: ROOM - 1.22, z: 3.45, turn: 0.05 },
  { kind: 'table', x: ROOM - 0.34, z: 4.32, turn: Math.PI + 0.14 },
  { kind: 'bed', x: ROOM - 1.25, z: 6.12, turn: -0.04 },
  { kind: 'curtain', x: ROOM - 1.18, z: 6.78, turn: -0.02 },
  { kind: 'arm', x: ROOM - 0.02, z: 6.12, y: 1.55, turn: 0 },
  { kind: 'bed', x: ROOM - 1.28, z: 8.55, turn: 0.06 },
  // The room for small operations.
  { kind: 'locker', x: ROOM - 0.3, z: 12.42, turn: -0.03 },
  { kind: 'trolley', x: ROOM - 0.5, z: 13.1, turn: Math.PI + 0.1 },
  { kind: 'monitor', x: ROOM - 0.5, z: 14.95, turn: Math.PI - 0.3 },
  { kind: 'bed', x: ROOM - 1.24, z: 15.8, turn: 0.02 },
  { kind: 'arm', x: ROOM - 0.02, z: 15.8, y: 1.55, turn: 0 },
  { kind: 'chair', x: ROOM - 0.75, z: 16.85, turn: 0.4 },
];
/** The back of a hall. The way through it ends in front of what stands there. */
for (const end of [-1, 1]) {
  const back = end * (HALL.back - 0.55);
  stored.push(
    end < 0 ? { kind: 'bed', x: -1.75, z: back, turn: 0.03 } : { kind: 'chair', x: -1.2, z: back, turn: RIGHT + 0.4 },
    { kind: 'pole', x: end < 0 ? 0.05 : 0.35, z: back, turn: end },
  );
}
/** Some things stand on others. */
const on = (one: Piece, kind: string, y: number, x: number, z: number, turn: number): Piece => ({
  kind,
  x: one.x + x * Math.cos(one.turn) + z * Math.sin(one.turn),
  z: one.z - x * Math.sin(one.turn) + z * Math.cos(one.turn),
  y,
  turn: one.turn + turn,
});
const standing: Piece[] = [...lined, ...stored];
export const lockers = standing.filter(({ kind }) => kind === 'locker');
export const pieces: Piece[] = [
  barrier,
  ...standing.filter(({ kind }) => kind !== 'locker'),
  ...standing.filter(({ kind }) => kind === 'trolley').slice(1).map((one) => on(one, 'shock', 0.955, 0, 0, 0)),
];

/** The floor that a piece takes up, square to the walls. */
export function footprint({ kind, x, z, turn }: Piece): Rect {
  const [x0, x1, z0, z1] = shapes[kind]!.body!,
    c = Math.cos(turn),
    s = Math.sin(turn),
    xs = [x0, x1].flatMap((u) => [z0, z1].map((v) => x + u * c + v * s)),
    zs = [x0, x1].flatMap((u) => [z0, z1].map((v) => z - u * s + v * c));
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}
/** Two pieces with less than this between them count as one. In a narrower gap nobody could reach the player. */
const GAP = 0.9,
  /** Two people side by side need more than this. */
  NARROW = 1.75;
/** Something to walk round. It reaches back to its wall, on the `right` or on the left. */
export interface Block extends Rect {
  /** Which room it is in, or -1 for the corridor. */
  place: number;
  right: boolean;
  /** Only if it can be somewhere else in the next game. */
  piece?: Piece;
}
/** Everything that people have to walk round. */
export const blocks: Block[] = [];
for (const piece of standing.filter(({ kind, z }) => shapes[kind]!.body && Math.abs(z) < END).sort((a, b) => footprint(a).z0 - footprint(b).z0)) {
  const area = footprint(piece),
    place = placeOf(piece),
    right = piece.x > 0,
    one = { ...area, place, right, ...(right ? { x1: place < 0 ? WALL : ROOM } : { x0: -WALL - 0.1 }) },
    before = blocks.filter((other) => other.place === place && other.right === right).at(-1);
  if (!before || one.z0 - before.z1 > GAP) {
    blocks.push(one);
    continue;
  }
  before.z1 = Math.max(before.z1, one.z1);
  if (right) before.x0 = Math.min(before.x0, one.x0);
  else before.x1 = Math.max(before.x1, one.x1);
}
// Neither is there a way between a piece and the side wall of its room that is too narrow for others.
for (const one of blocks) {
  const room = spaces[one.place];
  if (!room) continue;
  if (one.z0 - room.z0 < GAP) one.z0 = room.z0 - 1;
  if (room.z1 - one.z1 < GAP) one.z1 = room.z1 + 1;
}

/** How far the fallen bed stays from where the game begins, and from what stands on the other side. */
const AWAY = 1.9,
  ACROSS = 0.9,
  /** Where the corridor is empty enough for it. */
  EMPTY = [-13.4, -8, 0.4, 14.4];
/**
 * Throw the bed somewhere else in the middle part of the corridor, with one end against either wall.
 * Two people can still pass it side by side, so a crowd has to close up there.
 */
export function overturn(rng: () => number, start: Spot): void {
  const lying = blocks.findIndex((one) => one.piece === barrier);
  if (lying >= 0) blocks.splice(lying, 1);
  const between = (a: Rect, b: Rect) => Math.max(a.z0 - b.z1, b.z0 - a.z1);
  let near = 0;
  for (let i = 0; i < 600; i++) {
    // Every stretch has the same chance, however little room there is.
    if (i % 60 === 0) near = EMPTY[Math.floor(rng() * EMPTY.length)]!;
    const right = rng() < 0.5,
      turn = (rng() < 0.5 ? 0 : Math.PI) + 0.4 * (rng() - 0.5),
      z = near + 3 * (rng() - 0.5),
      { x0, x1 } = footprint({ kind: barrier.kind, x: 0, z, turn }),
      x = right ? WALL - 0.08 - x1 : 0.14 - WALL - x0,
      area = footprint({ kind: barrier.kind, x, z, turn });
    if (
      Math.max(area.z0 - start.z, start.z - area.z1) < AWAY ||
      (right && doors.some((door) => area.z0 < door + halfOf(door) + 0.35 && area.z1 > door - halfOf(door) - 0.35)) ||
      blocks.some((one) => one.place < 0 && between(area, one) < (one.right === right ? GAP + 0.1 : ACROSS))
    )
      continue;
    Object.assign(barrier, { x, z, turn });
    blocks.push({ ...area, place: -1, right, piece: barrier, ...(right ? { x1: WALL } : { x0: -WALL - 0.1 }) });
    return;
  }
  throw new Error('There is no room for the bed in the corridor.');
}

/** The mouth of the narrow space between two pieces, if somebody stands in one that lets in a single person at a time. */
export function nookOf(p: Spot): Spot | undefined {
  const place = placeOf(p);
  for (const right of [true, false]) {
    let before: Block | undefined, after: Block | undefined;
    for (const one of blocks) {
      if (one.place !== place || one.right !== right) continue;
      if (one.z1 <= p.z && (!before || one.z1 > before.z1)) before = one;
      if (one.z0 >= p.z && (!after || one.z0 < after.z0)) after = one;
    }
    if (!before || !after || after.z0 - before.z1 > NARROW) continue;
    const x = right ? Math.max(before.x0, after.x0) : Math.min(before.x1, after.x1);
    if (right ? p.x > x : p.x < x) return { x, z: (before.z1 + after.z0) / 2 };
  }
  return undefined;
}

/** How near the middle of a body comes to a piece. The player keeps a little farther off than the others can go. */
export const AROUND = { player: 0.34, others: 0.28 };

/** Somewhere on the free floor of a room, a few steps behind its doorway. */
export function freeSpot({ z0, z1 }: Rect, rng: () => number): Spot {
  let best: Spot = { x: 4.6, z: (z0 + z1) / 2 },
    room = -1;
  for (let i = 0; i < 90; i++) {
    const p = { x: 4 + 2.7 * rng(), z: z0 + 0.7 + (z1 - z0 - 1.4) * rng() },
      // As much room around it as there is.
      free = [0.7, 0.55, 0.42].find((margin) => !stepAround({ ...p }, margin)) ?? 0;
    if (free > room) [best, room] = [p, free];
    if (free === 0.7) break;
  }
  return best;
}
/** Put somebody or something that is inside a piece back beside it. Says whether that was needed. */
export function stepAround(p: Spot, margin: number): boolean {
  // The halls behind the gates and the service corridor have nothing to do with it.
  if (Math.abs(p.z) > END || p.x > ROOM) return false;
  const here = placeOf(p),
    room = spaces[here];
  if (!room && p.x > WALL) return false;
  let moved = false;
  for (const { x0, x1, z0, z1, place, right } of blocks) {
    if (place !== here) continue;
    // How deep it is in: from the free side, and from both ends.
    const side = right ? p.x - x0 + margin : x1 + margin - p.x,
      near = p.z - z0 + margin,
      far = z1 + margin - p.z;
    if (Math.min(side, near, far) <= 0) continue;
    // There is nothing to step to between a piece and the wall that it touches.
    const least = Math.min(side, room && z0 < room.z0 ? Infinity : near, room && z1 > room.z1 ? Infinity : far);
    if (least === side) p.x += right ? -side : side;
    else if (least === near) p.z -= near;
    else p.z += far;
    moved = true;
  }
  return moved;
}

/** The way for somebody who wants to go by `dx`, `dz`: straight to the free corner of what is ahead, then along it. */
export function detour(p: Spot, dx: number, dz: number, margin = AROUND.others): [dx: number, dz: number] {
  const along = Math.sign(dz) || 1,
    here = placeOf(p);
  for (const { x0, x1, z0, z1, place, right } of blocks) {
    if (place !== here) continue;
    const edge = right ? x0 - margin : x1 + margin,
      gap = along > 0 ? z0 - margin - p.z : p.z - z1 - margin,
      past = along > 0 ? p.z >= z1 + margin : p.z <= z0 - margin;
    // Behind, too far ahead to matter, or the goal is nearer than the piece.
    if (past || gap > 3 || gap > Math.abs(dz)) continue;
    const room = edge - p.x,
      blocked = right ? room < -1e-3 : room > 1e-3;
    if (blocked) return [room, along * Math.max(0, gap)];
    dx = right ? Math.min(dx, room) : Math.max(dx, room);
  }
  return [dx, dz];
}
