// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The action curves are timed from the first train cue. Film time includes the prelude.
export const leadIn = 8.45;
export const duration = 30.35;
type Key = readonly [number, ...number[]];
const mix = (a: number, b: number, x: number) => a + (b - a) * x;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (a: number, b: number, x: number) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const rad = Math.PI / 180;

// A short push-off, a sustained sprint, then shorter braking steps at the first door.
// The gap between the split pillars and the next support is the clear crossing.
const track: Key[] = [
  [-leadIn, -0.86],
  [-5.02, -0.67],
  [-2.61, -0.39],
  [0, -0.22],
  [2.12, -0.18],
  [3.42, -0.08],
  [3.91, 0],
  [4.45, 0.68],
  [5.25, 3.67],
  [6.6, 10.94],
  [8.65, 22.27],
  [10.98, 34.82],
  [12.69, 43.72],
  [14.79, 55.5],
  [17.16, 68.96],
  [17.92, 72.22],
  [18.54, 73.61],
  [19.1, 74.07],
  [19.58, 74.12],
];
const path: Key[] = [
  [-leadIn, 1.87],
  [-6.18, 1.92],
  [-3.02, 2.12],
  [-1.07, 2.04],
  [0, 1.96],
  [2, 2.03],
  [3.58, 1.86],
  [4.43, 1.78],
  [6.1, 2.11],
  [8.13, 2.45],
  [9.43, 2.51],
  [10.98, 2.48],
  [11.42, 1.89],
  [12.1, -0.49],
  [12.83, -1.77],
  [14.62, -2.22],
  [16, -2.02],
  [17.49, -2.19],
  [18.74, -2.49],
  [19.59, -2.57],
  [20.15, -2.68],
  [21.72, -2.83],
];
// Look into the last sunlight, snap toward the motor and lead the cab into the run.
const targets: Key[] = [
  [-leadIn, 76, -1.2],
  [-6.33, 71.9, 1.87],
  [-4.94, 66.6, 3.77],
  [-3.02, 49.72, 7.53],
  [-1.62, 43.65, 9.21],
  [0, 48, 7.87],
  [1.4, 54, 6.85],
  [1.96, 53.2, 6.35],
  [2.22, 48, 4.96],
  [2.47, 8, -2.5],
  [2.88, -108, -4.38],
  [3.23, -135, 0.72],
  [3.46, -128.4, 1.23],
  [3.95, -96, -0.94],
  [4.53, -54, -3.25],
  [5.26, -23.21, -4.78],
  [6.18, -5.3, -2.85],
  [7.35, -1.3, 0.72],
  [8.47, -2.5, -1.25],
  [9.5, -9.3, -2.65],
  [10.37, -4.6, 0.69],
  [10.98, -16, 0.13],
  [11.83, -34, -3.91],
  [12.43, -29, -1.87],
  [13.06, -17, 0.98],
  [14.23, -4, -1.92],
  [15.39, -1.32, 1.7],
  [16.34, -8.9, 0.11],
  [17.25, -12.82, -2.3],
  [17.93, -25, -1.65],
  [18.5, -51, 0.8],
  [19.14, -77.5, -4.32],
  [19.71, -77.2, -5.61],
  [20.15, -76.62, -6.6],
  [21.72, -75.78, -5.9],
];

