// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Vector3 } from 'three';
import type { Inputs, Rider } from './physics.ts';

export const thighLength = 0.362,
  shinLength = 0.346;
const reach = thighLength + shinLength - 0.006;
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const damp = (a: number, b: number, dt: number, rate: number) => a + (b - a) * (1 - Math.exp(-rate * dt));

/** Strokes a second while the skater pushes. */
export const cadence = (speed: number) => 1.08 + 0.033 * speed;
/** Whether the rear foot can reach the ground to push. */
export const kicks = (r: Rider, input: Inputs) =>
  input.push &&
  !input.brake &&
  r.grounded &&
  !r.grinding &&
  Math.abs(r.bank) < 0.35 &&
  Math.abs(r.pitch) < 0.46;

export function stance() {
  const hips = new Vector3(),
    axis = new Vector3(),
    bend = new Vector3();
  const legs = [-1, 1].map((side) => ({
    side,
    hip: new Vector3(),
    knee: new Vector3(),
    foot: new Vector3(),
    yaw: 0,
  }));
  let phase = 0,
    weight = 0,
    tuck = 0,
    compression = 0,
    lean = 0;
  const state = { hips, legs, lean: 0, crouch: 0, tuck: 0, stroke: 0, push: 0 };
  return (r: Rider, input: Inputs, dt: number, reset = false) => {
    if (reset) phase = weight = tuck = compression = lean = 0;
    const kicking = kicks(r, input);
    weight = damp(weight, kicking ? 1 : 0, dt, kicking ? 13 : 24);
    phase = weight < 0.002 ? 0 : (phase + dt * cadence(r.speed)) % 1;
    const sweep = Math.sin(phase * 2 * Math.PI);
    const reachOut = weight * smooth(phase * 5) * smooth((1 - phase) * 4);
    const plant = smooth((reachOut - 0.75) * 4) * smooth((phase - 0.19) * 7) * smooth((0.7 - phase) * 7);
    const lift = reachOut - plant;
    tuck = damp(tuck, r.grounded ? 0 : 0.48 + 0.52 * smooth((r.vy + 5) / 5), dt, 15);
    compression = damp(compression, r.impact, dt, r.impact > compression ? 24 : 10);
    lean = damp(lean, r.turn, dt, 10);
    const crouch = Math.min(
      0.25,
      0.23 * compression +
        0.165 * tuck +
        0.072 * Math.abs(r.pitch) +
        0.04 * Math.abs(lean) +
        (r.grinding ? 0.05 : 0) +
        0.11 * weight +
        0.073 * plant,
    );
    hips.set(
      0.055 * lean - 0.058 - 0.064 * crouch + weight * 0.087,
      0.944 - crouch,
      -0.012 + 0.064 * weight - 0.08 * tuck,
    );

    // The front foot stays planted. The rear shoe clears the rail of the
    // deck before it drops to the pavement, drives backwards and recovers.
    let hipHeight = hips.y;
    for (const { side, foot, hip } of legs) {
      const back = side < 0;
      foot.set(-0.036, 0.315, side * 0.275);
      if (back) {
        foot.x += 0.369 * reachOut;
        foot.y += lift * 0.101 - plant * 0.238;
        foot.z += reachOut * (0.196 + 0.3 * sweep);
      }
      hip.set(-side * 0.054, 0, side * 0.102);
      const dx = hips.x + hip.x - foot.x,
        dz = hips.z + hip.z - foot.z;
      hipHeight = Math.min(hipHeight, foot.y + Math.sqrt(Math.max(0, reach * reach - dx * dx - dz * dz)));
    }
    hips.y = hipHeight;
    for (const leg of legs) {
      const { side, foot, hip, knee } = leg;
      leg.yaw = side > 0 ? 0.91 - weight * 0.59 : 1.34 - reachOut * 1.27;
      hip.add(hips);
      axis.subVectors(foot, hip);
      const d = axis.length();
      axis.divideScalar(d);
      // Intersect the thigh and shin spheres in the plane of the toes.
      const along = (d * d + thighLength ** 2 - shinLength ** 2) / (2 * d);
      bend.set(Math.sin(leg.yaw), 0, Math.cos(leg.yaw) + side * 0.27);
      bend.addScaledVector(axis, -axis.dot(bend)).normalize();
      knee
        .copy(hip)
        .addScaledVector(axis, along)
        .addScaledVector(bend, Math.sqrt(Math.max(0, thighLength ** 2 - along ** 2)));
    }
    state.tuck = tuck;
    state.lean = lean;
    state.crouch = 0.944 - hipHeight;
    state.stroke = weight * sweep;
    state.push = weight;
    return state;
  };
}
