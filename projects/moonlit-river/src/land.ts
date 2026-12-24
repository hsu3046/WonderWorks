// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The shape of the valley. The river runs towards +x; the forest stands on the +z side and a
// sandbar lies on the -z side. Heights are metres and the same function feeds the water, the
// ground mesh, the plants and the camera.

/** The water is solved on this rectangle, centred on the origin. */
export const COLUMNS = 1024, ROWS = 512, CELL = 76 / COLUMNS;
export const LENGTH = COLUMNS * CELL, WIDTH = ROWS * CELL;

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
/** Several octaves, centred on 0. */
export function rough(x: number, y: number, octaves = 4): number {
  let sum = 0, size = .5;
  for (let i = 0; i < octaves; i++) {
    sum += (noise(x, y) - .5) * size;
    [x, y] = [x * 1.62 + y * 1.21 + 11.3, y * 1.62 - x * 1.21 + 5.7];
    size *= .5;
  }
  return sum;
}

/** The middle of the channel, and half its width. */
export const middle = (x: number): number => 2.1 * Math.sin(x * .062 + .5) + .9 * Math.sin(x * .151 + 2.1) + 1
  - .013 * Math.max(0, -LENGTH / 2 - x) ** 2 - .016 * Math.max(0, x - LENGTH / 2) ** 2;
export const half = (x: number): number => 8.3 + 1.1 * Math.sin(x * .083 + 1.2) + .6 * Math.sin(x * .19) + 1.9 * smooth(8, 30, x);

/** The valley floor drops towards +x, with a rapid where the big rocks lie. */
export const fall = (x: number): number => drop(clamp(x, -LENGTH / 2, LENGTH / 2));
const drop = (x: number): number =>
  -.0078 * x - .42 * smooth(-11, -5, x) - .16 * smooth(16, 22, x) + .10 * smooth(-19, -12, x) - .12 * smooth(-31, -25, x);

/** How far a point is across the channel: -1 at the sandbar's edge, 1 under the forest. */
export const across = (x: number, z: number): number => (z - middle(x)) / half(x);

/** A bar of sand on the inside of the bend. 1 on its crown. */
export function sandbar(x: number, z: number): number {
  const along = (x - 11) / 13.5, side = (z - (middle(x) - half(x) - 1.5)) / 4.7;
  return clamp(1 - Math.hypot(along, side) ** 2.2);
}

/** The low line behind the bar where water drains back to the river. 1 along its middle. */
export function hollow(x: number, z: number): number {
  const off = (z - (middle(x) - half(x) - 3.5 - 1.0 * Math.sin(x * .42 + .6))) / (.62 + .3 * Math.sin(x * .7));
  return Math.exp(-off * off) * smooth(0, .22, sandbar(x, z));
}

/** Where the bank behind the bar begins to climb, in metres from the water's ordinary edge. */
export const behind = (x: number): number => 5.4 * Math.sqrt(Math.max(0, 1 - ((x - 11) / 15) ** 2)) * smooth(-4, 1, x);
/** About how high the surface stands. The solver knows better, but only on the graphics card. */
export const surface = (x: number): number => fall(x) - .02;

export function ground(x: number, z: number): number {
  // The steps in the bed run askew, so rapids do not cross the river in a straight line.
  const floor = fall(x + 7 * rough(z * .16 + 3, x * .05, 2) + .22 * z), d = across(x, z), edge = (Math.abs(d) - 1) * half(x);
  const wander = rough(x * .11 + 40, z * .11, 3);
  // The current keeps the outside of the bend deep and leaves shingle on the inside.
  // Below the rapid the river has dug a pool, where it runs calm.
  const pool = .5 * smooth(-5.5, -.5, x) * smooth(17, 8, x);
  const depth = (.62 + pool + .34 * smooth(-.5, .75, d) + wander * .7) * (1 - smooth(.62, 1.02, Math.abs(d)));
  const shingle = rough(x * .9, z * .9, 4) * .34 + Math.abs(rough(x * .37 + 9, z * .37, 3)) * .32;
  let y = floor - depth + shingle * (1 - .4 * smooth(.8, 1.3, Math.abs(d)));
  if (d > 0) {
    // An undercut bank, then the hill that carries the forest.
    y += 1.9 * smooth(-.4, 2.4, edge) + .75 * smooth(2, 5, edge) + clamp(edge - 2.2, 0, 21) * (.36 + .13 * noise(x * .06, 3.3))
      + rough(x * .16, z * .16, 4) * 2.6 * smooth(1, 9, edge);
  } else {
    const bar = sandbar(x, z), rise = edge - behind(x);
    y += .85 * smooth(-1.6, 2.6, edge) * (1 - .55 * bar) + 1.5 * smooth(.6, 3.6, rise) + Math.max(0, rise - 2.5) * .3
      + rough(x * .18 + 70, z * .18, 4) * 1.7 * smooth(1.5, 8, rise);
    // A back channel that drains the sand, and the ripples that high water left behind.
    y += bar * (.24 + .2 * rough(x * .5, z * .5, 3) + .012 * Math.sin((z * 1.6 + x * .5 + 2 * noise(x * .5, z * .5)) * 5.2));
    y -= .2 * hollow(x, z);
  }
  return y;
}
