// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Aiming: what a shot meets, how finely the view turns and how a walk starts and stops.
import { Matrix3, Vector3, type Object3D } from 'three';
import type { Aim } from '../../shared/runtime/walk-keys';
import type { Sight } from './pose';

/** How the arrow keys turn the view. A tap moves less than a degree, and a held key turns right round. */
export const arrows: Aim = { tap: 0.0044, slow: 0.1, fast: 2.4, wait: 0.05, rise: 0.35, nod: 0.65 };

/** Where a head is right now, bowed or lifted, and its radius. */
export interface Skull {
  x: number;
  y: number;
  z: number;
  r: number;
  /** From room offsets to a unit ball, including the head's tilt and scale. */
  local?: Matrix3;
}

/** Fit the head once in bind space and follow the exact joint used for skinning. */
export function headShape(head: Object3D, centre: Vector3, radii: Vector3) {
  const unit = new Matrix3().set(1 / radii.x, 0, 0, 0, 1 / radii.y, 0, 0, 0, 1 / radii.z);
  const point = new Vector3();
  return (): Skull => {
    const { x, y, z } = head.localToWorld(point.copy(centre));
    const local = new Matrix3().setFromMatrix4(head.matrixWorld).invert().premultiply(unit);
    return { x, y, z, r: radii.y, local };
  };
}

/** A bullet or pellet always removes one point. A head hit is lethal at any range. */
export function takeHit(target: { hp: number }, head: boolean): boolean {
  target.hp = head ? 0 : Math.max(0, target.hp - 1);
  return target.hp === 0;
}

/** Broad torsos or exceptionally tall figures take one more body shot. */
export function bodyHits(width: number, height: number): 2 | 3 {
  return width >= 0.34 || height >= 1.86 ? 3 : 2;
}

export interface Target {
  x: number;
  z: number;
  /** Upper limit of the body below the head. */
  top: number;
  skull?: Skull;
  /** A hound presents a long flank and lifts its chest and front legs when biting. */
  canine?: readonly Skull[];
}
/** How far ahead of the eye a target is, how far to the side of the line of sight, and how high that line is there. */
function along(sight: Sight, target: Target): [ahead: number, aside: number, height: number] {
  const dx = target.x - sight.x,
    dz = target.z - sight.z,
    ahead = -Math.sin(sight.angle) * dx - Math.cos(sight.angle) * dz;
  return [
    ahead,
    Math.abs(Math.cos(sight.angle) * dx - Math.sin(sight.angle) * dz),
    sight.height + ahead * Math.tan(sight.pitch),
  ];
}
const offset = new Vector3(), direction = new Vector3();
/** Horizontal distance to the entry point, so a wall or a nearer body can stop the shot. */
function entry(sight: Sight, { x, y, z, r, local }: Skull): number {
  offset.set(x - sight.x, y - sight.height, z - sight.z);
  direction.set(-Math.sin(sight.angle), Math.tan(sight.pitch), -Math.cos(sight.angle));
  if (local) {
    offset.applyMatrix3(local);
    direction.applyMatrix3(local);
    r = 1;
  }
  const a = direction.lengthSq(), b = offset.dot(direction),
    discriminant = b * b - a * (offset.lengthSq() - r * r);
  if (b <= 0 || discriminant < 0) return Infinity;
  return Math.max(0, (b - Math.sqrt(discriminant)) / a);
}
/** A side-on hound presents a much wider target. Check the chest and haunches
 * separately so a shot above the spine or underneath the belly can pass by. */
function dogHit(sight: Sight, target: Target, reach: number) {
  let hit: { ahead: number; head: boolean } | undefined;
  function check(part: Skull, head: boolean) {
    const ahead = entry(sight, part);
    if (ahead < reach) {
      hit = { ahead, head };
      reach = ahead;
    }
  }
  if (target.skull) check(target.skull, true);
  for (const part of target.canine!) check(part, false);
  return hit;
}

/** The nearest target that a shot meets within `reach` metres, and whether it meets the head. */
export function firstHit<Id>(
  sight: Sight,
  targets: Iterable<[Id, Target]>,
  reach: number,
): { id: Id; head: boolean } | undefined {
  let best: { id: Id; head: boolean } | undefined;
  for (const [id, target] of targets) {
    if (target.canine !== undefined) {
      const hit = dogHit(sight, target, reach);
      if (hit) {
        best = { id, head: hit.head };
        reach = hit.ahead;
      }
      continue;
    }
    const [ahead, aside, height] = along(sight, target);
    const face = target.skull ? entry(sight, target.skull) : Infinity;
    if (face < reach) {
      best = { id, head: true };
      reach = face;
    } else if (ahead > 0 && ahead < reach && height > 0 && height < target.top && aside < 0.39 + 0.016 * ahead) {
      best = { id, head: false };
      reach = ahead;
    }
  }
  return best;
}
/** How squarely the reticle covers a body that the player sees: 1 in its middle and 0 beside it. */
export function cover(sight: Sight, targets: Iterable<Target>, reach = 24): number {
  let most = 0;
  for (const target of targets) {
    const [ahead, aside, height] = along(sight, target);
    if (target.canine !== undefined) {
      if (dogHit(sight, target, reach)) most = 1;
      continue;
    }
    if (target.skull && entry(sight, target.skull) < reach) return 1;
    if (ahead > 0.4 && ahead < reach && height > 0 && height < target.top) most = Math.max(most, 1 - aside / 0.36);
  }
  return most;
}

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/**
 * The part of a turn that is left while the reticle passes over a body. It only slows a slow
 * turn. It never turns the view by itself, and a quick turn passes everybody as if nobody was there.
 */
export const friction = (covered: number, speed: number): number =>
  1 - 0.45 * smooth(0, 0.5, covered) * (1 - smooth(0.35, 1.3, speed));

/** Radians for each pixel of a drag at this many pixels a second: the picture follows a slow finger and runs ahead of a quick one. */
export const dragGain = (speed: number): number => 0.0019 + 0.0029 * smooth(90, 1100, speed);

/** Radians for each count of a mouse. It is the same at any speed, so that the hand learns it. */
export const MOUSE = 0.001;

/** Metres a second, as a rule and with Shift. */
export const PACE = 3.1,
  SPRINT = 5.2;
/** A thumb can push both axes all the way. Limit the combined input just as for W + D. */
export function movementScale(side: number, ahead: number, fast: boolean, sights: number) {
  return ((fast ? SPRINT : PACE) * (1 - 0.4 * sights)) / Math.max(1, Math.hypot(side, ahead));
}
/** The height of the eye. A level look meets the chest of most of them, so that a head has to be aimed at. */
export const EYE = 1.44;

/** What the eye sees from top to bottom, in degrees, and how much nearer everything comes along the sights. */
export const FIELD = 77,
  ZOOM = 1.4;
/** The field of view while the pistol is `raised` from the hip, 0, to the eye, 1. */
export function field(raised: number): number {
  const half = Math.tan((FIELD * Math.PI) / 360) / (1 + (ZOOM - 1) * raised);
  return (Math.atan(half) * 360) / Math.PI;
}

/** A walk that takes a moment to start and a shorter one to stop. */
export function stride(now: number, goal: number, dt: number): number {
  const stopping = goal === 0 || now * goal < 0;
  const next = goal + (now - goal) * Math.exp(-dt * (stopping ? 24 : 14));
  return goal === 0 && Math.abs(next) < 0.01 ? 0 : next;
}
