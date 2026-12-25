// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The card turns like a sign on a stand: any distance around its upright axis, and a
// limited lean towards or away from you. There is no roll, so it never ends up crooked.
export type Pose = { yaw: number; lean: number };
/** Pointer speed in CSS pixels per millisecond. */
export type Speed = { x: number; y: number };

export const rest: Pose = { yaw: -.12, lean: .035 };
export const maxLean = Math.PI / 3;
/** Easing per second towards the target pose once the card is let go. */
export const settle = 7;

/** Radians per CSS pixel: a drag as long as the card is wide turns it 150 degrees, so its
 *  surface runs only a little ahead of the pointer at every size. */
export function turnRate(cardWidth: number): number {
  return Math.PI * 5 / 6 / Math.max(160, cardWidth);
}

export function turned(pose: Pose, yaw: number, lean: number): Pose {
  return { yaw: pose.yaw + yaw, lean: Math.max(-maxLean, Math.min(maxLean, pose.lean + lean)) };
}

/** Running average of the last 40 ms or so of movement. */
export function tracked(speed: Speed, dx: number, dy: number, ms: number): Speed {
  const time = Math.max(1, ms), weight = 1 - Math.exp(-time / 40);
  return { x: speed.x + (dx / time - speed.x) * weight, y: speed.y + (dy / time - speed.y) * weight };
}

/** Where a card let go at this speed comes to rest. Easing at `settle` starts at exactly
 *  the release speed, so the hand-over has no jolt. Holding still first means no glide. */
export function glided(pose: Pose, speed: Speed, rate: number, stillFor: number): Pose {
  if (stillFor > 80) return pose;
  const reach = (value: number): number => Math.max(-7, Math.min(7, value * 1000 * rate)) / settle;
  return turned(pose, reach(speed.x), reach(speed.y));
}

/** The same pose, counted within half a turn of `goal`, so a reset never unwinds full turns. */
export function unwound(pose: Pose, goal: Pose): Pose {
  return { ...pose, yaw: pose.yaw - Math.round((pose.yaw - goal.yaw) / (Math.PI * 2)) * Math.PI * 2 };
}
