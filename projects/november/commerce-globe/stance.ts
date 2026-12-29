// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Quaternion, Vector3 } from 'three';
import type { Inputs, Rider } from './physics.ts';
import { bailDuration, flips } from './tricks.ts';

export const thighLength = 0.362,
  shinLength = 0.346;
const reach = thighLength + shinLength - 0.006;
/** From the sole of a shoe to its ankle. */
export const ankleHeight = 0.101;
/** From the seat of the trousers to the hips. */
const seat = 0.1;
const { PI } = Math;
export const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, dt: number, rate: number) => mix(a, b, 1 - Math.exp(-rate * dt));

/** Strokes a second while the skater pushes. */
export const cadence = (speed: number) => 1.08 + 0.033 * speed;
/** Whether the rear foot can reach the ground to push. */
export const kicks = (r: Rider, input: Inputs) =>
  input.push &&
  !input.brake &&
  r.grounded &&
  r.railPrep < 0.05 &&
  !r.grinding &&
  !r.manual &&
  !r.bail &&
  Math.abs(r.bank) < 0.35 &&
  Math.abs(r.pitch) < 0.46;

/** The deck as the feet find it, in the frame of the rider: level with the board, but never flipping. */
export interface Footing {
  position: Vector3;
  quaternion: Quaternion;
  /** Height of the grip tape above the ground. */
  sole: number;
}

/** Height of a point of the figure over the park, along the figure's own upright. Infinite over water. */
export type Above = (point: Vector3) => number;

/** 0 on the deck, 1 clear of it: the feet are away between the flick and the catch. */
export function clear(r: Rider, caught: number) {
  return r.trick ? smooth(r.phase / 0.1) * (1 - smooth((r.phase - caught) / (1 - caught))) : 0;
}
/** How far down a fall is. The skater slides, then steps back on the board. */
export function fallen(r: Rider) {
  if (!r.bail) return 0;
  const q = 1 - r.bail / bailDuration;
  return smooth(q / 0.14) * (1 - smooth((q - 0.56) / 0.32));
}

