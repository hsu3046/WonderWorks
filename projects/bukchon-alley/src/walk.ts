// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Lane } from './lane.ts';

export type Ground = Pick<Lane['walk'], 'x' | 'z' | 'cell' | 'width' | 'depth' | 'low' | 'step' | 'room' | 'height'>;
/** How close a visitor's middle comes to a wall. */
export const BODY = 0.34;

/** Blend the four cells around a point. */
function read(g: Ground, data: Uint8Array, x: number, z: number): number {
  const u = Math.min(g.width - 1.001, Math.max(0, (x - g.x) / g.cell - 0.5)),
    v = Math.min(g.depth - 1.001, Math.max(0, (z - g.z) / g.cell - 0.5));
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j,
    o = j * g.width + i;
  return (
    (data[o] * (1 - a) + data[o + 1] * a) * (1 - b) + (data[o + g.width] * (1 - a) + data[o + g.width + 1] * a) * b
  );
}

export const room = (g: Ground, x: number, z: number): number => read(g, g.room, x, z) / 100;
export const height = (g: Ground, x: number, z: number): number => g.low + read(g, g.height, x, z) * g.step;

/** Step towards a point and slide along whatever is in the way. */
export function step(g: Ground, x: number, z: number, dx: number, dz: number): [number, number] {
  const length = Math.hypot(dx, dz);
  const parts = Math.max(1, Math.ceil(length / 0.06));
  for (let k = 0; k < parts; k++) {
    let nx = x + dx / parts,
      nz = z + dz / parts;
    for (let tries = 0; tries < 4; tries++) {
      const free = room(g, nx, nz);
      if (free >= BODY) break;
      const e = g.cell;
      const gx = room(g, nx + e, nz) - room(g, nx - e, nz),
        gz = room(g, nx, nz + e) - room(g, nx, nz - e);
      const size = Math.hypot(gx, gz);
      if (size < 1e-4) return [x, z];
      nx += (gx / size) * (BODY - free + 0.002);
      nz += (gz / size) * (BODY - free + 0.002);
    }
    if (room(g, nx, nz) < BODY - 0.03) return [x, z];
    x = nx;
    z = nz;
  }
  return [x, z];
}
