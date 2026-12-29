// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A body that nobody holds up any more. Fourteen parts with weight hang together at their
// joints, the muscles let go, and the floor, the walls and the fallen stop what comes down.
// The method is extended position based dynamics: small steps that move the parts back to
// where joints and floor allow them, and read the speeds from what is left of the movement.
import { Quaternion, Vector3 } from 'three';

type Triple = readonly [x: number, y: number, z: number];
export interface Joint {
  bone: string;
  /** The part it hangs on. */
  on: number;
  mass: number;
  /** Middle and half width of the turn a joint allows, about each axis, for the left side. */
  middle: Triple;
  range: Triple;
  /** Newton metres a radian with which living muscles keep a pose, and how much longer than a leg they do. */
  hold: number;
  lasts: number;
  side?: number;
}
const joint = (bone: string, on: number, mass: number, middle: Triple, range: Triple, hold: number, lasts: number): Joint =>
  ({ bone, on, mass, middle, range, hold, lasts });
// The part called neck carries the head and the jaw, and a forearm carries its hand.
const trunk = [
  joint('hips', -1, 12, [0, 0, 0], [0, 0, 0], 0, 1),
  joint('waist', 0, 10, [0.2, 0, 0], [0.5, 0.32, 0.3], 260, 2),
  joint('chest', 1, 20, [0.12, 0, 0], [0.36, 0.28, 0.24], 260, 2),
  joint('neck', 2, 5.5, [-0.05, 0, 0], [0.68, 0.7, 0.42], 24, 1.4),
];
const limb = (side: 'L' | 'R', first: number) => [
  joint('arm' + side, 2, 2.4, [-0.8, 0, 0.7], [1.7, 0.9, 1], 34, 2.4),
  joint('fore' + side, first, 2, [-1.15, 0, 0], [1.13, 0.7, 0.25], 15, 2.4),
  joint('thigh' + side, 0, 8.5, [-0.85, 0, 0.22], [1.15, 0.45, 0.42], 230, 1),
  joint('calf' + side, first + 2, 3.9, [1.2, 0, 0], [1.18, 0.07, 0.07], 190, 0.8),
  joint('foot' + side, first + 3, 1.2, [0.25, 0, 0], [0.6, 0.25, 0.25], 40, 1),
];
const joints = [...trunk, ...limb('L', 4), ...limb('R', 9)];
export const partNames = joints.map(({ bone }) => bone);
const mirrored = (i: number) => (i >= 9 ? -1 : 1);

const GRAVITY = -9.81,
  STEP = 1 / 400,
  /** How fast something that is stuck in something else may come out. */
  RISE = 0.45,
  /** Friction. The floor is wet, so the feet slide away. */
  GRIP = 0.3;

export interface Ball {
  x: number;
  y: number;
  z: number;
  r: number;
}
/** Everything with n · p < d is solid. */
export interface Wall {
  n: Vector3;
  d: number;
}
/** A piece of wall that stands on the floor: solid between these distances along two level directions. */
export interface Block {
  u: Vector3;
  v: Vector3;
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}
interface Shape {
  /** Where the joint is, seen from the part it hangs on. */
  anchor: Vector3;
  /** Middle of the weight, seen from the joint. */
  centre: Vector3;
  /** The points that touch a flat floor first, and round shapes for everything else. Seen from the middle. */
  points: Vector3[];
  balls: { at: Vector3; r: number }[];
  reach: number;
  /** One over the inertia about each axis. */
  ease: Vector3;
}
export type Build = Shape[];

