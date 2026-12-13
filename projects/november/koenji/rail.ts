// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The same braking curve drives the mesh, passing axles and descending motor pitch.
import { leadIn } from './walk.ts';
export const stopTime = leadIn + 18.36;
export const doorTime = stopTime + 0.46;
export function opening(t: number) {
  const u = Math.max(0, Math.min(1, (t - doorTime) / 1.19));
  return u * u * (3 - 2 * u);
}
// First glimpse through the sliding leaves. Start the exposure rise here,
// then let the light fill the frame as the doors finish travelling.
export function whiteout(t: number) {
  const u = Math.max(0, Math.min(1, (t - doorTime - 0.13) / 1.72));
  return u * (0.32 + u * (2.36 - 1.68 * u));
}
export const carLength = 20.04;
export const nose = (t: number) => -77.05 + 0.375 * Math.max(0, stopTime - t) ** 2;
export const velocity = (t: number) => 0.75 * Math.max(0, stopTime - t);

// Axle pairs cross a joint just upstream of the first column.
const strikes = Array.from({ length: 5 }, (_, car) =>
  [1.27, 3.37, 16.67, 18.77].map(
    (axle) => stopTime - Math.sqrt((77.05 + 1.8 - car * carLength - axle) / 0.375),
  ),
)
  .flat()
  .filter(Number.isFinite);

export function railSound(rate: number) {
  const turn = (2 * Math.PI) / rate;
  const { sin, exp } = Math;
  let motor = 0,
    wheels = 0,
    brake = 0,
    bass = 0,
    low = 0,
    mid = 0,
    high = 0,
    prev = 0;
  let next = 0,
    hit = -1,
    level = 0;
  const delays = [0.046, 0.083, 0.137].map((time) => Math.round(time * rate));
  const tail = new Float32Array(delays[2] + 1);
  return (t: number, i: number, noise: number) => {
    const speed = velocity(t),
      z = nose(t);
    if (next < strikes.length && t >= strikes[next]) {
      hit = strikes[next];
      level = (next % 2 ? 0.73 : 1) * Math.min(1, speed / 8.8);
      next++;
    }
    // Broadband air, rolling noise and low-frequency cabinet vibration.
    high += 0.34 * (noise - high);
    mid += 0.095 * (high - mid);
    low += 0.024 * (mid - low);
    bass += 0.008 * (low - bass);
    const grit = high - mid,
      air = mid - low,
      rumble = low - bass;
    const cab = 1 / Math.sqrt(1 + (z / 5.3) ** 2);
    const passing = 1 / (1 + exp((z - 2.7) * 0.6));
    const running = Math.min(1, speed / 5.2);
    const body = (0.064 + 0.86 * passing) * running;
    const jointTime = t - hit;
    const ring = (f: number) => sin(2 * Math.PI * f * jointTime);
    const knock =
      level *
      (1 - exp(-jointTime * 1750)) *
      (exp(-jointTime * 24) * (0.093 * ring(103) + 0.062 * ring(191) + 0.25 * air) +
        exp(-jointTime * 86) * (0.057 * ring(685) + 0.169 * grit) +
        exp(-jointTime * 13) * (0.014 * ring(938) + 0.017 * ring(454)));
    const passTone = 1 + 0.031 * Math.tanh(z / 5);
    motor += turn * (58 + speed * 34) * passTone;
    wheels += turn * (36 + speed * 2.7);
    brake += turn * (1290 + speed * 12 + 16 * sin(t * 18) + 8 * sin(t * 5));
    const whine =
      0.012 * sin(motor) +
      0.005 * sin(motor * 2.012) +
      0.0035 * sin(motor * 3.01) +
      0.009 * sin(motor * 0.508);
    const roll =
      body *
      (0.5 * rumble + 0.054 * air + 0.006 * grit + 0.023 * sin(wheels) + 0.013 * sin(2.03 * wheels) + whine);
    const surge =
      cab * running * (0.57 * rumble + 0.116 * air + 0.023 * grit + 0.005 * (noise - high) + whine * 1.54);
    const squeal =
      exp(-(((t - (stopTime - 1.32)) / 1.23) ** 2)) *
      running *
      (0.013 * sin(brake) + 0.006 * sin(brake * 1.502)) *
      (0.69 + 0.31 * sin(13 * t));
    const vent =
      t < stopTime - 0.2
        ? 0
        : (1 - exp(-(t - (stopTime - 0.2)) * 24)) *
          exp(-(t - (stopTime - 0.2)) * 3.75) *
          (0.092 * grit + 0.036 * (noise - high));
    const approach =
      exp(-(((t - leadIn - 2.53) / 0.89) ** 2)) *
      (0.035 * sin(motor * 0.501) + 0.015 * sin(motor * 1.02) + 0.013 * sin(1.93 * wheels));
    const u = t - doorTime;
    const slide =
      u < 0
        ? 0
        : (0.034 * air + 0.009 * sin(2 * Math.PI * (316 + 48 * u - 25 * u * u) * u)) *
            sin(Math.PI * opening(t)) +
          (exp(-u * 39) + exp(-Math.abs(u - 1.18) * 52)) *
            (0.068 * sin(2 * Math.PI * 126 * u) + 0.062 * grit);
    const dry = roll + surge + knock + squeal + vent + approach + slide;
    // Three early reflections from the metal canopy, damped to leave the station open.
    const tap = (n: number) => tail[(i + tail.length - delays[n]) % tail.length];
    prev += 0.23 * (dry - prev);
    const reverberation = 0.195 * tap(0) - 0.12 * tap(1) + 0.093 * tap(2);
    tail[i % tail.length] = prev + reverberation * 0.44;
    return dry + reverberation;
  };
}
