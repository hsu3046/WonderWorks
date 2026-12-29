// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Where the board is under the rider: rocked on an axle, turning through a
// flip, held in a hand, or rolling away after a fall.
import { Euler, Quaternion, Vector3 } from 'three';
import { wheelRadius, type Rider } from './physics.ts';
import { clear, smooth, type Footing } from './stance.ts';
import { bailDuration, leaning } from './tricks.ts';

/** Height of the flat underside, with the wheels on the ground. */
export const deckBottom = 0.112;
export const deckThickness = 0.017;
/** Height of the grip tape under a sole. */
export const soleHeight = deckBottom + deckThickness + 0.006;
export const axleZ = 0.285;
/** The board turns about its own middle, a little under the deck. */
const middle = deckBottom - 0.012;

/** How a hand tilts the board: nose up, and the toe edge up. */
const tweaks = {
  indy: [0.16, 0.3],
  mute: [0.24, 0.2],
  melon: [0.2, -0.34],
  nose: [0.52, 0],
  tail: [-0.3, 0],
} as const;
const X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1);

export function mount() {
  // Where the feet stand. The board itself may flip under it.
  const deck: Footing = { position: new Vector3(), quaternion: new Quaternion(), sole: soleHeight };
  const position = new Vector3(),
    quaternion = new Quaternion();
  const euler = new Euler(),
    turn = new Quaternion(),
    pivot = new Vector3(),
    moved = new Vector3();
  let nose = 0,
    edge = 0,
    lift = 0,
    clock = 0;
  return (b: Rider, dt: number, reset = false) => {
    clock += dt;
    const { grind, lead } = b;
    let tip = 0,
      side = 0,
      height = 0;
    if (b.manual) tip = 0.25 + 0.16 * b.tilt;
    // Trucks rest on the rail, or the bare deck does.
    if (grind) height = grind === 'boardslide' ? -deckBottom : 0.0125 - wheelRadius;
    if (grind === 'fiveO') tip = 0.24;
    if (grind === 'nosegrind') tip = -0.24;
    if (grind === 'boardslide') tip = 0.05 * Math.sin(b.ridden * 9);
    if (b.grab) {
      const [up, over] = tweaks[b.grab];
      tip = up * b.reach;
      side = over * b.reach;
      height = 0.13 * b.reach;
    }
    side += 0.13 * smooth(b.wobble) * Math.sin(clock * 21);
    const settled = reset ? 1 : 1 - Math.exp(-20 * dt);
    nose += (tip - nose) * settled;
    edge += (side - edge) * settled;
    // Settle the centre of the deck onto the steel as the quarter-turn finishes.
    if (b.runIn) lift = -deckBottom * smooth((0.12 - b.eta) / 0.1);
    else lift += (height - lift) * settled;
    // The tail snaps down and the nose jumps up before the front foot levels it.
    const pop = b.runIn
      ? 0.38 * smooth(b.air / 0.045) * (1 - smooth((b.air - 0.05) / 0.12))
      : b.jumped && !b.grounded
        ? 0.62 * smooth(b.air / 0.05) * (1 - smooth((b.air - 0.07) / 0.2))
        : 0;
    deck.quaternion.setFromEuler(euler.set(-lead * (nose + pop), 0, edge, 'XYZ'));
    pivot.set(0, wheelRadius, b.grab ? 0 : nose + pop >= 0 ? -lead * axleZ : lead * axleZ);
    deck.position.copy(pivot).sub(moved.copy(pivot).applyQuaternion(deck.quaternion));
    deck.position.y += lift;
    if (b.nose) {
      // Up and down are along the line of travel, whichever way the rider has spun.
      turn.setFromAxisAngle(moved.copy(X).applyAxisAngle(Y, -b.spin), (leaning - 1) * b.nose);
      deck.quaternion.premultiply(turn);
      pivot.set(0, middle, 0);
      deck.position.sub(pivot).applyQuaternion(turn).add(pivot);
    }

    // The board flips the same way for the rider whichever end is ahead.
    quaternion.copy(deck.quaternion).multiply(turn.setFromAxisAngle(Y, b.shove));
    quaternion.multiply(turn.setFromAxisAngle(Z, b.flip * (Math.cos(b.shoveFrom) < 0 ? -1 : 1)));
    pivot.set(0, middle, 0);
    position.copy(pivot).applyQuaternion(deck.quaternion).add(deck.position);
    position.sub(moved.copy(pivot).applyQuaternion(quaternion));
    position.y -= 0.055 * clear(b, 0.8);
    if (b.bail) {
      // The loose board shoots ahead, and rolls back under the feet.
      const q = 1 - b.bail / bailDuration;
      const gone = smooth(q / 0.3) * (1 - smooth((q - 0.52) / 0.3));
      position.x -= 0.34 * gone;
      position.y += 0.3 * gone * Math.max(0, 1 - q * 4.5);
      position.z += lead * 1.2 * gone;
      quaternion.premultiply(turn.setFromAxisAngle(Y, 0.9 * gone));
    }
    return { deck, position, quaternion };
  };
}
