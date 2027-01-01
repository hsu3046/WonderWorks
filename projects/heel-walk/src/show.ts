// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What the walk and the stage agree on.
import {BEAT, readExtra, type Walk} from './gait.ts';
import type {Plan} from './plan.ts';
import {ramp, smooth} from './signal.ts';

/** The gate, in metres along the runway. */
export const BEGIN = -4.4;
/**
 * How much light there is at all, from 0 to 1. A round begins and ends in the dark, so that nobody sees her change or go back to where she
 * started. Between two rounds that is only a blink. `from` is where this round began.
 */
export function glow({duration, turn}: Plan, t: number, from = 0): number {
  const [up, out, dark] = turn ? [from ? .9 : 1.5, 1, .1] : [1, 1.4, .3]; return ramp(t, from, from + up * BEAT) * (1 - ramp(t, duration - out * BEAT, duration - dark * BEAT));
}

/**
 * How far a camera that keeps to her has gone round by now, in radians. Round the corners it goes with her, a little softer. When
 * she turns at the end of the runway, `half` says which way it goes round to the other side: -1 for one that sees her face, 1 for
 * one that sees her back. Both then pass on the side of the guests, for the other side is a wall. With 0 it stays where it is.
 */
export function around(walk: Walk, t: number, half: -1 | 0 | 1): number {
  const {turn, duration} = walk.plan, corner = (at: number): number => { const s = Math.min(Math.max(at, 0), duration); return turn && s > turn.leaves ? (s < turn.to ? 0 : readExtra(walk, 'turned', s) - turn.by) : readExtra(walk, 'turned', s); };
  let sum = 0; for (let k = -4; k <= 4; k++) sum += corner(t + k * .11) * (5 - Math.abs(k)) / 25;
  return sum + (turn ? half * Math.PI * smooth((t - turn.from + .35) / (turn.to - turn.from + 1.1)) : 0);
}