/** Weigh and measure the parts. `skin` lists the points of the surface that move with each of them, seen from its joint. */
export function measure(anchors: Vector3[], skin: Vector3[][], bones = joints): Build {
  const ways: Vector3[] = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1])
    if ([1, 3].includes(Math.abs(x) + Math.abs(y) + Math.abs(z))) ways.push(new Vector3(x, y, z).normalize());
  return bones.map(({ mass }, i) => {
    const low = new Vector3(Infinity, Infinity, Infinity),
      high = low.clone().negate();
    for (const p of skin[i]!) {
      low.min(p);
      high.max(p);
    }
    const centre = low.clone().add(high).multiplyScalar(0.5),
      half = high.clone().sub(low).multiplyScalar(0.5);
    const points = [...new Set(ways.map((way) => {
      let best = skin[i]![0]!;
      for (const p of skin[i]!) if (p.dot(way) > best.dot(way)) best = p;
      return best;
    }))].map((p) => p.clone().sub(centre));
    // A row of two balls along the longest side, or a single one.
    const sizes = half.toArray(),
      long = sizes.indexOf(Math.max(...sizes)),
      r = 0.46 * (sizes[(long + 1) % 3]! + sizes[(long + 2) % 3]!),
      apart = sizes[long]! - r,
      along = new Vector3().setComponent(long, apart);
    const balls = apart > 0.3 * r ? [{ at: along, r }, { at: along.clone().negate(), r }] : [{ at: new Vector3(), r }];
    // Nothing turns as easily as its thin axis would let it. That would only shake.
    const turn = (a: number, b: number) => 3 / (mass * Math.max(a * a + b * b, 0.008));
    return {
      anchor: anchors[i]!.clone(), centre, points, balls,
      reach: Math.max(...points.map((p) => p.length())),
      ease: new Vector3(turn(half.y, half.z), turn(half.x, half.z), turn(half.x, half.y)),
    };
  });
}

interface Part extends Shape {
  x: Vector3;
  q: Quaternion;
  v: Vector3;
  w: Vector3;
  wasX: Vector3;
  wasQ: Quaternion;
  light: number;
}
export interface Shot {
  /** Where the bullet meets the body, and its push in newton seconds. */
  at: Vector3;
  way: Vector3;
  head: boolean;
}

const a1 = new Vector3(), a2 = new Vector3(), a3 = new Vector3(), a4 = new Vector3(), a5 = new Vector3(),
  r1 = new Vector3(), r2 = new Vector3(), n = new Vector3(), move = new Vector3(), bend = new Vector3(), facing = new Vector3(),
  q1 = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion();
const up = new Vector3(0, 1, 0);

/** The rotation as a vector: its axis times its angle. */
function log(q: Quaternion, out: Vector3) {
  const sign = q.w < 0 ? -1 : 1,
    size = Math.hypot(q.x, q.y, q.z);
  return out.set(q.x, q.y, q.z).multiplyScalar(size < 1e-6 ? 2 * sign : (2 * sign * Math.atan2(size, q.w * sign)) / size);
}
function exp(v: Vector3, out: Quaternion) {
  const angle = v.length();
  return angle < 1e-7 ? out.identity() : out.setFromAxisAngle(a5.copy(v).divideScalar(angle), angle);
}
/** What a part answers to a push that turns it, in place. */
const yieldTo = (part: Part, v: Vector3) =>
  v.applyQuaternion(q3.copy(part.q).conjugate()).multiply(part.ease).applyQuaternion(part.q);
