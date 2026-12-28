// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The plan of the ward: a corridor with a wide gate at each end. On its right are rooms to search
// and, between them, passages to a service corridor at the back. The infected come out of the halls
// behind the gates and through the swing doors at the end of a passage. Nobody starts in a room.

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
// The sill projects farther into the corridor than either the masonry or the frame.
export const sill = { x: -2.51, width: 0.41, thickness: 0.12, tilt: -0.05 } as const;
const inside = sill.x + (sill.width * Math.cos(sill.tilt) + sill.thickness * Math.abs(Math.sin(sill.tilt))) / 2;
// Leave room for the widest arm swing on the move and the skin outside the falling body's joints.
export const WINDOW_SIDE = { player: inside + 0.28, walking: inside + 0.81, falling: inside + 0.08 } as const;
export const DOOR = { half: 0.65, height: 2.6 },
  GATE = { half: 1.45, height: 2.95 },
  /** The mouth of a passage, half its width inside, and the swing doors at its end. */
  WAY = { half: 0.9, inside: 1.25 },
  FLAP = { half: 0.74, height: 2.25 };
/** The middle of each doorway along the corridor. */
export const doors = Array.from({ length: 11 }, (_, i) => i * 4.1 - 22.12);
/** The doorways that lead into a passage. All others lead into a room. */
export const ways = [1, 3, 5, 8, 10].map((i) => doors[i]!);
/** Half the width of a doorway. */
export const halfOf = (door: number) => (ways.includes(door) ? WAY.half : DOOR.half);
/** How far the rooms go to the right, the service corridor behind them, and the hall behind a gate to both sides and back. */
export const ROOM = 7.4,
  BACK = 9.4,
  HALL = { side: 6.3, back: 28 };
const PARTITION = 0.14,
  BACKWALL = 0.16;

/** A room or a passage: its floor from wall to wall, and its doorways. */
export interface Space extends Rect {
  doors: number[];
  way: boolean;
}
export const spaces: Space[] = [];
{
  // A passage is narrow. The rooms take what it leaves, and two doorways in a row share one large room.
  let from = -END,
    waiting: number[] = [];
  for (const door of doors) {
    if (!ways.includes(door)) {
      waiting.push(door);
      continue;
    }
    const z0 = door - WAY.inside,
      z1 = door + WAY.inside;
    if (waiting.length) spaces.push({ x0: BEHIND, x1: ROOM, z0: from, z1: z0 - PARTITION, doors: waiting, way: false });
    spaces.push({ x0: BEHIND, x1: ROOM, z0, z1, doors: [door], way: true });
    from = z1 + PARTITION;
    waiting = [];
  }
}
/** The rooms that the player can search. */
export const rooms = spaces.filter(({ way }) => !way);

/** Everything that stands from the floor to the ceiling, seen from above. */
export const solid: Rect[] = [];
{
  // The long wall is what the doorways leave of it.
  let from = -END - 0.2;
  for (const door of doors) {
    solid.push({ x0: WALL, x1: BEHIND, z0: from, z1: door - halfOf(door) });
    from = door + halfOf(door);
  }
  solid.push({ x0: WALL, x1: BEHIND, z0: from, z1: END + 0.2 });
}
/** The long wall between two doorways. */
export const panels = solid.slice();
/** What parts the rooms from each other and from the service corridor behind them. */
export const partitions: Rect[] = spaces.map(({ z1 }) => ({ x0: BEHIND, x1: ROOM, z0: z1, z1: z1 + PARTITION }));
{
  // The first room ends at the wall with the gate, which is not as wide as the room is deep.
  partitions.push({ x0: HALL.side - 0.1, x1: ROOM, z0: -END - 0.2, z1: -END });
  let from = -END - 0.2;
  for (const door of ways) {
    partitions.push({ x0: ROOM, x1: ROOM + BACKWALL, z0: from, z1: door - FLAP.half });
    from = door + FLAP.half;
  }
  partitions.push({ x0: ROOM, x1: ROOM + BACKWALL, z0: from, z1: spaces.at(-1)!.z1 + PARTITION });
}
solid.push(...partitions);
for (const end of [-1, 1])
  for (const side of [-1, 1]) {
    const [x0, x1] = [side * GATE.half, side * HALL.side].sort((a, b) => a - b),
      [z0, z1] = [end * END, end * (END + 0.2)].sort((a, b) => a - b);
    solid.push({ x0: x0!, x1: x1!, z0: z0!, z1: z1! });
  }

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
/** Half a pair of shoulders: how close to a wall somebody can stand. */
const BODY = 0.3;
const corridor: Rect = { x0: WINDOW_SIDE.walking, x1: 2.13, z0: -22.6, z1: 22.6 };
const inset = ({ x0, x1, z0, z1 }: Rect): Rect => ({ x0: x0 + BODY, x1: x1 - BODY, z0: z0 + BODY, z1: z1 - BODY });
const mouths = doors.map((door): Rect => ({ x0: 2, x1: 3.2, z0: door - halfOf(door) + BODY, z1: door + halfOf(door) - BODY }));
/** The floor on which the infected walk. The furniture on it is another matter. */
const floor: Rect[] = [
  corridor,
  ...[-1, 1].flatMap((end) => {
    const along = (a: number, b: number) => ({ z0: Math.min(end * a, end * b), z1: Math.max(end * a, end * b) });
    return [
      { x0: BODY - GATE.half, x1: GATE.half - BODY, ...along(22.4, 25.4) },
      { x0: BODY - HALL.side, x1: HALL.side - BODY, ...along(24.5, 26.7) },
    ];
  }),
  ...mouths,
  ...spaces.map(inset),
  // Through the swing doors, and a stretch of the service corridor behind them.
  ...ways.flatMap((door) => [
    { x0: ROOM - 0.5, x1: ROOM + 0.7, z0: door - FLAP.half + BODY, z1: door + FLAP.half - BODY },
    { x0: ROOM + BACKWALL + BODY, x1: BACK - BODY, z0: door - 2.05, z1: door + 2.05 },
  ]),
];
/** Where the player can go: the corridor between the gates, every room, and a passage up to the swing of its doors. */
const open: Rect[] = [
  { x0: WINDOW_SIDE.player, x1: 2.22, z0: -22.3, z1: 22.3 },
  ...mouths,
  ...spaces.map((space) => (space.way ? { ...inset(space), x1: ROOM - 0.8 } : inset(space))),
];
const within = ({ x, z }: Spot, { x0, x1, z0, z1 }: Rect) => x >= x0 && x <= x1 && z >= z0 && z <= z1;

