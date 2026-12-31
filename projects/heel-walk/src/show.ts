// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What the walk and the stage agree on.
import {BEAT} from './gait.ts';
import type {Plan} from './plan.ts';
import {ramp} from './signal.ts';

/** The gate, in metres along the runway. */
export const BEGIN = -4.4;
/** How much light there is at all, from 0 to 1. A round begins and ends in the dark, so that nobody sees her go back to where she started. */
export function glow({duration, turn}: Plan, t: number): number {
  const [up, out] = turn ? [1.5, 2.6] : [1, 1.4]; return ramp(t, 0, up * BEAT) * (1 - ramp(t, duration - out * BEAT, duration - .3 * BEAT));
}
