// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The card turns like a sign on a stand: any distance around its upright axis, and a
// limited lean towards or away from you. There is no roll, so it never ends up crooked.
// It has weight: a hand pulls it through a spring, and let go it runs on until friction stops it.
export type Pose = { yaw: number; lean: number };
/** Pose in radians and speed in radians per second. */
export type Motion = { pose: Pose; speed: Pose };
export type Pull = { rate: number; damping: number };

export const rest: Pose = { yaw: -.12, lean: .035 };
export const maxLean = Math.PI / 3;
/** The hand: the card trails it by about 60 ms and swings a touch past when the hand stops. */
export const hand: Pull = { rate: 26, damping: .8 };
/** Reset and arrow keys: an unhurried move that starts and ends softly. */
export const guide: Pull = { rate: 8, damping: .85 };
/** The cover: same weight, but it never swings past flat or shut. */
const hinge: Pull = { rate: 9, damping: 1 };
const stop: Pull = { rate: 14, damping: .9 };
const topSpeed = 12;

/** Radians per CSS pixel: a drag as long as the card is wide turns it 150 degrees, so its
 *  surface runs only a little ahead of the pointer at every size. */
export function turnRate(cardWidth: number): number {
  return Math.PI * 5 / 6 / Math.max(160, cardWidth);
}

export function turned(pose: Pose, yaw: number, lean: number): Pose {
  return { yaw: pose.yaw + yaw, lean: Math.max(-maxLean, Math.min(maxLean, pose.lean + lean)) };
}

/** The same pose, counted within half a turn of `goal`, so a reset never unwinds full turns. */
export function unwound(pose: Pose, goal: Pose): Pose {
  return { ...pose, yaw: pose.yaw - Math.round((pose.yaw - goal.yaw) / (Math.PI * 2)) * Math.PI * 2 };
}

function pulled(speed: number, distance: number, { rate, damping }: Pull, time: number): number {
  return speed + (rate * rate * distance - 2 * damping * rate * speed) * time;
}

/** `air` slows a fast turn; `rub` brings the last slow degrees to a clean stop. */
function slowed(speed: number, air: number, rub: number, time: number): number {
  return Math.sign(speed) * Math.max(0, Math.abs(speed) - (air * Math.abs(speed) + rub) * time);
}

/** Small equal steps keep the feel the same on a 60 Hz and a 120 Hz screen. */
function stepped(time: number, step: (part: number) => void): void {
  const count = Math.max(1, Math.ceil(time * 240 - 1e-6));
  for (let i = 0; i < count; i++) step(time / count);
}

/** Without a goal the card is free and coasts. */
export function moved(motion: Motion, goal: Pose | null, pull: Pull, time: number): Motion {
  let { yaw, lean } = motion.pose, { yaw: spin, lean: tip } = motion.speed;
  stepped(time, part => {
    if (goal) {
      spin = pulled(spin, goal.yaw - yaw, pull, part); tip = pulled(tip, goal.lean - lean, pull, part);
    } else {
      spin = slowed(Math.max(-topSpeed, Math.min(topSpeed, spin)), 2, .25, part);
      const over = lean - Math.max(-maxLean, Math.min(maxLean, lean));
      tip = over ? pulled(tip, -over, stop, part) : slowed(tip, 4, .5, part);
    }
    yaw += spin * part; lean += tip * part;
  });
  return { pose: { yaw, lean }, speed: { yaw: spin, lean: tip } };
}

export function settled({ pose, speed }: Motion, goal: Pose | null): boolean {
  const left = goal ? Math.hypot(goal.yaw - pose.yaw, goal.lean - pose.lean) : Math.max(0, Math.abs(pose.lean) - maxLean);
  return left < .0002 && Math.hypot(speed.yaw, speed.lean) < .002;
}

/** How far the cover is open, from 0 to 1, and how fast it moves. */
export type Cover = { open: number; speed: number };
export function swung(cover: Cover, goal: number, time: number): Cover {
  let { open, speed } = cover;
  stepped(time, part => {
    speed = pulled(speed, goal - open, hinge, part); open += speed * part;
    if (open < 0 || open > 1) { open = open < 0 ? 0 : 1; speed = 0; }
  });
  return Math.abs(goal - open) < .0002 && Math.abs(speed) < .002 ? { open: goal, speed: 0 } : { open, speed };
}
