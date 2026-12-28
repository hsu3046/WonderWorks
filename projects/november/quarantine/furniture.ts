// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What was left behind in the ward, where it stands, and how people get past it. In the corridor
// every piece stands against a wall and counts as solid all the way back to it, so there is one
// free side to walk round and no pocket to get stuck in.
import { doors, END, HALL, ROOM, WALL, type Rect } from './ward.ts';

interface Spot {
  x: number;
  z: number;
}
type Box = readonly [x0: number, x1: number, z0: number, z1: number];
/** `body` is what touches or overhangs the floor and `shade` the part of the floor that it darkens, in metres. */
interface Shape {
  model: Model;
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
  curtain: { model: 'curtain', tile: [2, 1], shade: [-0.965, 0.966, -0.445, 0.431] },
  bedOver: { model: 'bed', tile: [3, 1], over: ['x', 1.38, 0.408], body: [-1.181, 1.099, -0.054, 0.882], shade: [-1.531, 1.449, -0.404, 1.232] },
  chairOver: { model: 'chair', tile: [0, 2], over: ['x', Math.PI / 2, 0.303], body: [-0.46, 0.407, 0.001, 0.819], shade: [-0.81, 0.757, -0.349, 1.169] },
  poleOver: { model: 'pole', tile: [1, 2], over: ['z', 1.417, 0.34], body: [-1.782, 0.025, -0.284, 0.285], shade: [-2.132, 0.375, -0.634, 0.635] },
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
/** Where the rail of a curtain runs through a room. */
export const CURTAIN = ROOM - 1.24;

/** In the corridor, from the one end to the other. */
const lined: Piece[] = [
  { kind: 'trolley', x: -1.94, z: -20.6, turn: 0.12 },
  { kind: 'chairOver', x: 1.5, z: -20.2, turn: RIGHT - 0.35 },
  { kind: 'bed', x: 1.9, z: -15.97, turn: RIGHT + 0.045 },
  { kind: 'chair', x: -1.8, z: -12.6, turn: 0.55 },
  { kind: 'trolley', x: 2.0, z: -11.4, turn: Math.PI - 0.08 },
  { kind: 'pole', x: -1.98, z: -10.5, turn: 0.4 },
  { kind: 'monitor', x: -1.96, z: -4.5, turn: 0.35 },
  { kind: 'table', x: 2.12, z: -3.5, turn: Math.PI + 0.1 },
  { kind: 'bed', x: -1.83, z: 4.2, turn: -RIGHT - 0.05 },
  { kind: 'pole', x: -1.97, z: 6.05, turn: 1.2 },
  { kind: 'poleOver', x: 2.02, z: 9.4, turn: -RIGHT + 0.06 },
  { kind: 'trolley', x: -1.94, z: 12.4, turn: -0.15 },
  { kind: 'chair', x: 1.86, z: 16.8, turn: 2.5 },
  { kind: 'table', x: 2.1, z: 21, turn: Math.PI - 0.2 },
];

/** In the rooms and in the halls behind the gates, where only the others go. */
const stored: Piece[] = [];
doors.forEach((door, i) => {
  // The first room is the end of the ward and has nothing in it but a locker.
  if (!i) return;
  // The locker is in one corner of the back wall, and the bed goes towards the other.
  const side = i % 2 ? 1 : -1,
    lean = (((i * 7) % 5) - 2) * 0.03;
  stored.push(
    i % 4 === 3
      ? { kind: 'bedOver', x: ROOM - 0.12, z: door - side * 0.4, turn: -RIGHT + lean }
      : { kind: 'bed', x: ROOM - 0.62, z: door - side * 0.45, turn: side * RIGHT + lean },
  );
  // Half drawn, on a rail between the bed and the door.
  if (i % 3 === 0) stored.push({ kind: 'curtain', x: CURTAIN, z: door + side * 0.7, turn: RIGHT });
  else stored.push({ kind: 'table', x: ROOM - 0.34, z: door + side * 1.02, turn: Math.PI + lean * 3 });
  if (i % 3 === 1) stored.push({ kind: 'arm', x: ROOM - 0.02, z: door, y: 1.55, turn: 0 });
  if (i % 4 === 1) stored.push({ kind: 'pole', x: ROOM - 1.28, z: door - side * 1.5, turn: i });
  if (i % 4 === 2) stored.push({ kind: 'monitor', x: ROOM - 1.3, z: door - side * 1.5, turn: Math.PI + side * 0.4 });
});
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
export const pieces: Piece[] = [
  ...lined,
  ...stored,
  ...lined.filter(({ kind }) => kind === 'trolley').slice(1).map((one) => on(one, 'shock', 0.955, 0, 0, 0)),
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
const GAP = 0.9;
/** Everything in the corridor that people have to walk round, back to its wall. */
export const blocks: Rect[] = [];
for (const piece of [...lined].sort((a, b) => footprint(a).z0 - footprint(b).z0)) {
  const floor = footprint(piece),
    right = piece.x > 0,
    one = right ? { ...floor, x1: WALL } : { ...floor, x0: -WALL - 0.1 },
    before = blocks.filter(({ x1 }) => (x1 === WALL) === right).at(-1);
  if (!before || one.z0 - before.z1 > GAP) {
    blocks.push(one);
    continue;
  }
  before.z1 = Math.max(before.z1, one.z1);
  if (right) before.x0 = Math.min(before.x0, one.x0);
  else before.x1 = Math.max(before.x1, one.x1);
}

/** How near the middle of a body comes to a piece. The player keeps a little farther off than the others can go. */
export const AROUND = { player: 0.34, others: 0.28 };

/** Put somebody or something that is inside a piece back beside it. Says whether that was needed. */
export function stepAround(p: Spot, margin: number): boolean {
  let moved = false;
  for (const { x0, x1, z0, z1 } of blocks) {
    const right = x1 === WALL,
      // How deep it is in: from the free side, and from both ends.
      side = right ? p.x - x0 + margin : x1 + margin - p.x,
      near = p.z - z0 + margin,
      far = z1 + margin - p.z,
      least = Math.min(side, near, far);
    // The rooms and the halls behind the walls have nothing to do with it.
    if (least <= 0 || p.x > WALL || Math.abs(p.z) > END) continue;
    if (least === side) p.x += right ? -side : side;
    else if (least === near) p.z -= near;
    else p.z += far;
    moved = true;
  }
  return moved;
}

/** The way for somebody who wants to go by `dx`, `dz`: straight to the free corner of what is ahead, then along it. */
export function detour(p: Spot, dx: number, dz: number, margin = AROUND.others): [dx: number, dz: number] {
  const along = Math.sign(dz) || 1;
  for (const { x0, x1, z0, z1 } of blocks) {
    const right = x1 === WALL,
      edge = right ? x0 - margin : x1 + margin,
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
