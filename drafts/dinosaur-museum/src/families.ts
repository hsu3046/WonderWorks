// SPDX-License-Identifier: GPL-3.0-only
import { Color } from 'three';
import { herds, type Runner } from './gait.ts';
import type { Specimen } from './specimens.ts';

// Metres to either side of the trail and behind the leader, relative size,
// response delay, and seconds per slow drift towards and away from its flank.
type Place = [lane: number, behind: number, relativeSize: number, delay: number, pulse: number];
const families: Record<string, Place[]> = {
  trike: [
    [-2.8, 5.95, 0.45, 0.39, 10.7],
    [2.7, 1.95, 0.58, 0.92, 13.8],
    [-0.45, 10.4, 0.89, 1.26, 16.1],
  ],
  para: [
    [-2.95, 5.6, 0.53, 0.42, 11.5],
    [2.55, 2.15, 0.44, 0.7, 9.2],
    [0.1, 10.45, 0.92, 1.34, 15.3],
  ],
  styra: [
    [-2.05, 1.2, 0.49, 0.74, 12.5],
    [2.15, 2.25, 0.59, 0.34, 10.9],
    [0.1, 6.4, 0.86, 1.1, 14.1],
  ],
  stego: [
    [2.9, 1.2, 0.48, 0.33, 11.9],
    [-0.4, 9.5, 0.87, 1.51, 15.4],
  ],
  brachio: [
    [-3.75, 1.65, 0.39, 0.52, 14.8],
    [4.3, 4.85, 0.51, 1.45, 17.3],
  ],
};
export function members(s: Specimen, outdoor: boolean): (Runner | undefined)[] {
  if (outdoor && s.id === 'pteranodon')
    return [1, 0.89, 1.065].map((scale) => ({ scale, lane: 0, dx: 0, dz: 0, pulse: 1, delay: 0 }));
  const places = outdoor && families[s.id];
  if (!places) return herds[s.id] ?? [undefined];
  const lead: Place = [0, 0, 1, 0, 1];
  return [lead, ...places].map(([lane, behind, size, delay, pulse]) => ({
    dx: 0,
    dz: 0,
    lane,
    behind,
    scale: size * (s.scale ?? 1),
    delay,
    pulse,
  }));
}

// Per-instance linear multipliers. Each family retains its species' markings.
// A little more warmth in juveniles, olive and cooler umber in the adults.
const young = [
  [1.23, 1.083, 0.86],
  [1.12, 1.105, 0.98],
];
const mature = [
  [0.92, 1.035, 0.91],
  [1.075, 0.947, 0.88],
  [0.86, 0.91, 0.978],
];
export function coatTint(id: string, index: number, juvenile: boolean) {
  if (!index) return new Color(1, 1, 1);
  const palette = juvenile ? young : mature;
  const [r, g, b] = palette[(id.charCodeAt(0) + index) % palette.length];
  return new Color(r, g, b);
}
