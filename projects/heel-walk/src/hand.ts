// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The joints of the hand. It is a real one, scanned and sculpted, that was lying open: every digit was spread and bent a
// little already. So a pose is told here as the angles of a joint itself, and what the sample had is taken off again.
// Millimetres of the sample, left hand: x runs from the wrist to the middle knuckle, y towards the thumb, z out of the palm.
import {Vector3} from 'three';
import plan from './hand.json' with {type: 'json'};

/** Metres for a millimetre of the sample, whose hand is 192 long. */
export const SCALE = .00077;
export const names = ['thumb', 'index', 'middle', 'ring', 'little'] as const;
/** The three joints of every digit and its tip. */
export const chains = names.map(name => ({name, points: plan[name].map(p => new Vector3(...p))}));
/** Bone 0 is the forearm, bone 1 the hand, then three for every digit. */
export const BONES = 2 + names.length * 3;
/** The way the thumb bends: its nail looks to the side and not away from the palm. */
export const THUMB = new Vector3(.52, -.81, .28);

/** How one digit is held, in degrees: how far each of its three joints is bent, counted from a flat hand with straight fingers, and which way it points from the line of the middle knuckle, towards the thumb. */
export interface Held {bend: readonly [number, number, number]; side: number}
/** The thumb has no such line: `way` is where its first bone points, along the hand, to its side and out of the palm. */
export interface Shape {thumb: {way: readonly [number, number, number]; bend: readonly [number, number, number]}; fingers: readonly [Held, Held, Held, Held]}
/**
 * Two hands that somebody could have. No two fingers do the same: from the index finger to the little one they spread like a fan. The angles were read off the takes
 * “Rest” and “Cup” of Handcraft by Kevin Ngo (MIT) and then fitted to this hand and to her hip.
 */
export const shapes = {
  /** Nobody thinks of it. From finger to finger it closes a little more. */
  easy: {thumb: {way: [.77, .55, .32], bend: [0, 18, 13]}, fingers: [{bend: [12, 19, 9], side: -1}, {bend: [17, 24, 12], side: -6}, {bend: [21, 28, 13], side: -10}, {bend: [24, 31, 14], side: -16}]},
  /** Laid round something: the middle joints do the most and the thumb comes from the other side. The hand round a ball spreads wide. On a hip the two middle fingers stay together and the outer ones stand off a little. */
  cup: {thumb: {way: [.7, .32, .64], bend: [0, 24, 25]}, fingers: [{bend: [26, 50, 28], side: 3}, {bend: [20, 60, 36], side: -5}, {bend: [23, 60, 37], side: -8}, {bend: [24, 58, 36], side: -16}]},
} as const satisfies Record<string, Shape>;
