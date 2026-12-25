// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Reading the solved air: metres measured from the long window and the cyclorama wall, Y up.
/** Seconds of preheating, the same as in the published comparison. */
export const warmUp = 600;
export interface Grid {
  nx: number;
  ny: number;
  nz: number;
  hx: number;
  hy: number;
  hz: number;
}
export interface Air extends Grid {
  temperature: Float32Array;
  velocity: Float32Array; // three components per cell, m/s
  solid: Uint8Array;
}
export type Point = readonly [number, number, number];
export interface Box {
  min: Point;
  max: Point;
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Blend the eight cell centres around a point. `size` values per cell are written to `out`. */
export function sample(g: Grid, field: Float32Array, size: number, x: number, y: number, z: number, out: number[]) {
  const a = clamp(x / g.hx - 0.5, 0, g.nx - 1),
    b = clamp(y / g.hy - 0.5, 0, g.ny - 1),
    c = clamp(z / g.hz - 0.5, 0, g.nz - 1);
  const i = Math.min(a | 0, g.nx - 2),
    j = Math.min(b | 0, g.ny - 2),
    k = Math.min(c | 0, g.nz - 2);
  const u = a - i,
    v = b - j,
    w = c - k,
    right = size,
    up = size * g.nx,
    deep = up * g.ny,
    at = size * i + up * j + deep * k;
  for (let n = 0; n < size; n++) {
    const o = at + n;
    const near =
      (field[o] * (1 - u) + field[o + right] * u) * (1 - v) +
      (field[o + up] * (1 - u) + field[o + up + right] * u) * v;
    const far =
      (field[o + deep] * (1 - u) + field[o + deep + right] * u) * (1 - v) +
      (field[o + deep + up] * (1 - u) + field[o + deep + up + right] * u) * v;
    out[n] = near * (1 - w) + far * w;
  }
}
export function blocked(air: Air, x: number, y: number, z: number) {
  const i = Math.floor(x / air.hx),
    j = Math.floor(y / air.hy),
    k = Math.floor(z / air.hz);
  if (i < 0 || j < 0 || k < 0 || i >= air.nx || j >= air.ny || k >= air.nz) return true;
  return air.solid[i + air.nx * (j + air.ny * k)] === 1;
}

const near = 10,
  far = 30,
  shades = 255;
/** Position of a temperature in a 256-step palette spanning 10 to 30 °C. */
export const shade = (celsius: number) => Math.round(clamp((celsius - near) / (far - near), 0, 1) * shades);
export const shadeTemperature = (index: number) => near + (index / shades) * (far - near);

/** Colour a flat cut through the room: `across` runs along columns and `up` along rows, both in metres. */
export function paintCut(
  air: Air,
  palette: Uint8Array,
  origin: Point,
  across: Point,
  up: Point,
  width: number,
  height: number,
  pixels: Uint8Array,
) {
  const t = [0];
  for (let row = 0; row < height; row++)
    for (let col = 0; col < width; col++) {
      const a = (col + 0.5) / width,
        b = (row + 0.5) / height,
        o = 4 * (col + row * width);
      sample(
        air,
        air.temperature,
        1,
        origin[0] + across[0] * a + up[0] * b,
        origin[1] + across[1] * a + up[1] * b,
        origin[2] + across[2] * a + up[2] * b,
        t,
      );
      const s = 3 * shade(t[0]);
      pixels[o] = palette[s];
      pixels[o + 1] = palette[s + 1];
      pixels[o + 2] = palette[s + 2];
      pixels[o + 3] = 255;
    }
}

const trailSeconds = 1,
  trailMetres = 1.2;
/** Specks of dust carried by the solved wind. Each one draws a short trail behind it. */
export function dust(count: number, box: Box, random = Math.random) {
  const place = new Float32Array(count * 3),
    life = new Float32Array(count),
    trail = new Float32Array(count * 6),
    shadeOf = new Uint8Array(count),
    strength = new Float32Array(count);
  const v = [0, 0, 0],
    t = [0];
  function settle(n: number, air: Air) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const p = [0, 1, 2].map((d) => box.min[d] + random() * (box.max[d] - box.min[d]));
      if (blocked(air, p[0], p[1], p[2])) continue;
      place.set(p, 3 * n);
      break;
    }
    life[n] = 2 + random() * 6;
  }
  let settled = false;
  return {
    count,
    place,
    trail,
    shade: shadeOf,
    strength,
    move(air: Air, seconds: number) {
      if (!settled) for (let n = 0; n < count; n++) settle(n, air);
      settled = true;
      for (let n = 0; n < count; n++) {
        const o = 3 * n;
        sample(air, air.velocity, 3, place[o], place[o + 1], place[o + 2], v);
        let x = place[o] + v[0] * seconds,
          y = place[o + 1] + v[1] * seconds,
          z = place[o + 2] + v[2] * seconds;
        const speed = Math.hypot(v[0], v[1], v[2]);
        let length = speed > 1e-6 ? Math.min(trailSeconds, trailMetres / speed) : 0;
        life[n] -= seconds;
        if (life[n] <= 0 || blocked(air, x, y, z)) {
          settle(n, air);
          x = place[o];
          y = place[o + 1];
          z = place[o + 2];
          length = 0;
        }
        place[o] = x;
        place[o + 1] = y;
        place[o + 2] = z;
        sample(air, air.temperature, 1, x, y, z, t);
        shadeOf[n] = shade(t[0]);
        // Still air stays faint so the currents read first.
        strength[n] = clamp(0.08 + speed * 1.7, 0, 1) * clamp(life[n] / 0.5, 0, 1);
        trail[2 * o] = x;
        trail[2 * o + 1] = y;
        trail[2 * o + 2] = z;
        trail[2 * o + 3] = x - v[0] * length;
        trail[2 * o + 4] = y - v[1] * length;
        trail[2 * o + 5] = z - v[2] * length;
      }
    },
  };
}