export function stance() {
  const hips = new Vector3(),
    axis = new Vector3(),
    bend = new Vector3(),
    free = new Vector3(),
    level = new Quaternion();
  const legs = [-1, 1].map((side) => ({
    side,
    hip: new Vector3(),
    knee: new Vector3(),
    foot: new Vector3(),
    yaw: 0,
    /** The toes point down with a positive flex. */
    flex: 0,
    tilt: new Quaternion(),
  }));
  let phase = 0,
    weight = 0,
    tuck = 0,
    compression = 0,
    lean = 0,
    switched = 0,
    balance = 0,
    time = 0;
  const state = {
    hips,
    legs,
    /** Towards the toes. */
    lean: 0,
    crouch: 0,
    tuck: 0,
    stroke: 0,
    push: 0,
    /** 0 with the right shoulder ahead, 1 with the left. */
    switched: 0,
    /** Arms spread for balance, and how much they flail. */
    balance: 0,
    flail: 0,
    fall: 0,
    clear: 0,
    time: 0,
  };
  return (r: Rider, input: Inputs, deck: Footing, dt: number, reset = false, above: Above = (p) => p.y) => {
    if (reset) phase = weight = tuck = compression = lean = switched = balance = 0;
    time += dt;
    const kicking = kicks(r, input);
    weight = damp(weight, kicking ? 1 : 0, dt, kicking ? 13 : 24);
    phase = weight < 0.002 ? 0 : (phase + dt * cadence(r.speed)) % 1;
    const sweep = Math.sin(phase * 2 * PI);
    const reachOut = weight * smooth(phase * 5) * smooth((1 - phase) * 4);
    const plant = smooth((reachOut - 0.75) * 4) * smooth((phase - 0.19) * 7) * smooth((0.7 - phase) * 7);
    const lift = reachOut - plant;
    tuck = damp(tuck, r.grounded ? 0 : 0.48 + 0.52 * smooth((r.vy + 5) / 5), dt, 15);
    compression = damp(compression, r.impact, dt, r.impact > compression ? 24 : 10);

    // The upper body turns to the line of travel. Halfway through a spin the
    // other shoulder leads, and on a slide the chest faces down the rail.
    let ahead = (-r.spin + PI / 2) % (2 * PI);
    if (ahead < 0) ahead += 2 * PI;
    let target = Math.min(1, Math.max(0, (ahead - PI / 2) / PI));
    if (r.grind === 'boardslide')
      target = (r.aim - r.spinFrom) * r.lead < 0 ? 0.5 : r.lead > 0 ? 0 : 1;
    switched = damp(switched, target, dt, 11);
    const way = 1 - 2 * switched;
    lean = damp(lean, r.bail ? 0 : r.turn * way, dt, 10);

    const fall = fallen(r);
    const away = clear(r, 0.82);
    const steady = r.manual || r.grind ? 1 : 0;
    balance = damp(balance, steady, dt, 9);
    const crouch = Math.min(
      0.36,
      0.13 * r.railPrep +
        0.23 * compression +
        0.165 * tuck +
        0.072 * Math.abs(r.pitch) +
        0.04 * Math.abs(lean) +
        0.06 * balance +
        (r.grind === 'boardslide' ? 0.05 : 0) +
        0.11 * weight +
        0.073 * plant +
        0.07 * away +
        0.17 * r.reach +
        0.09 * smooth(r.wobble),
    );
    const standing = deck.sole + ankleHeight;
    const shake = smooth(r.wobble) * Math.sin(time * 19);
    // The weight goes over the wheels that carry it.
    const over =
      (r.manual ? -0.1 - 0.05 * r.tilt : 0) + (r.grind === 'nosegrind' ? 0.09 : r.grind === 'fiveO' ? -0.09 : 0);
    hips.set(
      0.055 * lean - 0.058 - 0.064 * crouch + weight * 0.087 + 0.045 * shake,
      standing + 0.629 - crouch,
      way * (-0.012 + 0.064 * weight - 0.08 * tuck * (1 - away)) + r.lead * over * balance,
    );
    hips.x = mix(hips.x, -0.08, fall);
    hips.y = mix(hips.y, seat, fall);
    hips.z = mix(hips.z, -0.2 * r.lead, fall);
    // The park is not flat. Sit and slide on it, not in it.
    if (fall) hips.y += fall * Math.max(0, seat - above(hips));

    let hipHeight = hips.y;
    const turning = r.trick ? flips[r.trick] : undefined;
    // The front foot is off the edge first, a moment after the tail hits.
    const flick = turning ? smooth(r.phase / 0.07) * (1 - smooth((r.phase - 0.1) / 0.24)) : 0;
    const slide = r.jumped && !r.grounded ? smooth(r.air / 0.09) * (1 - smooth((r.air - 0.16) / 0.2)) : 0;
    for (const leg of legs) {
      const { side, foot, hip, tilt } = leg;
      const back = side !== r.lead;
      foot.set(-0.036, standing, side * 0.275);
      if (!back) foot.z += r.lead * 0.05 * slide;
      foot.applyQuaternion(deck.quaternion).add(deck.position);
      tilt.copy(deck.quaternion);
      leg.flex = back ? 0.35 * slide : 0;
      if (turning) {
        // Both knees come up out of the way of the board and wait above the bolts.
        const high = turning.flip ? 0.185 : 0.1;
        free.set(-0.03, standing + high - (back ? 0.02 : 0), side * 0.25);
        if (back) {
          free.x -= Math.sign(turning.shove) * r.lead * 0.13 * flick;
          free.y -= 0.05 * flick;
        } else if (turning.flip) {
          const out = -Math.sign(turning.flip);
          free.x += out * 0.17 * flick;
          free.z += r.lead * 0.11 * flick;
          free.y -= 0.075 * flick;
          leg.flex = -out * 0.65 * flick;
        }
        const off = clear(r, back ? 0.86 : 0.8);
        foot.lerp(free, off);
        tilt.slerp(level, off);
      }
      if (back) {
        // The rear shoe clears the rail of the deck before it drops to the
        // pavement, drives backwards and recovers.
        foot.x += 0.35 * reachOut;
        foot.y += lift * 0.085 - plant * (deck.sole - 0.003);
        foot.z += r.lead * reachOut * (0.196 + 0.3 * sweep);
      }
      leg.yaw = mix(side > 0 ? 0.91 : 1.34, side > 0 ? PI - 1.34 : PI - 0.91, switched);
      leg.yaw -= r.lead * (back ? 1.27 * reachOut : 0.59 * weight);
      if (fall) {
        foot.x = mix(foot.x, back ? 0.2 : 0.02, fall);
        foot.y = mix(foot.y, ankleHeight + (back ? 0.03 : 0.015), fall);
        foot.z = mix(foot.z, r.lead * (back ? 0.3 : 0.43), fall);
        leg.yaw = mix(leg.yaw, r.lead > 0 ? 0.3 : PI - 0.3, fall);
        const toe = above(free.set(Math.sin(leg.yaw), 0, Math.cos(leg.yaw)).multiplyScalar(0.16).add(foot));
        foot.y += fall * Math.max(0, ankleHeight + 0.015 - above(foot), 0.08 - toe);
        leg.flex = mix(leg.flex, -0.55, fall);
        tilt.slerp(level, fall);
      }
      hip.set(-side * 0.054, 0, side * 0.102);
      const dx = hips.x + hip.x - foot.x,
        dz = hips.z + hip.z - foot.z;
      hipHeight = Math.min(hipHeight, foot.y + Math.sqrt(Math.max(0, reach * reach - dx * dx - dz * dz)));
    }
    hips.y = hipHeight;
    for (const { side, foot, hip, knee, yaw } of legs) {
      hip.add(hips);
      axis.subVectors(foot, hip);
      const d = Math.min(axis.length(), reach);
      axis.normalize();
      // Intersect the thigh and shin spheres in the plane of the toes.
      const along = (d * d + thighLength ** 2 - shinLength ** 2) / (2 * d);
      // Someone who sits on the ground has the knees up.
      bend.set(Math.sin(yaw), 2.4 * fall, Math.cos(yaw) + side * 0.27);
      bend.addScaledVector(axis, -axis.dot(bend)).normalize();
      knee
        .copy(hip)
        .addScaledVector(axis, along)
        .addScaledVector(bend, Math.sqrt(Math.max(0, thighLength ** 2 - along ** 2)));
    }
    state.tuck = tuck;
    state.lean = lean;
    state.crouch = standing + 0.629 - hipHeight;
    state.stroke = weight * sweep;
    state.push = weight;
    state.switched = switched;
    state.balance = Math.max(balance, r.trick ? 0.8 : 0);
    state.flail = smooth(r.wobble) + (r.manual ? 0.5 * Math.abs(r.tilt) : 0);
    state.fall = fall;
    state.clear = away;
    state.time = time;
    return state;
  };
}