// Shape-preserving cubic interpolation. A short symmetric shutter rounds acceleration
// changes without state, so stopping or scrubbing at any frame gives the identical pose.
function channel(keys: readonly Key[], field: number, shutter: number) {
  const slopes = keys.slice(1).map((b, i) => (b[field] - keys[i][field]) / (b[0] - keys[i][0]));
  const tangent = keys.map((_, i) => {
    const a = slopes[i - 1],
      b = slopes[i];
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
  function sample(time: number) {
    let i = 0;
    while (i + 2 < keys.length && time >= keys[i + 1][0]) i++;
    const a = keys[i],
      b = keys[i + 1],
      d = b[0] - a[0],
      u = clamp((time - a[0]) / d);
    return (
      mix(a[field], b[field], u * u * (3 - 2 * u)) +
      d * u * (1 - u) * ((1 - u) * tangent[i] - u * tangent[i + 1])
    );
  }
  return (t: number) =>
    (sample(t - 2 * shutter) +
      4 * sample(t - shutter) +
      6 * sample(t) +
      4 * sample(t + shutter) +
      sample(t + 2 * shutter)) /
    16;
}
const advance = channel(track, 1, 0.058),
  north = channel(path, 1, 0.102);
const gaze = channel(targets, 1, 0.082),
  elevation = channel(targets, 2, 0.104);

// Six footfalls to five beats at 156 BPM. A little asymmetry between feet keeps
// the shoe transients and the view locked together without a metronomic bounce.
export const footfalls: [number, number, number][] = [];
function step(t: number, weight: number) {
  footfalls.push([t + leadIn, advance(t), weight]);
}
step(3.87, 0.51);
step(4.3, 0.83);
for (let i = 0; i < 42; i++) {
  const t = 4.66 + (i * 50) / 156 + 0.014 * Math.sin(i * 0.72) + 0.004 * (i % 2);
  step(t, 0.99 + 0.067 * Math.sin(i * 1.1) - 0.05 * (i % 2));
}
step(18.12, 0.92);
step(18.43, 0.79);
step(18.76, 0.62);
step(19.15, 0.32);
const strideKeys: Key[] = [
  [3.39, -1, 0],
  ...footfalls.map(([t, , weight], i): Key => [t - leadIn, i, weight]),
  [19.56, footfalls.length, 0],
];
const phase = channel(strideKeys, 1, 0),
  weight = channel(strideKeys, 2, 0.066);
export function view(t: number) {
  const time = Math.min(duration, Math.max(0, t)) - leadIn;
  const forward = advance(time);
  const beat = phase(time) * Math.PI,
    load = weight(time);
  const yaw = gaze(time);
  const turning = (gaze(time + 0.14) - gaze(time - 0.14)) / 0.28;
  const lookBack = gaze(time - 0.23);
  const relative = (yaw - lookBack) * rad;
  const breath = Math.sin(1.76 * time + 0.52) + 0.27 * Math.sin(3.43 * time + 0.12);
  const launch = ease(3.43, 4.07, time) * (1 - ease(4.07, 5.7, time));
  const run = ease(3.9, 5.54, time) * (1 - ease(17.5, 19.16, time));
  const bank = ease(10.51, 11.51, time) - ease(11.51, 12.92, time);
  // Knees compress just after contact. The eyes compensate for head movement
  // while the shoulders lag behind the glance and lean into the crossing.
  const sway = load * (0.04 * Math.sin(beat - 0.56) + 0.004 * Math.sin(3 * beat - 0.9));
  const bob =
    load * (-0.034 * Math.cos(2 * beat - 0.97) - 0.004 * Math.cos(4 * beat - 1.45) + 0.002 * Math.sin(beat));
  const height =
    1.594 -
    0.094 * launch -
    0.031 * run +
    0.006 * breath +
    bob -
    0.066 * Math.exp(-(((time - 18.92) / 0.31) ** 2)) +
    0.014 * Math.sin(5.4 * time) * ease(18.8, 19.7, time);
  const x = north(time) + sway + 0.105 * Math.sin(yaw * rad) + 0.105 * Math.sin(relative);
  const heading = yaw - load * 0.39 * Math.sin(beat - 0.68) + 0.09 * Math.sin(time * 2.84 + 0.23);
  const pitch =
    elevation(time) + 0.11 * breath + load * (0.22 * Math.cos(2 * beat - 1.48) - 0.12 * Math.sin(beat));
  const roll =
    -0.009 * turning +
    0.12 * Math.sin(1.31 * time + 0.55) +
    1.54 * bank -
    0.86 * launch +
    0.52 * load * Math.sin(beat - 1.43);
  return [x, forward, heading, pitch, roll, height] as const;
}