/** Whether a straight line between two places meets no wall. */
export function clear(a: Spot, b: Spot): boolean {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  return !solid.some(({ x0, x1, z0, z1 }) => {
    let from = 0,
      to = 1;
    for (const [at, way, low, high] of [[a.x, dx, x0, x1], [a.z, dz, z0, z1]] as const) {
      if (Math.abs(way) < 1e-9) {
        if (at <= low || at >= high) return false;
        continue;
      }
      const t0 = (low - at) / way,
        t1 = (high - at) / way;
      from = Math.max(from, Math.min(t0, t1));
      to = Math.min(to, Math.max(t0, t1));
    }
    return from < to;
  });
}

/** Put somebody back on the nearest of these floors. A push never carries anybody through a wall. */
function settle(p: Spot, was: Spot | undefined, floors: Rect[]): boolean {
  if (floors.some((one) => within(p, one))) {
    if (!was || Math.hypot(p.x - was.x, p.z - was.z) < 0.3 || clear(was, p)) return false;
    p.x = was.x;
    p.z = was.z;
    return true;
  }
  let least = Infinity,
    x = p.x,
    z = p.z;
  for (const one of floors) {
    const there = { x: clamp(p.x, one.x0, one.x1), z: clamp(p.z, one.z0, one.z1) },
      far = (p.x - there.x) ** 2 + (p.z - there.z) ** 2;
    if (far >= least || (was && !clear(was, there))) continue;
    least = far;
    ({ x, z } = there);
  }
  p.x = x;
  p.z = z;
  return true;
}
/** Put one of the infected who was pushed into a wall back on the floor. Says whether that was needed. */
export const keepInside = (p: Spot, was?: Spot): boolean => settle(p, was, floor);
/** The same for the player. */
export const keepPlayer = (p: Spot, was?: Spot): boolean => settle(p, was, open);

/** The room or the passage that somebody is in, or -1 for the corridor and the halls at its ends. */
export function placeOf({ x, z }: Spot, edge = WALL): number {
  if (x <= edge || Math.abs(z) > END) return -1;
  return spaces.findIndex(({ z0, z1 }) => z > z0 - PARTITION / 2 && z <= z1 + PARTITION / 2);
}
const best = (all: number[], cost: (door: number) => number) => all.reduce((a, b) => (cost(b) < cost(a) ? b : a));

