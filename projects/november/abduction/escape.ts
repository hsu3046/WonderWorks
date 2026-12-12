// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import { CubicInterpolant, Euler, MathUtils, Quaternion, Vector3, ZeroSlopeEnding } from 'three';
import type { PerspectiveCamera } from 'three';

export const opening = [0, -15.29, 1.72, 14.84, 0, 2.91, -0.33] as const;
// The first impact is followed by one short rebound. Restore the opening
// scene only once the entire image, including film grain, is black.
export const impact = 70.92;
export const settled = 71.15;
export const closeEyes = settled + 1;
export const lightsOut = 73.6;
export const wake = lightsOut + 2;
export const duration = 76;

// Hold the fallen view while the lids close, then reveal the opening pose.
export function sceneTime(t: number) {
  return t >= lightsOut ? 0 : Math.min(t, settled);
}

export function blackout(t: number) {
  return MathUtils.smoothstep(t, closeEyes, lightsOut) * (1 - MathUtils.smoothstep(t, wake, duration));
}

// Time, eye position, yaw, pitch, bank (radians). Back away still facing the
// pasture, pivot at the last step, then round the sign at (-9.8, 13.08).
const route = [
  [63.95, 9.52, 1.66, 6.69, -1.42, 0.323, 0],
  [64.25, 9.33, 1.72, 6.72, -1.47, 0.38, -0.049],
  [64.52, 8.78, 1.57, 6.85, -1.41, 0.152, 0.041],
  [64.98, 8.09, 1.64, 7.08, -1.39, 0.015, -0.027],
  [65.36, 7.34, 1.54, 7.27, -1.36, 0.052, 0.018],
  [65.61, 6.89, 1.51, 7.47, -1.07, -0.066, 0.085],
  [66.02, 6.02, 1.49, 7.96, 0.21, -0.22, 0.155],
  [66.46, 4.55, 1.57, 8.85, 1.08, -0.116, -0.064],
  [67.29, 0.84, 1.55, 10.41, 1.43, -0.24, -0.03],
  [68.12, -3.32, 1.54, 12.14, 0.98, -0.107, 0.052],
  [68.68, -6.12, 1.56, 13.38, 0.43, -0.042, 0.012],
  [69.18, -8.44, 1.51, 14.56, 0.94, -0.26, -0.089],
  [69.55, -10.1, 1.43, 15.06, 0.39, -0.377, -0.126],
  [70.18, -12.71, 1.54, 15.37, -0.19, -0.123, 0.081],
  // Miss a step, buckle forward and land on one side on the wet paving.
  [70.38, -13.47, 1.43, 15.39, -0.32, -0.23, 0.021],
  [70.56, -14.09, 1.27, 15.32, -0.51, -0.41, -0.18],
  [70.75, -14.66, 0.84, 15.11, -0.69, -0.61, -0.65],
  [impact, -15.04, 0.146, 14.94, -0.88, -0.23, -1.35],
  [70.99, -15.13, 0.218, 14.87, -0.95, -0.055, -1.47],
  [71.08, -15.21, 0.135, 14.83, -0.92, -0.115, -1.51],
  [settled, -15.23, 0.132, 14.82, -0.93, -0.102, -1.52],
] as const;
const path = new CubicInterpolant(
  Float64Array.from(route, (key) => key[0]),
  new Float64Array(route.flatMap((key) => key.slice(1))),
  6,
);
path.settings = { endingStart: ZeroSlopeEnding, endingEnd: ZeroSlopeEnding };

// Contacts are uneven and alternate feet. Each impact compresses the stride
// and rebounds into the next one. No per-frame randomness on replay or seek.
const contacts = [
  64.12, 64.54, 64.97, 65.38, 65.72, 66.06, 66.39, 66.69, 67.02, 67.31, 67.58, 67.89, 68.17, 68.49, 68.76,
  69.04, 69.33, 69.66, 69.93, 70.24, 70.56,
];
const ease = MathUtils.smootherstep;
const eye = new Vector3();
const angles = new Euler(0, 0, 0, 'YXZ');
const rotation = new Quaternion();

export function escape(camera: PerspectiveCamera, t: number) {
  if (t <= route[0][0]) return 0;
  const blend = ease(t, route[0][0], 64.34);
  const [px, py, pz, heading, tilt, bank] = path.evaluate(t);
  let i = 1;
  while (i < contacts.length - 1 && contacts[i]! < t) i++;
  const phase = Math.PI * MathUtils.clamp((t - contacts[i - 1]!) / (contacts[i]! - contacts[i - 1]!), 0, 1);
  const sprint = ease(t, 65.35, 66.76) * (1 - ease(t, 70.32, impact));
  const power = (0.47 + 0.53 * sprint) * ease(t, 64.1, 64.43) * (1 - ease(t, 70.22, 70.56));
  const side = Math.cos(phase) * (i % 2 ? -1 : 1);
  const bounce = -Math.cos(phase * 2);
  const strength = power * (1 + 0.22 * Math.sin(14.4 * t) + 0.11 * Math.sin(7.31 * t));
  eye.set(px!, py! + 0.093 * bounce * strength, pz! + 0.106 * side * strength);
  angles.set(
    tilt! + strength * (0.044 * bounce + 0.019 * Math.sin(14.7 * t) + 0.009 * Math.sin(29.4 * t)),
    heading! + power * (0.037 * side + 0.026 * Math.sin(8.82 * t)),
    bank! + strength * (0.066 * side + 0.027 * Math.sin(13.2 * t + 0.8)),
  );
  camera.position.lerp(eye, blend);
  camera.quaternion.slerp(rotation.setFromEuler(angles), blend);
  return 8 * sprint + 3 * power;
}