function rotate(part: Part, by: Vector3) {
  const { x, y, z, w } = part.q;
  part.q.set(
    x + 0.5 * (by.x * w + by.y * z - by.z * y),
    y + 0.5 * (by.y * w + by.z * x - by.x * z),
    z + 0.5 * (by.z * w + by.x * y - by.y * x),
    w - 0.5 * (by.x * x + by.y * y + by.z * z),
  ).normalize();
}
/** How easily a part gives way along `way` when it is pushed at `r`. */
function give(part: Part, r: Vector3, way: Vector3) {
  a1.crossVectors(r, way);
  return part.light + a1.dot(yieldTo(part, a2.copy(a1)));
}
function push(part: Part, r: Vector3, by: Vector3, sign: number) {
  part.x.addScaledVector(by, sign * part.light);
  rotate(part, yieldTo(part, a1.crossVectors(r, by).multiplyScalar(sign)));
}
/** Turn two parts against each other by `by`. The softer the joint, the less of it happens now. */
function twist(a: Part, b: Part, by: Vector3, stiffness: number) {
  const angle = by.length();
  if (angle < 1e-6) return;
  n.copy(by).divideScalar(angle);
  const ease = n.dot(yieldTo(a, a1.copy(n))) + n.dot(yieldTo(b, a2.copy(n))),
    amount = angle / (ease + 1 / (stiffness * STEP * STEP));
  rotate(a, yieldTo(a, a1.copy(n).multiplyScalar(-amount)));
  rotate(b, yieldTo(b, a1.copy(n).multiplyScalar(amount)));
}
/** Something solid pushes a part out along `way` at `r`, and holds it there by friction. */
function touch(part: Part, r: Vector3, way: Vector3, depth: number) {
  // How this spot has moved during the step.
  move.copy(r).applyQuaternion(q1.copy(part.q).conjugate()).applyQuaternion(part.wasQ)
    .add(part.wasX).sub(part.x).sub(r).negate();
  const into = -move.dot(way),
    out = Math.min(depth, Math.max(0, into) + RISE * STEP) / give(part, r, way);
  push(part, r, a3.copy(way).multiplyScalar(out), 1);
  move.addScaledVector(way, into);
  const slip = move.length();
  if (slip < 1e-8) return;
  move.divideScalar(slip);
  push(part, r, a3.copy(move).multiplyScalar(Math.min(slip / give(part, r, move), GRIP * out)), -1);
}

/** Pairs of parts that would otherwise pass through each other: the legs, and the forearms with the trunk and the thighs. */
const strangers: [number, number][] = [[6, 11], [7, 12], [8, 13], [7, 13], [8, 12], [7, 11], [6, 12],
  ...[5, 10].flatMap((arm) => [0, 1, 2, 6, 11].map((other): [number, number] => [arm, other])), [5, 10]];

export interface Anatomy {
  joints: Joint[];
  strangers: [number, number][];
  head: number;
  chest: number;
  heavy: number[];
}
const human: Anatomy = { joints, strangers, head: 3, chest: 2, heavy: [0, 1, 2, 3, 6, 11] };

/**
 * Let a body fall. `turns` holds how each part is turned against the one before it, and `hips`
 * where the joint of the first one is, all seen by the body itself.
 */
