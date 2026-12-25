// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Two square pieces of water surface that repeat without a seam. Each texel holds the slope in x
// and z, the squared slope and the height, all scaled to a spread of one. Smaller mip levels
// average the slope away but keep its square, so distant water knows how rough it is.
import {DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat} from 'three';
import {random} from './land';

const SIZE = 512;

function tile(height: Float32Array, anisotropy: number): DataTexture {
  const data = new Uint16Array(SIZE * SIZE * 4), slopes = new Float32Array(SIZE * SIZE * 2);
  let mean = 0, spread = 0, steep = 0;
  for (const h of height) mean += h / height.length;
  for (let j = 0, k = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++, k++) {
    const x = height[j * SIZE + (i + 1) % SIZE]! - height[j * SIZE + (i + SIZE - 1) % SIZE]!;
    const y = height[(j + 1) % SIZE * SIZE + i]! - height[(j + SIZE - 1) % SIZE * SIZE + i]!;
    slopes[k * 2] = x;
    slopes[k * 2 + 1] = y;
    spread += (height[k]! - mean) ** 2;
    steep += (x * x + y * y) / 2;
  }
  spread = Math.sqrt(spread / height.length);
  steep = Math.sqrt(steep / height.length);
  const half = DataUtils.toHalfFloat;
  for (let k = 0; k < height.length; k++) {
    const x = slopes[k * 2]! / steep, y = slopes[k * 2 + 1]! / steep;
    data[k * 4] = half(x);
    data[k * 4 + 1] = half(y);
    data[k * 4 + 2] = half(Math.min(x * x + y * y, 200));
    data[k * 4 + 3] = half((height[k]! - mean) / spread);
  }
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat, HalfFloatType, undefined, RepeatWrapping, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, anisotropy);
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Ripples: many small waves of every direction on top of each other. */
export function ripples(): DataTexture {
  const height = new Float32Array(SIZE * SIZE), next = random(41);
  for (let n = 0; n < 72; n++) {
    const long = 2.4 * 26 ** next(), turn = next() * Math.PI * 2;
    const a = Math.round(long * Math.cos(turn)), b = Math.round(long * Math.sin(turn));
    const size = 1 / Math.max(1, Math.hypot(a, b)) ** 1.35, phase = next() * Math.PI * 2;
    if (!a && !b) continue;
    const column = new Float32Array(SIZE * 2);
    for (let i = 0; i < SIZE; i++) {
      column[i * 2] = Math.cos(a * i / SIZE * Math.PI * 2 + phase) * size;
      column[i * 2 + 1] = Math.sin(a * i / SIZE * Math.PI * 2 + phase) * size;
    }
    for (let j = 0, k = 0; j < SIZE; j++) {
      const c = Math.cos(b * j / SIZE * Math.PI * 2), s = Math.sin(b * j / SIZE * Math.PI * 2);
      for (let i = 0; i < SIZE; i++, k++) height[k]! += column[i * 2]! * c - column[i * 2 + 1]! * s;
    }
  }
  return tile(height, 4);
}

/** Broken water: sharp crests with round hollows between them. */
export function chop(): DataTexture {
  const height = new Float32Array(SIZE * SIZE), next = random(97);
  let size = 1;
  for (let cells = 5; cells <= 80; cells *= 2, size *= .52) {
    const turns = Float32Array.from({length: cells * cells * 2}, () => 0);
    for (let k = 0; k < cells * cells; k++) {
      const a = next() * Math.PI * 2;
      turns[k * 2] = Math.cos(a);
      turns[k * 2 + 1] = Math.sin(a);
    }
    for (let j = 0, k = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++, k++) {
      const x = i / SIZE * cells, y = j / SIZE * cells, a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b;
      const c = (a + 1) % cells, d = (b + 1) % cells;
      const dot = (p: number, q: number, r: number, s: number) => turns[(q * cells + p) * 2]! * r + turns[(q * cells + p) * 2 + 1]! * s;
      const e = u * u * u * (u * (u * 6 - 15) + 10), f = v * v * v * (v * (v * 6 - 15) + 10);
      const low = dot(a, b, u, v) * (1 - e) + dot(c, b, u - 1, v) * e, high = dot(a, d, u, v - 1) * (1 - e) + dot(c, d, u - 1, v - 1) * e;
      height[k]! += (1 - Math.sqrt((low * (1 - f) + high * f) ** 2 * 4 + .012)) * size;
    }
  }
  // Foam is drawn out along the current by the filter, which needs the longer reach.
  return tile(height, 8);
}
