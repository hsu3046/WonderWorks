// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The plan of the ward: a corridor with a wide gate at each end and an open room behind every
// doorway on the right. The player stays in the corridor. Everybody else comes out of the hall
// behind a gate or out of a room, and starts where nobody can see it.

interface Spot {
  x: number;
  z: number;
}
export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** Where the end walls stand, and the face of the long wall towards the corridor and the rooms. */
export const END = 23.9,
  WALL = 2.5,
  BEHIND = 2.7;
export const DOOR = { half: 0.65, height: 2.6 },
  GATE = { half: 1.45, height: 2.95 };
/** The middle of each doorway along the corridor. */
export const doors = Array.from({ length: 11 }, (_, i) => i * 4.1 - 22.12);
/** How far the rooms go to the right, and the hall behind a gate to both sides and back. */
export const ROOM = 6.2,
  HALL = { side: 6.3, back: 28 };
/** The floor of a room, from wall to wall. */
export const roomAt = (door: number): Rect => ({
  x0: BEHIND,
  x1: ROOM,
  z0: Math.max(door - 1.98, -END),
  z1: door + 1.98,
});

/** Everything that stands from the floor to the ceiling, seen from above. */
export const solid: Rect[] = [];
{
  // The long wall is what the doorways leave of it.
  let from = -END - 0.2;
  for (const door of doors) {
    solid.push({ x0: WALL, x1: BEHIND, z0: from, z1: door - DOOR.half });
    from = door + DOOR.half;
  }
  solid.push({ x0: WALL, x1: BEHIND, z0: from, z1: END + 0.2 });
  for (const door of doors) solid.push({ x0: BEHIND, x1: ROOM, z0: roomAt(door).z1, z1: door + 2.12 });
  for (const end of [-1, 1])
    for (const side of [-1, 1]) {
      const [x0, x1] = [side * GATE.half, side * HALL.side].sort((a, b) => a - b),
        [z0, z1] = [end * END, end * (END + 0.2)].sort((a, b) => a - b);
      solid.push({ x0: x0!, x1: x1!, z0: z0!, z1: z1! });
    }
}
/** The long wall between two doorways. */
export const panels = solid.slice(0, doors.length + 1);

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
/** Half a pair of shoulders: how close to a wall somebody can stand. */
const BODY = 0.3;
const corridor: Rect = { x0: -2.13, x1: 2.13, z0: -22.6, z1: 22.6 };
/** Behind a gate and in a room there is only the floor that the furniture leaves free. */
const spaces: Rect[] = [
  ...[-1, 1].flatMap((end) => {
    const along = (a: number, b: number) => ({ z0: Math.min(end * a, end * b), z1: Math.max(end * a, end * b) });
    return [
      { x0: BODY - GATE.half, x1: GATE.half - BODY, ...along(22.4, 25.4) },
      { x0: BODY - HALL.side, x1: HALL.side - BODY, ...along(24.5, 27.5) },
    ];
  }),
  ...doors.flatMap((door) => {
    const { z0, z1 } = roomAt(door);
    return [
      { x0: 2, x1: 3.2, z0: door - DOOR.half + BODY, z1: door + DOOR.half - BODY },
      { x0: BEHIND + BODY, x1: 5, z0: z0 + BODY, z1: z1 - BODY },
    ];
  }),
];
const within = ({ x, z }: Spot, { x0, x1, z0, z1 }: Rect) => x >= x0 && x <= x1 && z >= z0 && z <= z1;

/** Put somebody who was pushed into a wall back on the nearest floor. Says whether that was needed. */
export function keepInside(p: Spot): boolean {
  if (within(p, corridor)) return false;
  let best = corridor,
    least = Infinity;
  for (const space of [corridor, ...spaces]) {
    if (within(p, space)) return false;
    const far = (p.x - clamp(p.x, space.x0, space.x1)) ** 2 + (p.z - clamp(p.z, space.z0, space.z1)) ** 2;
    if (far < least) {
      least = far;
      best = space;
    }
  }
  p.x = clamp(p.x, best.x0, best.x1);
  p.z = clamp(p.z, best.z0, best.z1);
  return true;
}

