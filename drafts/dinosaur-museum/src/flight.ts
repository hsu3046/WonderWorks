// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';
import type { Play } from './sound.ts';

// The living mesh has two extra joints per wing. Preserve the museum rig's
// original fingertip in world space and use the fitted model's bind offsets.
export function fitWings(rig: T.Group, model: T.Group) {
  for (const suffix of ['L', 'R']) {
    let parent = rig.getObjectByName('wing' + suffix)!;
    const finger = rig.getObjectByName('finger' + suffix)!;
    for (const part of ['elbow', 'wrist']) {
      const joint = new T.Bone();
      joint.name = part + suffix;
      joint.position.copy(model.getObjectByName(joint.name)!.position);
      finger.position.sub(joint.position);
      parent.add(joint);
      parent = joint;
    }
    parent.add(finger);
  }
}

export function flight(rig: T.Group, k: number, outdoor: boolean, play: Play) {
  const start = rig.position.clone();
  const yaw = rig.rotation.y;
  const roll = rig.rotation.z;
  rig.rotation.order = 'YXZ';
  const wings = ['L', 'R'].map((side) => ({
    root: rig.getObjectByName('wing' + side)!,
    elbow: rig.getObjectByName('elbow' + side),
    wrist: rig.getObjectByName('wrist' + side),
    tip: rig.getObjectByName('finger' + side)!,
  }));
  const rx = 29 + 8 * k,
    rz = 37 + 9 * k;
  const omega = [0.204, 0.169, 0.15][k],
    phase = [0.13, -0.21, 0.34][k];
  let lastBeat = -1;
  return (time: number, life: number) => {
    // Alternate powered strokes with long glides, independently per animal.
    const u = time * (4.68 + 0.24 * k) + k * 2.21;
    const effort = life * T.MathUtils.smoothstep(Math.sin(0.67 * time + 2.34 * k + 0.42), -0.42, 0.48);
    const rise = life * 0.047 * Math.sin(1.16 * time + k) - 0.115 * effort * Math.sin(u - 0.38);
    if (outdoor) {
      const a = time * omega + phase;
      const x = rx * Math.cos(a),
        z = -rz * Math.sin(a);
      const speed = omega * Math.hypot(x, z);
      const arc = time * 0.39 + k * 1.7;
      const height = 10.9 + 3.28 * k + 1.54 * Math.sin(arc) + rise;
      rig.position.set(-3 + rx * Math.sin(a), height, 4 + rz * Math.cos(a));
      // Tangent heading and coordinated bank, with the inside wing lower.
      const turn = (omega * rx * rz) / (x * x + z * z);
      rig.rotation.set(
        -Math.atan2(0.6 * Math.cos(arc), speed),
        Math.atan2(x, z),
        -Math.atan2(speed * turn, 9.81),
      );
    } else {
      const a = time * 0.176;
      const tx = -20.7 * Math.sin(2 * a + 0.18),
        tz = -33.5 * Math.sin(a - 0.21);
      const direction = Math.atan2(tx, tz) - yaw;
      rig.position.set(
        start.x + life * 10.35 * (Math.cos(2 * a + 0.18) - Math.cos(0.18)),
        start.y + life * (7.58 * T.MathUtils.smoothstep(a, 0, 1.03) + 0.96 * Math.sin(1.4 * time)) + rise,
        start.z + life * 33.5 * (Math.cos(a - 0.21) - Math.cos(0.21)),
      );
      rig.rotation.set(
        0,
        yaw + life * Math.atan2(Math.sin(direction), Math.cos(direction)),
        roll + life * 0.19 * Math.sin(0.76 * time),
      );
    }
    // Absolute angles follow a wave from shoulder to fingertip. Apply
    // differences as local rotations so the bends don't add up at the tip.
    const base = life * (0.12 + 0.032 * Math.sin(0.98 * time + k));
    const root = base + effort * 0.41 * Math.sin(u);
    const elbow = base * 0.83 + effort * 0.5 * Math.sin(u - 0.42);
    const wrist = base * 0.37 + effort * 0.56 * Math.sin(u - 0.83);
    const tip = -base * 0.47 + effort * 0.59 * Math.sin(u - 1.22);
    const recover = effort * (0.5 + 0.5 * Math.cos(u - 0.45));
    for (let i = 0; i < 2; i++) {
      const w = wings[i],
        sign = i ? 1 : -1;
      w.root.rotation.set(0.054 * effort * Math.cos(u), 0, sign * root);
      w.elbow?.rotation.set(0, sign * 0.14 * recover, sign * (elbow - root));
      w.wrist?.rotation.set(-0.12 * recover, sign * 0.09 * recover, sign * (wrist - elbow));
      w.tip.rotation.set(
        -0.068 * recover,
        sign * 0.08 * recover,
        sign * (w.wrist ? tip - wrist : 0.51 * (tip - root)),
      );
    }
    const beat = Math.floor((u - 1.75) / (2 * Math.PI));
    if (beat !== lastBeat && effort > 0.42)
      play('wings', rig.position.x, rig.position.z, (k ? 0.18 : 0.32) * effort, 0.87 + k * 0.08);
    lastBeat = life ? beat : -1;
  };
}
