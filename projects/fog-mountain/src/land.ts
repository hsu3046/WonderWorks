// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The glen as a map of heights. Metres; the first view looks towards -z with +x on its right.
// scripts/bake-land.py shapes the map. The fog, the ground, the plants and the camera all read it.

export const CELLS = 1024, CELL = 2, WEST = -1024, NORTH = -1600;
export const EAST = WEST + CELLS * CELL, SOUTH = NORTH + CELLS * CELL;
/** The hill where the visitor stands. */
export const HILL = {x: 24, z: 0} as const;

export const clamp = (x: number, low = 0, high = 1): number => Math.min(high, Math.max(low, x));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (low: number, high: number, x: number): number => {
  const t = clamp((x - low) / (high - low));
  return t * t * (3 - 2 * t);
};
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = state + 0x6d2b79f5 | 0;
    let t = Math.imul(state ^ state >>> 15, 1 | state);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967295;
}
export function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

/** Undo the differences that the file stores: each height against its left neighbour, in 1/32 m. */
export function unpack(file: ArrayBuffer): Float32Array {
  const steps = new Int16Array(file), heights = new Float32Array(CELLS * CELLS);
  if (steps.length !== heights.length) throw new Error(`The land has ${steps.length} heights instead of ${heights.length}`);
  for (let j = 0, first = 0; j < CELLS; j++) {
    let sum = first += steps[j * CELLS]!;
    heights[j * CELLS] = sum / 32;
    for (let i = 1; i < CELLS; i++) heights[j * CELLS + i] = (sum += steps[j * CELLS + i]!) / 32;
  }
  return heights;
}

export class Land {
  readonly heights: Float32Array;
  constructor(heights: Float32Array) { this.heights = heights; }
  /** The map itself, drawn through its cells with a smooth curve. */
  map(x: number, z: number): number {
    const u = clamp((x - WEST) / CELL - .5, 0, CELLS - 1.001), v = clamp((z - NORTH) / CELL - .5, 0, CELLS - 1.001);
    const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, {heights} = this;
    let sum = 0;
    for (let b = -1; b < 3; b++) {
      const row = clamp(j + b, 0, CELLS - 1) * CELLS, w = weight(b, t);
      let line = 0;
      for (let a = -1; a < 3; a++) line += heights[row + clamp(i + a, 0, CELLS - 1)]! * weight(a, s);
      sum += line * w;
    }
    return sum;
  }
  /** Where a foot would stand: the map plus hummocks that are smaller than its cells. */
  ground(x: number, z: number): number {
    const near = smooth(115, 45, Math.hypot(x - HILL.x, z - HILL.z));
    return near ? this.map(x, z) + near * ((noise(x * .42, z * .42) - .5) * .62 + (noise(x * 1.13 + 9, z * 1.13) - .5) * .30 + (noise(x * 2.7, z * 2.7 + 5) - .5) * .12) : this.map(x, z);
  }
  /** Rise per metre towards +x and +z. */
  slope(x: number, z: number, step = CELL): [number, number] {
    return [(this.map(x + step, z) - this.map(x - step, z)) / (2 * step), (this.map(x, z + step) - this.map(x, z - step)) / (2 * step)];
  }
}
/** Catmull and Rom's cubic: it passes through every height. */
function weight(k: number, t: number): number {
  const d = Math.abs(k - t);
  return d < 1 ? 1 + d * d * (1.5 * d - 2.5) : d < 2 ? 2 + d * (-4 + d * (2.5 - .5 * d)) : 0;
}
