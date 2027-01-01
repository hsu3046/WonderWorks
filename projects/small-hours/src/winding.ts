// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Before a drive somebody has to wind the car up. The hand is never seen, only what it does:
// it takes hold, turns, lets the ratchet catch, and takes hold again. Each time it gets harder.
import {clamp, smooth} from './place.ts';

/** Seconds before the first grip, in one, between two, and with the spring full before it is let go. */
const LEAD = .62, GRIP = .50, AGAIN = .20, HOLD = .46;
/** How far the key goes round in one grip, and between two teeth of the ratchet. */
const TWIST = 2.52, TOOTH = TWIST / 9;

export interface Winding {
  /** Radians the key has been turned. */
  key: number;
  /** How hard the hand turns just now, from 0 to 1. */
  torque: number;
  /** How full the spring is, from 0 to 1. */
  spring: number;
  /** Teeth that have clicked past. */
  teeth: number;
  /** The hand has let go. */
  free: boolean;
}
/** When the hand lets go, in seconds. */
export const letGo = (grips: number) => LEAD + grips * GRIP + (grips - 1) * AGAIN + HOLD;
export function winding(t: number, grips: number): Winding {
  let key = 0, torque = 0, spring = 0;
  for (let i = 0; i < grips; i++) {
    const long = GRIP * (1 + .10 * i), u = clamp((t - LEAD - i * (GRIP + AGAIN)) / long, 0, 1);
    key += TWIST * smooth(0, 1, u); torque += Math.sin(Math.PI * u) ** .7 * (.7 + .3 * (i + 1) / grips); spring += u / grips;
    // It slips back to the last tooth when the hand moves on.
    key -= TOOTH * .55 * smooth(0, .11, t - LEAD - i * (GRIP + AGAIN) - long);
  }
  return {key, torque: Math.min(1, torque), spring, teeth: Math.floor((key + TOOTH * .56) / TOOTH), free: t >= letGo(grips)};
}