/** The next place to walk to on the way to `goal`, or undefined where nothing but furniture is in between. */
export function route(p: Spot, goal: Spot): (Spot & { along?: boolean }) | undefined {
  const { x, z } = p;
  // The first room reaches past the end of the corridor.
  if (Math.abs(z) > corridor.z1 && (x < 2 || Math.abs(z) > END)) {
    const end = Math.sign(z),
      gap = GATE.half - BODY;
    // First in front of the gate, then through it.
    return Math.abs(x) > gap ? { x: clamp(x, -0.8, 0.8), z: end * 25 } : { x: clamp(x, -1, 1), z: end * 22 };
  }
  // Only the service corridor is farther back than the rooms.
  if (x > ROOM - 0.5) {
    const door = best(ways, (one) => Math.abs(one - z)),
      gap = FLAP.half - BODY;
    if (x > ROOM || spaces[placeOf(p)]?.way)
      return x > ROOM && Math.abs(z - door) > gap ? { x: ROOM + 0.6, z: clamp(z, door - 0.2, door + 0.2) } : { x: ROOM - 0.8, z: clamp(z, door - 0.3, door + 0.3) };
  }
  const here = placeOf(p, corridor.x1),
    there = placeOf(goal);
  if (here === there) {
    // Come all the way through the doorway before turning to somebody beside it.
    if (here < 0 || x >= BEHIND + BODY || goal.x < BEHIND + BODY) return undefined;
    const door = best(spaces[here]!.doors, (one) => Math.abs(z - one)),
      gap = halfOf(door) - BODY - 0.05;
    return { x: 3.15, z: clamp(z, door - gap, door + gap) };
  }
  if (here >= 0) {
    const door = best(spaces[here]!.doors, (one) => Math.abs(z - one) + Math.abs(one - goal.z)),
      gap = halfOf(door) - BODY;
    return Math.abs(z - door) > gap
      ? { x: BEHIND + BODY + 0.1, z: clamp(z, door - gap + 0.15, door + gap - 0.15) }
      : { x: 1.8, z: clamp(z, door - gap + 0.05, door + gap - 0.05) };
  }
  const door = best(spaces[there]!.doors, (one) => Math.abs(z - one) + Math.hypot(goal.x - BEHIND, goal.z - one)),
    gap = halfOf(door) - BODY;
  return Math.abs(z - door) > gap ? { x: 1.6, z: clamp(z, door - gap + 0.1, door + gap - 0.1), along: true } : { x: 3.1, z };
}

/** The doorway that somebody is about to go through on the way to `goal`, if it is only a step or two away. */
export function doorwayOf(p: Spot, goal: Spot): number | undefined {
  if (Math.abs(p.z) > corridor.z1 || p.x > 4 || p.x < 0.9) return undefined;
  const here = placeOf(p, corridor.x1),
    there = placeOf(goal);
  // In the doorway itself it does not matter any more where somebody belongs.
  if (here === there && (here < 0 || p.x >= BEHIND + BODY)) return undefined;
  const door = best(doors, (one) => Math.abs(p.z - one));
  return Math.abs(p.z - door) < 1.5 && (here >= 0 || spaces[there]?.doors.includes(door)) ? door : undefined;
}

/** Allow for a shoulder peeking round the corner. A strike needs a clear path through the doorway. */
export function visible(eye: Spot, p: Spot, shoulder = 0.55): boolean {
  if (clear(eye, p)) return true;
  if (!shoulder) return false;
  const far = Math.hypot(p.x - eye.x, p.z - eye.z) || 1,
    x = ((p.z - eye.z) / far) * shoulder,
    z = ((eye.x - p.x) / far) * shoulder;
  return clear(eye, { x: p.x + x, z: p.z + z }) || clear(eye, { x: p.x - x, z: p.z - z });
}

/** A place in the hall behind a gate, or behind the swing doors of a passage, that nobody sees from `eye`. */
export function hidden(eye: Spot, from: { end: number; side?: number } | { door: number }, rng: () => number): Spot {
  let p: Spot = { x: 0, z: 0 };
  for (let i = 0; i < 24; i++) {
    const side = ('end' in from ? from.side : undefined) ?? (rng() < 0.5 ? -1 : 1);
    p =
      'end' in from
        ? { x: side * (2.4 + 2.2 * rng()), z: from.end * (24.9 + 1.8 * rng()) }
        : { x: ROOM + 0.6 + 0.9 * rng(), z: from.door + side * (1.05 + 0.9 * rng()) };
    if (!visible(eye, p) && Math.hypot(p.x - eye.x, p.z - eye.z) >= CLOSE) return p;
  }
  // As far to the side as it goes.
  if ('door' in from) return { x: ROOM + 0.6, z: from.door + (from.door > eye.z ? 2 : -2) };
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
/** The passages that somebody can come through without standing right beside the player. */
export const waysFor = (eye: Spot, needed = 1): number[] => {
  const away = (door: number) => Math.hypot(ROOM - eye.x, door - eye.z),
    // The swing doors are a few steps back, so the next passage but one is far enough.
    safe = ways.filter((door) => away(door) > 6.5 && Math.abs(door - eye.z) > 3),
    near = safe.filter((door) => Math.abs(door - eye.z) < 15);
  // At either end of the ward a large group may need the next passage beyond 15 m.
  return near.length >= needed ? near : safe.sort((a, b) => away(a) - away(b)).slice(0, needed);
};
