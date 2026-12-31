// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The trouser legs of the model came out sturdy: the thighs were 19 cm wide and touched each other. Here they are taken
// in to the proportions of somebody who walks for a living, on the points of the model, before anything moves.
import {Vector3} from 'three';
import {CLOSER, longer, rest} from './rest.ts';
import {clamp, keyed, mix, smooth} from './signal.ts';

const hip = rest('thighL');
/** Height against the hip joint, and what is left of the width there. The hem stays, because the ankle fills it. */
const width = keyed([[-.8, 1], [-.74, .96], [-.62, .9], [-.52, .88], [-.41, .86], [-.3, .83], [-.18, .82], [-.09, .86], [-.02, .92], [.06, .97], [.12, 1]]);
const depth = keyed([[-.8, 1], [-.74, .97], [-.62, .92], [-.52, .9], [-.41, .88], [-.3, .86], [-.18, .86], [-.09, .9], [-.02, .95], [.06, .98], [.12, 1]]);
/** The middle of the leg from front to back: under the seat, at the knee, and in the calf, which lies further back. */
const middle = keyed([[-.8, -.038], [-.58, -.035], [-.48, -.02], [-.38, -.006], [-.23, .001], [-.13, 0], [-.03, -.016], [.12, .004]]);
/** How much is left of the legs, for whatever has to lie on them. */
export const slim = (y: number): number => (width(y - hip.y) + depth(y - hip.y)) / 2;

/** Move one point of the modelled body, in the pose in which it was modelled. */
export function tailor(p: Vector3): Vector3 {
  const y = p.y - hip.y; if (y > .12) return p;
  const side = Math.sign(p.x), x = Math.abs(p.x);
  // Above the fork the hips are taken in towards the middle of the body. Below it each leg keeps its own axis, and light comes between the two.
  const fork = smooth((-.04 - y) / .1), free = mix(smooth(x / .03), 1, smooth((-.1 - y) / .06));
  const axis = (hip.x + CLOSER) * fork * free, z = hip.z + middle(y);
  // Then both legs move in, all of the leg below the fork and nothing on the seam or above the hips.
  const inward = CLOSER * smooth((.1 - y) / .16) * mix(smooth(x / .07), 1, fork);
  p.x = side * (axis + (x - axis) * width(y) - inward); p.z = z + (p.z - z) * depth(y); p.y = longer(p.y);
  return p;
}
/**
 * The sleeves were modelled as wide as a hand is long, and beside the arm. From the middle of the forearm on they are taken in around the
 * bone. `middle` is how far beside the bone the sleeve lay. The hand of the page is slimmer than the modelled one.
 */
export function cuff(p: Vector3, share: number, {wrist, way, middle}: Sleeve): Vector3 {
  const s = scratch.copy(p).sub(wrist).dot(way), k = share * smooth((s + .19) / .14); if (k <= 0) return p;
  scratch.addScaledVector(way, -s); return p.addScaledVector(scratch.sub(middle), (TAKEN - 1) * k).addScaledVector(middle, -k);
}
export interface Sleeve {wrist: Vector3; way: Vector3; middle: Vector3; /** From edge to edge. */ wide: number}
const TAKEN = .56, scratch = new Vector3();

/** Next to a body of these proportions the head looked a little large. It is made smaller about its joint, with everything that sits on it. */
export const HEAD = .95;
const top = rest('head');
/** `share` is how much of the point the head carries: the neck gives way between the two. */
export const smaller = (p: Vector3, share = 1): Vector3 => p.lerp(top, (1 - HEAD) * share);
/** The same for how thick a leg is, as the coat feels it. */
export const taken = (radius: number, y: number): number => radius * clamp(slim(y), .7, 1);