const nearest = (z: number) => doors.reduce((best, door) => (Math.abs(door - z) < Math.abs(best - z) ? door : best));
/** The next place to walk to for somebody who is not in the corridor yet. */
export function wayOut({ x, z }: Spot): Spot | undefined {
  // The last room reaches past the end of the corridor.
  if (Math.abs(z) > corridor.z1 && (x < 2 || Math.abs(z) > END)) {
    const end = Math.sign(z),
      gap = GATE.half - BODY;
    // First in front of the gate, then through it.
    return Math.abs(x) > gap ? { x: clamp(x, -0.8, 0.8), z: end * 25 } : { x: clamp(x, -1, 1), z: end * 22 };
  }
  if (x <= corridor.x1) return undefined;
  const door = nearest(z);
  return Math.abs(z - door) > DOOR.half - BODY
    ? { x: BEHIND + BODY + 0.1, z: clamp(z, door - 0.2, door + 0.2) }
    : { x: 1.8, z: clamp(z, door - 0.3, door + 0.3) };
}

/** Whether somebody in the corridor can see any part of a body that stands at `p`. */
export function visible(eye: Spot, p: Spot): boolean {
  const past = (wall: number, from: number, to: number) => (wall - from) / (to - from),
    // Half a body, and a little more where it is seen past the edge of a wall.
    shoulder = 0.55;
  if (Math.abs(p.z) > END) {
    const t = past(Math.sign(p.z) * (END + 0.1), eye.z, p.z);
    return Math.abs(eye.x + (p.x - eye.x) * t) < GATE.half + shoulder;
  }
  if (p.x <= WALL) return true;
  const t = past((WALL + BEHIND) / 2, eye.x, p.x);
  return Math.abs(eye.z + (p.z - eye.z) * t - nearest(p.z)) < DOOR.half + shoulder;
}

/** A place in the hall behind a gate, or in a room, that nobody in the corridor sees from `eye`. */
export function hidden(eye: Spot, from: { end: number } | { door: number }, rng: () => number): Spot {
  let p: Spot = { x: 0, z: 0 };
  for (let i = 0; i < 24; i++) {
    if ('end' in from) p = { x: (rng() < 0.5 ? -1 : 1) * (2.4 + 2.2 * rng()), z: from.end * (24.9 + 1.8 * rng()) };
    else {
      const { z0, z1 } = roomAt(from.door);
      p = { x: 3.1 + 1.5 * rng(), z: z0 + BODY + rng() * (z1 - z0 - 2 * BODY) };
    }
    if (!visible(eye, p)) return p;
  }
  // The corner beside the doorway, on the side of whoever looks in.
  if ('door' in from) {
    const { z0, z1 } = roomAt(from.door);
    return { x: 3.05, z: eye.z < from.door ? z0 + BODY : z1 - BODY };
  }
  return { x: Math.sign(p.x) * 5.8, z: from.end * 24.9 };
}

/** Nobody comes in nearer to the player than this. */
export const CLOSE = 5.5;
/** The end that a wave comes from: the one the player looks at, unless it is too close or too far away. */
export function gateFor(eye: Spot & { angle: number }): number {
  const facing = Math.cos(eye.angle) > 0 ? -1 : 1,
    away = (end: number) => Math.abs(end * END - eye.z);
  if (away(facing) < CLOSE) return -facing;
  return away(facing) > 30 && away(-facing) > CLOSE ? -facing : facing;
}
/** The rooms that somebody can come out of without standing right beside the player. */
export const roomsFor = (eye: Spot): number[] => {
  const fair = doors.filter((door) => Math.abs(door - eye.z) > CLOSE && Math.abs(door - eye.z) < 15);
  return fair.length ? fair : doors.filter((door) => Math.abs(door - eye.z) > CLOSE);
};
