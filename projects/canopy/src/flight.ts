// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export const duration = 18;
export const travel = 27;
export const focal = 0.72;
export const phase = (t: number) => (2 * Math.PI * t) / duration;

// Measured in the square composition, from the top left. Angles in radians.
// Shoulder centre, gliding span, bank, sun centre.
const track = [
  [653, 351, 310, -0.06, 486, 378],
  [620, 374, 304, 0.05, 480, 362],
  [578, 398, 293, 0.18, 486, 350],
  [532, 417, 273, 0.04, 496, 337],
  [488, 438, 265, -0.21, 505, 329],
  [450, 448, 262, -0.26, 520, 325],
  [421, 448, 269, -0.29, 535, 326],
  [404, 431, 280, -0.28, 550, 333],
  [401, 397, 298, -0.21, 561, 344],
  [424, 348, 321, -0.08, 569, 360],
  [460, 288, 345, 0.15, 571, 373],
  [507, 228, 362, 0.38, 563, 387],
  [554, 184, 370, 0.42, 550, 395],
  [597, 161, 383, 0.41, 537, 401],
  [646, 180, 376, 0.33, 519, 404],
  [688, 233, 362, 0.26, 503, 403],
  [696, 286, 344, 0.19, 491, 399],
  [685, 325, 323, 0.08, 487, 391],
];

export function flight(time: number) {
  const t = ((time % duration) + duration) % duration;
  const index = Math.floor(t);
  const f = t - index;
  function sample(i: number) {
    const a = track[(index + duration - 1) % duration][i];
    const b = track[index][i];
    const c = track[(index + 1) % duration][i];
    const d = track[(index + 2) % duration][i];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  }
  // Two short bursts separated by long glides. The wrists lag the shoulders.
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));
  const beat = (start: number, end: number, period: number) =>
    ease((t - start) / 0.53) * ease((end - t) / 0.68) * Math.cos((2 * Math.PI * (t - start)) / period);
  const stroke = beat(1.45, 5.65, 1.04) + beat(9.15, 14.05, 1.19);
  return {
    x: sample(0) / 1024,
    y: sample(1) / 1024,
    span: sample(2) / 1024,
    bank: sample(3),
    sx: sample(4) / 1024,
    sy: sample(5) / 1024,
    stroke,
  };
}

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
