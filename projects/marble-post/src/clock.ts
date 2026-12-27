// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Left column is screen time and right column is time on the workbench.
// Vary the projector, never the forces. The quick transfer between the
// pendulums is held long enough to read in the default cut.
import { cue as c } from './cues.ts';
import { end } from './track.ts';

// While zooming, a late render must not make an already audible fragment
// play twice. Keep the display clock smooth through normal audio quantisation.
// After a brief stall, close the larger gap first, then ease out the residual.
export function frameStep(dt: number, elapsed: number, audioHead?: number) {
  const step = Math.min(dt, 0.09);
  if (!dt || audioHead === undefined || dt > 0.42) return step;
  const gap = audioHead - (elapsed + step);
  const distance = Math.abs(gap);
  // A seek, tab suspension or longer freeze gets a fresh soundtrack instead.
  if (distance <= 0.012 || distance > 0.42) return step;
  const residual = Math.min(0.035, 0.012 + (distance - 0.012) * Math.exp(-12 * dt));
  return Math.max(0, step + gap - Math.sign(gap) * residual);
}

const knots = [
  [0, 0],
  [1.46, c.vane - 0.15],
  [2.51, c.vane + 0.23],
  [3.03, c.first],
  [5.59, c.blue],
  [8.65, c.coil + 0.02],
  [10.65, c.coil + 1.08],
  [17.58, c.exit - 0.1],
  [18.6, c.pan - 0.02],
  [20.05, c.pan + 0.48],
  [21.53, c.strike - 0.1],
  [22.04, c.strike - 0.013],
  [23.04, c.green + 0.015],
  [23.52, c.green + 0.15],
  [24.85, c.bend],
  [27, c.drum - 0.3],
  [27.9, c.drum],
  [28.83, c.rim + 0.02],
  [31, c.rim + 1.6],
  [35.88, c.scale - 0.58],
  [36.72, c.scale - 0.18],
  [37.55, c.scale + 0.054],
  [38.41, c.scale + 0.4],
  [42.73, c.button - 0.106],
  [44.08, c.button + 0.385],
  [46, end],
];
export const filmLength = knots[knots.length - 1][0];
const slopes = knots.slice(1).map(([x, y], i) => (y - knots[i][1]) / (x - knots[i][0]));
const tangent = knots.map((_, i) => {
  if (!i) return slopes[i];
  if (i === slopes.length) return slopes[i - 1];
  return 2 / (1 / slopes[i - 1] + 1 / slopes[i]);
});
export function simulationTime(s: number) {
  if (s <= 0) return 0;
  if (s >= filmLength) return end;
  const i = knots.findIndex(k => k[0] > s) - 1;
  const [a, x] = knots[i],
    [b, y] = knots[i + 1],
    f = (s - a) / (b - a);
  return x + (y - x) * f * f * (3 - 2 * f) + (b - a) * f * (1 - f) * ((1 - f) * tangent[i] - f * tangent[i + 1]);
}
export function filmTime(t: number) {
  if (t <= 0) return 0;
  if (t >= end) return filmLength;
  let a = 0,
    b = filmLength;
  for (let i = 0; i < 28; i++) {
    const v = (a + b) / 2;
    if (simulationTime(v) < t) a = v;
    else b = v;
  }
  return (a + b) / 2;
}
