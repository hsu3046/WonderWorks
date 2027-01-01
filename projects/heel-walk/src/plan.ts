// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Where and when the feet land. Everything else in the walk is worked out from this.
import {clamp, mix, ramp, smooth} from './signal.ts';

/** 0 is the left foot, at +x while she faces +z. 1 is the right foot. The figure sets out towards +z. */
export type Side = 0 | 1;
export const out = (side: Side): number => side === 0 ? 1 : -1;

/** A planted foot that turns on its ball while its heel comes up: from second to second, by this angle. */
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
/** A place on her way: `along` metres of it and `aside` to +x. On the runway the two are z and x. */
export interface Place {x: number; z: number; yaw: number}
/** Backstage lies across the runway. She comes out of it round a corner to her right and goes back into it round another one to her right. */
export interface Corner {
  /** Where on her way it ends, and how long the bend is. */
  at: number; long: number;
}
export class Bend {
  private static readonly PARTS = 200;
  private readonly x: number[] = [0];
  private readonly z: number[] = [0];
  private readonly corner: Corner;
  constructor(corner: Corner) {
    this.corner = corner; const part = corner.long / Bend.PARTS;
    for (let i = 0; i < Bend.PARTS; i++) { const a = this.turned(corner.at - (i + .5) * part); this.x.push(this.x[i]! - Math.sin(a) * part); this.z.push(this.z[i]! - Math.cos(a) * part); }
  }
  /** By how much she still has to turn at this point of the way out. */
  turned(along: number): number { return Math.PI / 2 * (1 - smooth((along - this.corner.at + this.corner.long) / this.corner.long)); }
  /** Whether the bend is near, from 0 to 1. Somebody who walks round a corner opens her steps a little before and after it. */
  near(along: number): number { return ramp(Math.abs(along - this.corner.at + this.corner.long / 2), this.corner.long / 2 + .5, this.corner.long / 2 - .5); }
  /** How sharp the bend is here, from 0 to 1. */
  tight(along: number): number { const k = clamp((along - this.corner.at + this.corner.long) / this.corner.long, 0, 1); return (4 * k * (1 - k)) ** 2; }
  /** A place on the straight way, where it is in the room. On the way back everything is mirrored, so that she leaves on the other side. */
  place(along: number, aside: number, yaw: number, back: boolean): Place {
    const {at, long} = this.corner, before = Math.max(0, at - along), k = Math.min(before / long, 1) * Bend.PARTS, i = Math.min(Bend.PARTS - 1, Math.floor(k)), rest = Math.max(0, before - long), a = this.turned(along);
    const x = mix(this.x[i]!, this.x[i + 1]!, k - i) - rest, z = at + mix(this.z[i]!, this.z[i + 1]!, k - i) + Math.max(0, along - at), side = back ? -1 : 1;
    return {x: side * x + aside * Math.cos(a), z: z - side * aside * Math.sin(a), yaw: yaw + side * a};
  }
}
export interface Plan {
  duration: number;
  /** Where a round begins that follows another one. */
  again: number;
  /** Where the feet land in the room, and the same feet on a way without corners, on which the weight is worked out. */
  plants: [Plant[], Plant[]]; flat: [Plant[], Plant[]]; bend?: Bend;
  landings: {t: number; side: Side}[]; shifts: Shift[];
  stretches: Stretch[];
  /** The turn at the end of the runway: when the free foot sets out and lands, in which seconds her hips come round by which angle, and when that foot goes on. Without it she only walks one way. */
  turn?: {leaves: number; step: number; off: number} & Spin;
}

