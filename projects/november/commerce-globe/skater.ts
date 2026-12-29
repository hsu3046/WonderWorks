// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { skateboard } from './board';
import { surfaceHeight } from './effects';
import type { Figure } from './figure';
import { mount } from './footing';
import { immersion, onDeck, type Rider, type Inputs } from './physics';
import { damp, stance, type Above } from './stance';

const X = new T.Vector3(1, 0, 0),
  Y = new T.Vector3(0, 1, 0),
  Z = new T.Vector3(0, 0, 1);
export function skater(scene: T.Scene, figure: Figure) {
  const body = new T.Group();
  scene.add(body);
  body.add(figure.figure);
  const board = skateboard();
  scene.add(board.rig);
  const animateStance = stance();

  const place = mount();
  const euler = new T.Euler(),
    turn = new T.Quaternion(),
    contact = new T.Vector3(),
    upright = new T.Vector3(),
    axle = new T.Vector3();
  const rear = [new T.Vector3(), new T.Vector3()];
  let rise = 0,
    lean = 0,
    swimming = false;
  const above: Above = (point) => {
    contact.copy(point).applyQuaternion(body.quaternion).add(body.position);
    if (swimming || !onDeck(contact.x, contact.z)) return Infinity;
    upright.copy(Y).applyQuaternion(body.quaternion);
    // Walk down to the surface, which may slope another way than the figure.
    let gap = 0;
    for (let i = 0; i < 4; i++) {
      const down = (contact.y - surfaceHeight(contact.x, contact.z)) * upright.y;
      gap += down;
      contact.addScaledVector(upright, -down);
    }
    return gap;
  };

  return (b: Rider, time: number, dt: number, input: Inputs) => {
    const reset = time === 0;
    if (reset) lean = 0;
    body.position.set(b.x, b.y, b.z);
    body.quaternion.setFromEuler(euler.set(b.pitch, b.facing, b.bank, 'YXZ'));
    body.quaternion.multiply(turn.setFromAxisAngle(Y, b.spin));
    // Rest the wheels on the paint that is drawn, including cross-slope banking.
    if (b.grounded && !b.grinding && !b.runIn) {
      rise = -1;
      for (const w of board.contacts) {
        contact.copy(w).applyQuaternion(body.quaternion).add(body.position);
        rise = Math.max(rise, surfaceHeight(contact.x, contact.z) - contact.y);
      }
    } else rise = damp(rise, b.grinding ? 0 : 0.014, reset ? 1 : dt, 24);
    body.position.y += rise;
    // Both trucks turn into a carve when the deck leans on them.
    lean = damp(lean, b.grounded && !b.grinding && !b.bail ? -0.1 * b.turn * Math.cos(b.spin) : 0, dt, 12);
    board.move(b.roll * Math.cos(b.shove + b.spin), lean * Math.cos(b.shove));

    const { rig } = board;
    const { deck, position, quaternion } = place(b, dt, reset);
    swimming = b.splash > 0;
    if (b.bail) {
      // The loose board rolls over the ground that is there.
      let sunk = 0;
      for (const w of board.contacts) sunk = Math.max(sunk, -above(axle.copy(w).applyQuaternion(quaternion).add(position)));
      position.y += sunk;
    }
    rig.position.copy(position);
    rig.quaternion.copy(quaternion);
    rig.position.applyQuaternion(body.quaternion).add(body.position);
    rig.quaternion.premultiply(body.quaternion);

    let plunge = 0;
    if (b.splash > 0) {
      const { age, drift, depth } = immersion(b);
      plunge = T.MathUtils.smoothstep(age, 0, 0.32);
      body.position.x += b.entryX * drift;
      body.position.z += b.entryZ * drift;
      body.position.y -= depth;
      body.quaternion.multiply(turn.setFromAxisAngle(X, plunge * 0.52));
      body.quaternion.multiply(turn.setFromAxisAngle(Z, -plunge * 0.18));
      // The light deck dives under the surface, then bobs up behind the rider.
      const drag = (1 - Math.exp(-age * 12)) / 12;
      rig.position.x += b.entryX * drag;
      rig.position.z += b.entryZ * drag;
      rig.position.y -= 0.21 * (1 - Math.exp(-age * 17)) + 0.35 * Math.sin(age * 10) * Math.exp(-age * 4);
      rig.rotation.set(
        b.pitch * Math.exp(-age * 6) - 0.33 * Math.sin(age * 12) * Math.exp(-age * 3),
        b.facing + b.spin + b.shove + age * 0.87,
        b.bank + Math.sin(age * 15) * 0.43 * Math.exp(-age * 2),
        'YXZ',
      );
    }
    // The wheels at the back leave the tracks, whichever end of the board that is.
    const behind = Math.cos(b.spin) < 0 ? 2 : 0;
    for (let i = 0; i < 2; i++)
      rear[i]!.copy(board.contacts[behind + i]!).applyQuaternion(body.quaternion).add(body.position);
    figure.pose(b, animateStance(b, input, deck, dt, reset, above), body, deck, above, plunge, dt, reset);
    return rear;
  };
}
