// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { duration, view, footfalls, leadIn } from './walk.ts';
import { railSound, nose } from './rail.ts';
export const rate = 48000;
// Generate one repeatable stereo bed for the interactive player and the film export.
export function soundtrack() {
  const length = Math.round(duration * rate);
  const data = new Float32Array(length * 2);
  let seed = 229,
    air = 0,
    low = 0,
    brake = 0;
  const train = railSound(rate);
  function noise() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  }
  const tau = Math.PI * 2,
    sin = Math.sin;
  let yaw = 0,
    bearing = 0,
    landing = -1;
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    if (i % 240 === 0) {
      const [x, west, heading] = view(t);
      yaw = (heading * tau) / 360;
      bearing = Math.atan2(-5.915 - x, -Math.max(-1, nose(t) + west));
    }
    while (landing + 1 < footfalls.length && footfalls[landing + 1][0] <= t) landing++;
    const foot = landing < 0 ? 1 : t - footfalls[landing][0];
    const gain = landing < 0 ? 0 : footfalls[landing][2];
    const side = landing % 2 === 0 ? 1 : -1;
    const white = noise();
    air += 0.046 * (white - air);
    low += 0.011 * (white - low);
    brake += 0.29 * (white - brake);
    const rail = train(t, i, white);
    const shoes =
      gain *
        (1 - Math.exp(-foot * 143)) *
        Math.exp(-foot * 19) *
        (0.112 * sin(tau * (96 + 4 * side - 93 * foot) * foot) + 0.51 * low + 0.155 * air) +
      gain * 0.014 * (brake - air) * Math.exp(-(((foot - 0.116) / 0.035) ** 2));
    const city = 0.032 * low + 0.01 * air + 0.003 * sin(50 * tau * t) + 0.002 * sin(101 * tau * t);
    const fade = Math.min(1, t * 8, (duration - t) * 8);
    const fan = Math.exp(-(((t - leadIn - 5.95) / 0.55) ** 2)) * (0.008 * sin(146 * tau * t) + 0.005 * air);

    const left = -0.39 * Math.sin(bearing - yaw);
    for (let ch = 0; ch < 2; ch++) {
      data[2 * i + ch] =
        fade *
        (city +
          shoes * (1 + side * (ch ? 0.13 : -0.13)) +
          (rail + fan) * (1 + (ch ? -left : left)) +
          noise() * 0.0006);
    }
  }
  return data;
}