export interface PlanOptions {
  /** Seconds at which a foot touches down. The last one brings the feet together. */
  landings: readonly number[];
  /** Seconds of one whole round, with the time in which she stands. */
  duration: number;
  /** Where a round begins that follows another one. */
  again?: number;
  length: number;
  /** Seconds with both feet down. */
  overlap: number;
  /** Half the distance between the lines the two feet walk on. */
  line: number;
  turnout: number;
  first: Side;
  /** How she stops: the last foot this far ahead of the other and out to its side, turned out by so much. */
  finish: {ahead: number; apart: number; turnout: number};
  /** How her weight moves while she stands there, in seconds after the last landing. */
  stand?: readonly Shift[];
  /** Where she sets out, in metres along her way. */
  start?: number;
  corner?: Corner;
  /** The way back. The free foot steps ahead, both feet turn on their balls while her hips come round, and the same foot walks on without a stop. */
  back?: {
    /** Seconds of that step, how far ahead it goes, and by how much it points into the turn already. */
    step: number; ahead: number; points: number;
    /** Seconds in which the foot in front, the one behind it and her hips turn. */
    front: readonly [number, number]; behind: readonly [number, number]; hips: readonly [number, number];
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

export function makePlan({landings, duration, again = 0, length, overlap, line, turnout, first, finish, stand: moves = [], start = 0, corner, back}: PlanOptions, ball: number): Plan {
  const wide = .052, usual = landings.length > 1 ? landings[1]! - landings[0]! : .95;
  const plants = ([0, 1] as const).map(side => [{from: -Infinity, to: Infinity, x: out(side) * wide, z: start, yaw: out(side) * turnout * 1.5, reach: 0}]) as [Plant[], Plant[]];
  const bend = corner && new Bend(corner), plan: Plan = {duration, again, plants, flat: plants, bend, landings: [], shifts: [], stretches: []}, {shifts} = plan;
  /** `way` is 1 on the way out and −1 on the way back, where a step to her left is one to −x. `facing` is the angle she has turned by. */
  let way = 1, facing = 0, side = first, z = start;
  const now = (of: Side): Plant => plants[of].at(-1)!;
  /** The feet as they land in the room. Those of the way back come after the turn. */
  const inRoom = (): Plan => { if (bend) plan.plants = plants.map(list => list.map(p => ({...p, ...bend.place(p.z, p.x, p.yaw, p.from > (back?.step ?? Infinity))}))) as [Plant[], Plant[]]; return plan; };
  /** Put the next foot down, `ahead` of the last one and `aside` to her left of the middle of the runway. Round a corner the steps are shorter. */
  function put(t: number, leaves: number, ahead: number, aside: number, yaw: number): Plant {
    const left = now(side), next: Plant = {from: t, to: Infinity, x: way * aside, z: z + way * ahead * (1 - .16 * (bend?.tight(z + way * ahead) ?? 0)), yaw: facing + yaw, reach: 0};
    left.to = leaves; next.reach = Math.abs(next.z - stand(left, leaves, ball).z) / (2 * length); z = next.z;
    plants[side].push(next); plan.landings.push({t, side}); side = other(side); return next;
  }
  /** From standing to standing. She may set out beside the middle of the runway and is back on it after four steps. */
  function walk(times: readonly number[], beside: number, standing: boolean): void {
    plan.stretches.push({first: times[0]!, slow: times.at(-3)!, last: times.at(-1)!});
    let off = beside;
    times.forEach((t, i) => {
      // Only the foot on the side of the middle steps over to it. With the other one her legs would cross.
      if (off * out(side) < 0) off = i < 2 ? off / 2 : 0;
      const closing = i === times.length - 1, settling = i === times.length - 2;
      // The last two feet open the line a little, or the figure would have to stop on a rope. So does the first one out of the turn, where the hips still come round.
      const half = closing ? finish.apart : settling ? line + .018 : i === 0 && !standing ? line + .016 : line + .022 * (bend?.near(z + way * length) ?? 0), middle = closing ? way * now(other(side)).x + out(side) * wide : off;
      shifts.push(closing ? {from: t, to: t + .55} : {from: t, to: t + overlap, right: side});
      put(t, (i ? times[i - 1]! : t - usual) + overlap, closing ? finish.ahead : i === 0 ? length * (standing ? .84 : .96) : length, middle + out(side) * half, out(side) * (closing ? finish.turnout : turnout));
    });
  }
  // Onto the standing foot, before the first one may leave.
  const leave = landings[0]! - usual + overlap; shifts.push({from: leave - .5, to: leave, right: other(first)});
  walk(landings, 0, true);
  const landed = landings.at(-1)!; shifts.push(...moves.map(({from, to, right}) => ({from: landed + from, to: landed + to, right})));
  if (!back) return inRoom();

  // The foot that landed last takes the weight. The other one steps past it and lands pointing into the turn, which goes towards the foot behind.
  const {step, ahead, points, front, behind, hips} = back, goes = side, stays = other(side), round = out(stays), leaves = step - usual * .9, off = back.landings[0]! - usual + overlap;
  shifts.push({from: leaves - .4, to: leaves, right: stays}, {from: step, to: mix(step, off, .45), right: mix(stays, goes, .45)}, {from: mix(step, off, .45), to: off, right: stays});
  const keep = now(stays); side = goes; z = keep.z;
  // Across the other foot, so that it is on its own side again when she has turned and can pass. The more the other one points outwards, the further its heel comes round.
  const placed = put(step, leaves, ahead, keep.x - out(goes) * (.035 + ball * Math.sin(Math.abs(keep.yaw))), round * points);
  facing = round * Math.PI; way = -1;
  placed.spin = {from: front[0], to: front[1], by: facing + out(goes) * turnout - placed.yaw}; keep.spin = {from: behind[0], to: behind[1], by: facing + out(stays) * turnout - keep.yaw};
  plan.turn = {leaves, step, from: hips[0], to: hips[1], by: facing, off};
  // What was behind her is in front of her now, and the foot that took the step goes first.
  const turned = stand(keep, Infinity, ball); side = goes; z = turned.z;
  walk(back.landings, -turned.x - out(stays) * line, false);
  return inRoom();
}
