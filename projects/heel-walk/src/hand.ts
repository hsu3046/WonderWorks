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