export function ragdoll(
  build: Build,
  hips: Vector3,
  turns: Quaternion[],
  speed: Vector3,
  shot: Shot,
  walls: Wall[],
  /** Seconds in which the legs lose their strength. */
  fade: number,
  /** From -1 to 1: which leg gives way first, the right or the left. */
  uneven: number,
  blocks: Block[] = [],
  anatomy: Anatomy = human,
) {
  const { joints, strangers, head, chest } = anatomy;
  const starts = turns.map((q) => q.clone());
  const middles = joints.map(({ middle: [x, y, z] }, i) => exp(a1.set(x, y * mirrored(i), z * mirrored(i)), new Quaternion()));
  const parts: Part[] = [];
  build.forEach((shape, i) => {
    const before = parts[joints[i]!.on],
      q = before ? before.q.clone().multiply(turns[i]!) : turns[i]!.clone();
    const x = shape.centre.clone().applyQuaternion(q);
    if (before) x.add(a1.copy(shape.anchor).sub(before.centre).applyQuaternion(before.q)).add(before.x);
    else x.add(hips);
    parts.push({ ...shape, x, q, v: speed.clone(), w: new Vector3(), wasX: x.clone(), wasQ: q.clone(), light: 1 / joints[i]!.mass });
  });
  // The bullet hits the nearest part.
  {
    let hit = parts[head]!;
    if (!shot.head) for (const part of parts) if (part !== hit && part.x.distanceTo(shot.at) < hit.x.distanceTo(shot.at)) hit = part;
    if (!shot.head && hit === parts[head]) hit = parts[chest]!;
    r1.copy(shot.at).sub(hit.x).clampLength(0, hit.reach * 0.7);
    hit.v.addScaledVector(shot.way, hit.light);
    hit.w.add(yieldTo(hit, a1.crossVectors(r1, shot.way)));
  }
  // The trunk and the thighs are heard when they hit the floor.
  const heavy = anatomy.heavy.map((i) => parts[i]!);
  let age = 0,
    owed = 0,
    quiet = 0,
    struck = false;

  /** What each part could run into before the next frame. */
  let close: Ball[][] = [];
  function substep() {
    for (const part of parts) {
      part.wasX.copy(part.x);
      part.wasQ.copy(part.q);
      part.v.y += GRAVITY * STEP;
      part.x.addScaledVector(part.v, STEP);
      rotate(part, a1.copy(part.w).multiplyScalar(STEP));
    }
    for (let i = 1; i < parts.length; i++) {
      const b = parts[i]!,
        a = parts[joints[i]!.on]!,
        { range, hold, lasts } = joints[i]!,
        side = joints[i]!.side ?? (i > 5 && i !== 9 && i !== 10 ? mirrored(i) : 0),
        last = 1 - 0.7 * uneven * side;
      // Muscles pull back to the last pose of the living, weaker with every moment.
      const strength = hold * Math.exp(-age / (fade * lasts * last)) + 0.35;
      q1.copy(a.q).conjugate().multiply(b.q);
      log(q2.copy(starts[i]!).multiply(q3.copy(q1).conjugate()), bend).applyQuaternion(a.q);
      twist(a, b, bend, strength);
      // A joint ends where its bones and sinews do.
      q1.copy(a.q).conjugate().multiply(b.q);
      log(q2.copy(middles[i]!).conjugate().multiply(q1), a4);
      const { x, y, z } = a4;
      a4.set(
        Math.max(-range[0], Math.min(range[0], x)),
        Math.max(-range[1], Math.min(range[1], y)),
        Math.max(-range[2], Math.min(range[2], z)),
      );
      if (a4.x !== x || a4.y !== y || a4.z !== z) {
        exp(a4, q2).premultiply(middles[i]!).multiply(q1.conjugate());
        twist(a, b, log(q2, bend).applyQuaternion(a.q), 900);
      }
      // Both ends of the joint meet again.
      r1.copy(b.anchor).sub(a.centre).applyQuaternion(a.q);
      r2.copy(b.centre).negate().applyQuaternion(b.q);
      a4.copy(b.x).add(r2).sub(a.x).sub(r1);
      const gap = a4.length();
      if (gap < 1e-7) continue;
      a4.divideScalar(gap);
      const amount = gap / (give(a, r1, a4) + give(b, r2, a4));
      a4.multiplyScalar(amount);
      push(a, r1, a4, 1);
      push(b, r2, a4, -1);
    }
    for (const [i, j] of strangers) {
      const a = parts[i]!, b = parts[j]!;
      if (a.x.distanceToSquared(b.x) > (a.reach + b.reach) ** 2) continue;
      for (const one of a.balls) for (const two of b.balls) {
        r1.copy(one.at).applyQuaternion(a.q);
        r2.copy(two.at).applyQuaternion(b.q);
        a4.copy(b.x).add(r2).sub(a.x).sub(r1);
        const far = a4.length(), depth = 0.85 * (one.r + two.r) - far;
        if (depth <= 0 || far < 1e-5) continue;
        a4.divideScalar(far);
        const amount = Math.min(depth, 3 * RISE * STEP) / (give(a, r1, a4) + give(b, r2, a4));
        a4.multiplyScalar(amount);
        push(a, r1, a4, -1);
        push(b, r2, a4, 1);
      }
    }
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]!;
      for (const { n: way, d } of walls) {
        let above = way.dot(part.x) - d;
        if (above > part.reach) continue;
        // Turn the wall once instead of every point, until the part itself turns.
        facing.copy(way).applyQuaternion(q2.copy(part.q).conjugate());
        for (const point of part.points) {
          const depth = -above - facing.dot(point);
          if (depth <= 0) continue;
          if (way.y === 1 && !struck && part.v.y < -0.8 && heavy.includes(part)) struck = true;
          touch(part, r1.copy(point).applyQuaternion(part.q), way, depth);
          above = way.dot(part.x) - d;
          facing.copy(way).applyQuaternion(q2.copy(part.q).conjugate());
        }
      }
      for (const { u, v, u0, u1, v0, v1 } of blocks) {
        const { reach } = part,
          atU = u.dot(part.x),
          atV = v.dot(part.x);
        if (atU + reach < u0 || atU - reach > u1 || atV + reach < v0 || atV - reach > v1) continue;
        for (const point of part.points) {
          r1.copy(point).applyQuaternion(part.q);
          a4.copy(part.x).add(r1);
          const pu = u.dot(a4),
            pv = v.dot(a4),
            depth = Math.min(pu - u0, u1 - pu, pv - v0, v1 - pv);
          if (depth <= 0) continue;
          // Out through the nearest side.
          if (depth === pu - u0) a4.copy(u).negate();
          else if (depth === u1 - pu) a4.copy(u);
          else if (depth === pv - v0) a4.copy(v).negate();
          else a4.copy(v);
          touch(part, r1, a4, depth);
        }
      }
      for (const other of close[i]!) {
        const dx = part.x.x - other.x, dy = part.x.y - other.y, dz = part.x.z - other.z;
        if (dx * dx + dy * dy + dz * dz > (part.reach + other.r) ** 2) continue;
        for (const { at, r } of part.balls) {
          r1.copy(at).applyQuaternion(part.q);
          a4.set(dx + r1.x, dy + r1.y, dz + r1.z);
          const far = a4.length(), depth = r + other.r - far;
          if (depth <= 0) continue;
          if (far > 1e-4) a4.divideScalar(far);
          else a4.copy(up);
          touch(part, r1.addScaledVector(a4, -r), a4, depth);
        }
      }
    }
    // Flesh is no spring: it takes the swing out of every joint, and more of it once all is over.
    const rest = Math.max(0, age - 1) * 7,
      calm = Math.exp(-STEP * (0.15 + rest)),
      stiff = 1 - Math.exp(-STEP * (16 + rest * 4));
    for (const part of parts) {
      part.v.copy(part.x).sub(part.wasX).multiplyScalar(calm / STEP);
      log(q1.copy(part.q).multiply(q2.copy(part.wasQ).conjugate()), part.w).multiplyScalar(calm / STEP);
    }
    for (let i = 1; i < parts.length; i++) {
      const b = parts[i]!, a = parts[joints[i]!.on]!;
      a4.copy(b.w).sub(a.w);
      const size = a4.length();
      if (size < 1e-5) continue;
      n.copy(a4).divideScalar(size);
      a4.multiplyScalar(stiff / (n.dot(yieldTo(a, a1.copy(n))) + n.dot(yieldTo(b, a2.copy(n)))));
      a.w.add(yieldTo(a, a1.copy(a4)));
      b.w.sub(yieldTo(b, a1.copy(a4)));
    }
    age += STEP;
  }

  return {
    parts,
    /** Go on by `dt` seconds. The others are bodies on the floor. Says whether the knees or the trunk have just hit the floor. */
    step(dt: number, others: Ball[] = []) {
      const before = struck;
      owed += Math.min(dt, 0.065);
      close = parts.map(({ x, v, reach }) => {
        const far = reach + (v.length() + 1) * owed;
        return others.filter((other) => (x.x - other.x) ** 2 + (x.y - other.y) ** 2 + (x.z - other.z) ** 2 < (far + other.r) ** 2);
      });
      for (; owed >= STEP; owed -= STEP) substep();
      let most = 0;
      for (const { v, w } of parts) most = Math.max(most, v.lengthSq() + 0.02 * w.lengthSq());
      quiet = most < 0.012 ? quiet + dt : 0;
      return struck && !before;
    },
    get still() {
      return (quiet > 0.15 && age > 0.6) || age > 3.2;
    },
    /** Where the joint of the hips is now. */
    hips: (out: Vector3) => out.copy(parts[0]!.centre).negate().applyQuaternion(parts[0]!.q).add(parts[0]!.x),
    /** How a part is turned against the one before it. */
    turn(i: number, out: Quaternion) {
      const { q } = parts[i]!, before = parts[joints[i]!.on];
      return before ? out.copy(before.q).conjugate().multiply(q) : out.copy(q);
    },
  };
}
export type Ragdoll = ReturnType<typeof ragdoll>;
