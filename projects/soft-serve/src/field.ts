// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
/**
 * The space above the rim of the cone, stored as distances to the nearest surface.
 * Everything that has to touch ice cream asks this field: a new strand looking for a place
 * to land, a falling sprinkle, a drop of sauce, a bite, and the shader that darkens creases.
 * Lengths are in centimeters. The origin is the center of the rim.
 */
export const CELL = .2, NX = 64, NY = 88, NZ = 64;
export const LOW = [-NX * CELL / 2, -2.4, -NZ * CELL / 2] as const;
export const FAR = 1.6;

export type Point = {x: number; y: number; z: number};
export type Base = (radius: number) => number;

export class Field {
  /** Distance to ice cream alone, then to ice cream with everything that stuck to it. */
  readonly ice = new Float32Array(NX * NY * NZ);
  readonly all = new Float32Array(NX * NY * NZ);
  /** The same two fields as the shader reads them. */
  readonly bytes = new Uint8Array(NX * NY * NZ * 2);
  version = 0;
  /** Height of the empty container at a distance from its axis. */
  base: Base = () => -Infinity;

  constructor() { this.clear(); }

  clear(): void {
    this.ice.fill(FAR);
    this.all.fill(FAR);
    this.bytes.fill(255);
    this.version++;
  }

  private write(i: number): void {
    this.bytes[i * 2] = Math.round((this.ice[i] / FAR * .5 + .5) * 255);
    this.bytes[i * 2 + 1] = Math.round((this.all[i] / FAR * .5 + .5) * 255);
  }

  /** Visit every cell near a point. */
  private around(x: number, y: number, z: number, reach: number, visit: (i: number, dx: number, dy: number, dz: number) => void): void {
    const from = (v: number, low: number) => Math.max(0, Math.ceil((v - reach - low) / CELL));
    const to = (v: number, low: number, n: number) => Math.min(n - 1, Math.floor((v + reach - low) / CELL));
    for (let k = from(z, LOW[2]); k <= to(z, LOW[2], NZ); k++) for (let j = from(y, LOW[1]); j <= to(y, LOW[1], NY); j++)
      for (let i = from(x, LOW[0]); i <= to(x, LOW[0], NX); i++)
        visit(i + NX * (j + NY * k), LOW[0] + i * CELL - x, LOW[1] + j * CELL - y, LOW[2] + k * CELL - z);
  }

  /** Add a slightly flattened ball of ice cream. */
  add(x: number, y: number, z: number, wide: number, tall: number): void {
    const flat = tall / wide;
    this.around(x, y, z, wide + FAR, (i, dx, dy, dz) => {
      const d = (Math.hypot(dx, dy / flat, dz) - wide) * (.5 + .5 * flat);
      if (d < this.ice[i]) this.ice[i] = d;
      if (d < this.all[i]) this.all[i] = d;
      this.write(i);
    });
    this.version++;
  }

  /** Something stuck to the surface. Later pieces rest on it, but it is not ice cream. */
  stick(x: number, y: number, z: number, radius: number): void {
    this.around(x, y, z, radius + .5, (i, dx, dy, dz) => {
      const d = Math.hypot(dx, dy, dz) - radius;
      if (d < this.all[i]) { this.all[i] = d; this.write(i); }
    });
    this.version++;
  }

  /** Take a round scoop away. The first field keeps the whole shape, so a bite knows what it cut. */
  carve(x: number, y: number, z: number, radius: number): void {
    this.around(x, y, z, radius + FAR, (i, dx, dy, dz) => {
      const d = radius - Math.hypot(dx, dy, dz);
      if (d > this.all[i]) { this.all[i] = Math.min(FAR, d); this.write(i); }
    });
    this.version++;
  }

  /** Distance at any point. The grid is read between its cells, so it changes smoothly. */
  at(x: number, y: number, z: number, data: Float32Array = this.all): number {
    const u = (x - LOW[0]) / CELL, v = (y - LOW[1]) / CELL, w = (z - LOW[2]) / CELL;
    const i = Math.floor(u), j = Math.floor(v), k = Math.floor(w);
    if (i < 0 || j < 0 || k < 0 || i >= NX - 1 || j >= NY - 1 || k >= NZ - 1) return FAR;
    const a = u - i, b = v - j, c = w - k, n = i + NX * (j + NY * k), up = NX, back = NX * NY;
    const mix = (p: number, q: number, t: number) => p + (q - p) * t;
    return mix(
      mix(mix(data[n], data[n + 1], a), mix(data[n + up], data[n + up + 1], a), b),
      mix(mix(data[n + back], data[n + back + 1], a), mix(data[n + back + up], data[n + back + up + 1], a), b), c);
  }

  /** Direction away from the nearest surface. */
  slope(p: Point, out: Point, data: Float32Array = this.all): Point {
    const e = .14;
    out.x = this.at(p.x + e, p.y, p.z, data) - this.at(p.x - e, p.y, p.z, data);
    out.y = this.at(p.x, p.y + e, p.z, data) - this.at(p.x, p.y - e, p.z, data);
    out.z = this.at(p.x, p.y, p.z + e, data) - this.at(p.x, p.y, p.z - e, data);
    const length = Math.hypot(out.x, out.y, out.z);
    if (length < 1e-5) { out.x = 0; out.y = 1; out.z = 0; return out; }
    out.x /= length; out.y /= length; out.z /= length;
    return out;
  }

  /** Highest surface under a point, or the empty container. */
  height(x: number, z: number, data: Float32Array = this.ice): number {
    const floor = this.base(Math.hypot(x, z));
    let above = FAR;
    for (let j = NY - 2; j > 0; j--) {
      const y = LOW[1] + j * CELL;
      if (y < floor) break;
      const here = this.at(x, y, z, data);
      if (here <= 0) return Math.max(floor, y + CELL * -here / Math.max(1e-4, above - here));
      above = here;
    }
    return floor;
  }
}
