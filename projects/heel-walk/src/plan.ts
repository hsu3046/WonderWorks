// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Where and when the feet land. Everything else in the walk is worked out from this.
import {mix, ramp} from './signal.ts';

/** 0 is the left foot, at +x while she faces +z. 1 is the right foot. The figure sets out towards +z. */
export type Side = 0 | 1;
export const out = (side: Side): number => side === 0 ? 1 : -1;

/** A planted foot that turns on its ball: from second to second, by this angle. */
export interface Spin {from: number; to: number; by: number}
export interface Plant {
  /** Seconds of the first touch and of the last. */
  from: number; to: number;
  /** The floor under the ankle, and which way the foot points. */
  x: number; z: number; yaw: number;
  /** Length of the step that brought the foot here, against a usual step. 0 for the opening stance. */
  reach: number;
  spin?: Spin;
}
/** The weight passes over: `right` is the share of the right foot when that is done. Without it, the way she stands in her pose. */
export interface Shift {from: number; to: number; right?: number}
/** A stretch from standing to standing: when its first foot lands, when she begins to slow down, and when its last foot lands. */
export interface Stretch {first: number; slow: number; last: number}
export interface Plan {
  duration: number;
  plants: [Plant[], Plant[]]; landings: {t: number; side: Side}[]; shifts: Shift[];
  stretches: Stretch[];
  /** The turn at the end of the runway: when the free foot sets out and lands, and in which seconds she turns by which angle. Without it she only walks one way. */
  turn?: {leaves: number; step: number} & Spin;
}

export interface PlanOptions {
  /** Seconds at which a foot touches down. The last one brings the feet together. */
  landings: readonly number[];
  /** Seconds of one whole round, with the time in which she stands. */
  duration: number;
  length: number;
  /** Seconds with both feet down. */
  overlap: number;
  /** Half the distance between the lines the two feet walk on. */
  line: number;
  turnout: number;
  first: Side;
  /** How she stops: the last foot this far ahead of the other and out to its side, turned out by so much. */
  finish: {ahead: number; apart: number; turnout: number};
  /** Where she sets out, in metres along the runway. */
  start?: number;
  /** The way back: the free foot steps ahead, both feet turn on their balls, and she walks to where she came from. */
  back?: {
    step: number; ahead: number;
    /** Seconds in which the foot in front and the one behind it turn. */
    front: readonly [number, number]; behind: readonly [number, number];
    landings: readonly number[];
  };
}

const other = (side: Side): Side => side === 0 ? 1 : 0;
/** Where a planted foot is now: it may have turned about its ball, which lies `ball` metres ahead of the ankle. */
export function stand({x, z, yaw, spin}: Plant, t: number, ball: number): {x: number; z: number; yaw: number} {
  if (!spin) return {x, z, yaw};
  const now = yaw + spin.by * ramp(t, spin.from, spin.to);
  return {x: x + ball * (Math.sin(yaw) - Math.sin(now)), z: z + ball * (Math.cos(yaw) - Math.cos(now)), yaw: now};
}

export function makePlan({landings, duration, length, overlap, line, turnout, first, finish, start = 0, back}: PlanOptions, ball: number): Plan {
  const wide = .052, usual = landings.length > 1 ? landings[1]! - landings[0]! : .95, into = .42;
  const plants = ([0, 1] as const).map(side => [{from: -Infinity, to: Infinity, x: out(side) * wide, z: start, yaw: out(side) * turnout * 1.5, reach: 0}]) as [Plant[], Plant[]];
  const plan: Plan = {duration, plants, landings: [], shifts: [], stretches: []}, {shifts} = plan;
  /** `way` is 1 on the way out and −1 on the way back, where a step to her left is one to −x. `facing` is the angle she has turned by. */
  let way = 1, facing = 0, side = first, z = start;
  const now = (of: Side): Plant => plants[of].at(-1)!;
  /** Put the next foot down, `ahead` of the last one and `aside` to her left of the middle of the runway. */
  function put(t: number, leaves: number, ahead: number, aside: number, yaw: number): Plant {
    const left = now(side), next: Plant = {from: t, to: Infinity, x: way * aside, z: z + way * ahead, yaw: facing + yaw, reach: 0};
    left.to = leaves; next.reach = Math.abs(next.z - stand(left, leaves, ball).z) / (2 * length); z = next.z;
    plants[side].push(next); plan.landings.push({t, side}); side = other(side); return next;
  }
  /** From standing to standing. She may set out beside the middle of the runway and comes back to it within a few steps. */
  function walk(times: readonly number[], beside: number, standing: boolean): void {
    plan.stretches.push({first: times[0]!, slow: times.at(-3)!, last: times.at(-1)!});
    times.forEach((t, i) => {
      const closing = i === times.length - 1, settling = i === times.length - 2;
      // The last two feet open the line a little, or the figure would have to stop on a rope. So does the first one out of the turn, where the hips still come round.
      const half = closing ? finish.apart : settling ? line + .018 : i === 0 && !standing ? line + .016 : line, middle = closing ? way * now(other(side)).x + out(side) * wide : beside * Math.max(0, 1 - i / 9);
      shifts.push(closing ? {from: t, to: t + .55} : {from: t, to: t + overlap, right: side});
      put(t, (i ? times[i - 1]! : t - usual) + overlap, closing ? finish.ahead : i === 0 ? length * .84 : length, middle + out(side) * half, out(side) * (closing ? finish.turnout : turnout));
    });
  }
  // Onto the standing foot, before the first one may leave.
  const leave = landings[0]! - usual + overlap; shifts.push({from: leave - .5, to: leave, right: other(first)});
  walk(landings, 0, true);
  if (!back) return plan;

  // The foot that landed last carries nothing. It steps on ahead and lands pointing into the turn, which goes towards the foot behind.
  const {step, ahead, front, behind} = back, stays = side, goes = other(side), round = out(stays), leaves = step - usual * .9, off = back.landings[0]! - usual + overlap;
  shifts.push({from: leaves - .3, to: leaves, right: stays}, {from: step, to: step + .3, right: goes ? .55 : .45}, {from: mix(behind[0], behind[1], .45), to: Math.min(off, behind[1] + .1), right: stays});
  const keep = now(stays); side = goes; z = keep.z;
  // A little across the other foot, so that it is on its own side again when she has turned and can pass.
  const placed = put(step, leaves, ahead, keep.x - out(goes) * .035, round * into);
  facing = round * Math.PI; way = -1;
  placed.spin = {from: front[0], to: front[1], by: facing + out(goes) * turnout - placed.yaw}; keep.spin = {from: behind[0], to: behind[1], by: facing + out(stays) * turnout - keep.yaw};
  plan.turn = {leaves, step, from: Math.min(front[0], behind[0]) - .06, to: behind[1] + .1, by: facing};
  // What was behind her is in front of her now, and the other foot goes first.
  const turned = stand(keep, Infinity, ball); side = goes; z = turned.z;
  walk(back.landings, -turned.x - out(stays) * line, false);
  return plan;
}
