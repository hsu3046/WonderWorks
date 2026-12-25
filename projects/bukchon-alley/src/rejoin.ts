// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Lead a visitor who strayed back to the walk, around whatever stands in between.
import type { Pose, route } from './plan.ts';
import { BODY, room, step, type Ground } from './walk.ts';

/** Metres a second on the way back. */
const HURRY = 3.2;
/** Room to ask for on the way. `step` also passes tighter gaps, but may push back and forth in them. */
const ROOMS = [BODY, BODY - 0.03];
type Point = Pick<Pose, 'x' | 'z'>;

/** Whether a straight line from one point to another keeps this much room on its way. */
function clear(g: Ground, from: Point, to: Point, least: number): boolean {
  const parts = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / (g.cell / 2));
  for (let k = 1; k <= parts; k++) if (room(g, from.x + ((to.x - from.x) * k) / parts, from.z + ((to.z - from.z) * k) / parts) < least) return false;
  return true;
}

/** Glide towards a point, but never into a wall. */
export function glide(g: Ground, from: Point, to: Point, dt: number, most = HURRY): [number, number] {
  const far = Math.hypot(to.x - from.x, to.z - from.z);
  if (!far) return [from.x, from.z];
  const share = Math.min(far * (1 - Math.exp(-dt * 2.2)), most * dt) / far;
  return step(g, from.x, from.z, (to.x - from.x) * share, (to.z - from.z) * share);
}

/** Flood the ground from the visitor until it meets one of the places. */
function around(g: Ground, from: Point, places: Point[], least: number): { index: number; corners: Point[] } | null {
  const cell = (p: Point) => Math.floor((p.z - g.z) / g.cell) * g.width + Math.floor((p.x - g.x) / g.cell);
  const centre = (i: number): Point => ({ x: g.x + ((i % g.width) + 0.5) * g.cell, z: g.z + (Math.floor(i / g.width) + 0.5) * g.cell });
  const ends = new Map(places.map((p, index) => [cell(p), index]));
  const start = cell(from);
  const before = new Int32Array(g.width * g.depth).fill(-1);
  before[start] = start;
  const queue = [start];
  for (let at = 0; at < queue.length; at++) {
    const here = queue[at],
      index = ends.get(here);
    if (index !== undefined) {
      const path = [places[index]];
      for (let i = here; i !== start; i = before[i]) path.push(centre(i));
      path.reverse();
      // Keep only the corners: from each one, go on to the last point that can be reached directly.
      const corners: Point[] = [];
      for (let last = from, i = 0; i < path.length; i++) {
        while (i + 1 < path.length && clear(g, last, path[i + 1], least)) i++;
        corners.push((last = path[i]));
      }
      return { index, corners };
    }
    const column = here % g.width;
    for (const [aside, down] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = here + aside + down * g.width;
      if (column + aside < 0 || column + aside >= g.width || next < 0 || next >= before.length || before[next] >= 0) continue;
      const p = centre(next);
      if (room(g, p.x, p.z) < least) continue;
      before[next] = here;
      queue.push(next);
    }
  }
  return null;
}

/** The poses to pass on the way back, and the second at which the walk goes on from there. */
export function wayBack(g: Ground, tour: ReturnType<typeof route>, from: Point & { bearing: number }): { way: Pose[]; clock: number } {
  const cost = (p: Pose) => Math.hypot(p.x - from.x, p.z - from.z) + Math.abs(((((from.bearing - p.bearing) % 360) + 540) % 360) - 180) / 90;
  const stops = Array.from({ length: Math.ceil(tour.length * 2) }, (_, i) => {
    const p = tour.at(i / 2);
    return { ...p, clock: i / 2, cost: cost(p) };
  }).sort((a, b) => a.cost - b.cost);
  for (const least of ROOMS) {
    const places = stops.filter((p) => room(g, p.x, p.z) >= least);
    // Usually the nearest part of the walk that faces the same way can be reached directly.
    const near = places.find((p) => clear(g, from, p, least));
    if (near) return { way: [near], clock: near.clock };
    const found = around(g, from, places, least);
    if (!found) continue;
    let last: Point = from;
    const way = found.corners.map((p) => {
      const bearing = (Math.atan2(p.x - last.x, last.z - p.z) * 180) / Math.PI;
      last = p;
      return { ...p, bearing, tilt: 3 };
    });
    const end = places[found.index];
    way[way.length - 1] = end;
    return { way, clock: end.clock };
  }
  return { way: [], clock: stops[0].clock };
}
