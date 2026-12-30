// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Where and when the feet land. Everything else in the walk is worked out from this.

/** 0 is the left foot, at +x. 1 is the right foot, at −x. The figure walks towards +z. */
export type Side = 0 | 1;
export const out = (side: Side): number => side === 0 ? 1 : -1;

export interface Plant {
  /** Seconds of the first touch and of the last. */
  from: number; to: number;
  x: number; z: number; yaw: number;
  /** Length of the step that brought the foot here, against a usual step. 0 for the opening stance. */
  reach: number;
}
export interface Plan { duration: number; plants: [Plant[], Plant[]]; landings: {t: number; side: Side}[] }

export interface PlanOptions {
  /** Seconds at which a foot touches down. The last one brings the feet together. */
  landings: readonly number[];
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
}

export function makePlan({landings, duration, length, overlap, line, turnout, first, finish}: PlanOptions): Plan {
  const stand = .052, usual = landings.length > 1 ? landings[1]! - landings[0]! : .95;
  const start = (side: Side): Plant => ({from: -Infinity, to: Infinity, x: out(side) * stand, z: 0, yaw: out(side) * turnout * 1.5, reach: 0});
  const plants: [Plant[], Plant[]] = [[start(0)], [start(1)]];
  let side = first, z = 0, centre = 0;
  landings.forEach((t, i) => {
    const closing = i === landings.length - 1, settling = i === landings.length - 2;
    const advance = closing ? finish.ahead : i === 0 ? length * .84 : length;
    const mine = plants[side], left = mine.at(-1)!;
    left.to = (i ? landings[i - 1]! : t - usual) + overlap;
    z += advance;
    // The last two feet open the line a little, or the figure would have to stop on a rope.
    const half = closing ? finish.apart : settling ? line + .018 : line;
    if (closing) centre = plants[side === 0 ? 1 : 0].at(-1)!.x + out(side) * stand;
    mine.push({
      from: t, to: Infinity, x: centre + out(side) * half, z,
      yaw: out(side) * (closing ? finish.turnout : turnout), reach: (z - left.z) / (2 * length),
    });
    side = side === 0 ? 1 : 0;
  });
  return {duration, plants, landings: landings.map((t, i) => ({t, side: ((first + i) % 2) as Side}))};
}
