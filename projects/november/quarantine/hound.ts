// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { HOUND } from './wardrobe.ts';
import type { Arrival } from './waves';
import type { Rig } from './cast';
import type { Skull } from './aim';

// The two long segments of each leg point down in the solver. The bind pose
// already has bent elbows and rear hocks, so undo their resting angles first.
export function houndBind(rig: Rig) {
  return rig.bones.map((name) => {
    const [x, y, z] = rig.head[name]!, [, endY, endZ] = rig.tail[name]!;
    const angle = /^(front|elbow|rear[LR]|stifle)/.test(name) ? Math.atan2(z - endZ, y - endY) : 0;
    return new T.Matrix4().makeRotationX(-angle).multiply(new T.Matrix4().makeTranslation(-x, -y, -z));
  });
}

const legs = [0, 1, 2, 3].map((i) => ({
  front: i < 2,
  side: i % 2 ? 1 : -1,
  joint: 4 + i * 3,
  hock: 14 + i,
}));

const tau = Math.PI * 2,
  axis = new T.Vector3(1, 0, 0);
const clamp = T.MathUtils.clamp;

/** The opposite fore and hind paws land together. Solve each elbow or stifle
 * from the planted paw upwards, with a separate backward-pointing rear hock. */
export function hound(
  id: number,
  { x, z, lane, speed }: Arrival,
  write: (joints: T.Object3D[], settle: number) => void,
  release: () => void,
) {
  const model = new T.Group(),
    torso = new T.Group(),
    body = new T.Object3D(),
    head = new T.Object3D(),
    jaw = new T.Object3D(),
    tail = new T.Object3D(),
    limbs = Array.from({ length: 14 }, () => new T.Object3D()),
    joints = [body, head, jaw, tail, ...limbs];
  model.position.set(x, 0, z);
  model.add(torso);
  torso.add(body, ...limbs);
  body.add(head, tail);
  head.add(jaw);
  jaw.position.set(0, -0.023, 0.137);
  tail.position.set(0, 0.03, -0.55);
  const before = model.position.clone(),
    spot = new T.Vector3();
  let phase = id * 0.37,
    time = 0,
    recoil = 0,
    elapsed = 0,
    roll = 1,
    kick = 0;
  function pose(dt: number, stride: number, distance: number) {
    time += dt;
    recoil = Math.max(0, recoil - dt * 4);
    const travelled = Math.min(before.distanceTo(model.position), dt * stride * 1.2);
    before.copy(model.position);
    const previous = phase;
    phase += travelled / 0.89;
    const cycle = phase * tau,
      lunge = 1 - T.MathUtils.smoothstep(distance, 0.9, 2.15),
      // At biting distance, shift weight onto the hind legs and spring up into view.
      attack = 1 - T.MathUtils.smoothstep(distance, 0.94, 1.48),
      bite = attack * (0.5 + 0.5 * Math.sin(6.8 * time)) ** 2,
      rise = 0.12 * attack + 0.32 * bite,
      arc = Math.sin(rise), back = 1 - Math.cos(rise),
      height = 0.675 + 0.018 * Math.cos(2 * cycle) + 0.009 * Math.sin(5 * time) - 0.064 * recoil;
    body.position.set(0, height + 0.445 * arc, -0.445 * back);
    body.rotation.set(0.015 - rise + 0.085 * recoil, 0.043 * Math.sin(cycle), 0.058 * Math.sin(cycle));
    head.position.set(0, 0.16 + 0.046 * lunge, 0.438 - 0.038 * lunge - 0.053 * recoil);
    head.rotation.set(
      0.11 - 0.49 * lunge + 0.21 * bite + 0.056 * Math.sin(2 * cycle) - 0.24 * recoil,
      0.086 * Math.sin(5 * time),
      0.103 * Math.cos(cycle),
    );
    jaw.rotation.x = 0.047 + 0.03 * Math.sin(7 * time) + 0.14 * lunge - 0.18 * bite;
    tail.rotation.set(0.085 + 0.055 * Math.cos(cycle), 0.15 * Math.sin(cycle - 0.65), 0);
    for (const { front, joint, hock, side } of legs) {
      const turn = (phase + (side > 0 === front ? 0.5 : 0)) % 1,
        swing = Math.max(0, (turn - 0.56) / 0.44),
        reach = swing ? T.MathUtils.smoothstep(swing, 0, 1) - 0.5 : 0.5 - turn / 0.56,
        hipZ = front ? 0.26 - 0.705 * back : -0.445,
        hipY = height + (front ? 0.015 + 0.705 * arc : 0),
        sideX = side * (front ? 0.095 : 0.115),
        pawZ = hipZ + (front ? 0.028 : -0.124) + 0.4984 * reach * (1 - attack) + (front ? 0.2 * bite : 0),
        pawY = 0.068 + 0.102 * Math.sin(swing * Math.PI) * (1 - attack) + (front ? 0.76 * arc : 0),
        hockZ = pawZ - (front ? 0 : 0.043),
        hockY = pawY + (front ? 0 : 0.175),
        dy = hipY - hockY,
        dz = hockZ - hipZ,
        span = Math.hypot(dy, dz),
        a = front ? 0.312 : 0.255,
        b = front ? 0.347 : 0.294,
        bend = Math.acos(clamp((a * a + span * span - b * b) / (2 * a * span), -1, 1)),
        angle = Math.atan2(-dz, dy) + (front ? bend : -bend),
        length = Math.max(a, span - b),
        kneeY = hipY - Math.cos(angle) * length,
        kneeZ = hipZ - Math.sin(angle) * length;
      const upper = joints[joint]!,
        lower = joints[joint + 1]!;
      upper.position.set(sideX, hipY, hipZ);
      upper.scale.y = length / a;
      upper.rotation.x = angle;
      lower.position.set(sideX, kneeY, kneeZ);
      lower.rotation.x = Math.atan2(kneeZ - hockZ, kneeY - hockY);
      if (!front) {
        joints[hock]!.position.set(sideX, hockY, hockZ);
        joints[hock]!.rotation.x = -0.19 * Math.sin(swing * Math.PI);
      }
      joints[joint + 2]!.position.set(sideX, pawY, pawZ);
    }
    model.updateMatrixWorld(true);
    write(joints, 0);
    return Math.floor(previous * 2) !== Math.floor(phase * 2);
  }
  function skull(): Skull {
    const p = spot.set(0, 0.068, 0.16).applyMatrix4(head.matrixWorld);
    return { x: p.x, y: p.y, z: p.z, r: 0.165 };
  }
  // Use the posed spine and leg joints so the hit area follows the leap.
  function targets(): Skull[] {
    const part = (joint: number, offset: number, r: number) => {
      const p = spot.set(0, 0, offset).applyMatrix4(joints[joint]!.matrixWorld);
      return { x: p.x, y: p.y, z: p.z, r };
    };
    return [
      part(0, 0.24, 0.25), part(0, -0.08, 0.205), part(0, -0.41, 0.21),
      part(5, 0, 0.105), part(8, 0, 0.105), part(11, 0, 0.125), part(14, 0, 0.125),
    ];
  }
  function drop(_at: T.Vector3, flight: T.Vector3, through: boolean) {
    roll = Math.sign(flight.x * Math.cos(model.rotation.y) - flight.z * Math.sin(model.rotation.y)) || 1;
    kick = through ? 0.035 : 0.13 * flight.length();
  }
  function fall(dt: number) {
    const lastTime = elapsed;
    elapsed += dt;
    const t = clamp(elapsed / 0.35, 0, 1),
      rest = 1 - Math.exp(-elapsed * 7);
    torso.rotation.z = roll * ((Math.PI / 2) * T.MathUtils.smoothstep(t, 0, 1) + 0.056 * Math.sin(21 * elapsed) * rest * (1 - t));
    // Roll around the chest, preserving clearance as the flank hits the floor.
    torso.position.set(0.68 * Math.sin(torso.rotation.z), 0.69 - 0.527 * t * t - 0.69 * Math.cos(torso.rotation.z), -kick * rest);
    jaw.rotation.x += (0.09 - jaw.rotation.x) * Math.min(1, dt * 10);
    head.rotation.x += (0.21 - head.rotation.x) * Math.min(1, dt * 8);
    // Turn each leg as a unit about the hip as muscle tension gives way.
    for (const { joint, side, front, hock } of legs) {
      const pivot = joints[joint]!.position;
      const twist = (front ? -1 : 1) * (0.33 + side * 0.12) * (Math.exp(-lastTime * 5) - Math.exp(-elapsed * 5));
      joints[joint]!.rotation.x += twist;
      for (const i of front ? [joint + 1, joint + 2] : [joint + 1, joint + 2, hock]) {
        const limb = joints[i]!;
        limb.position.sub(pivot).applyAxisAngle(axis, twist).add(pivot);
        limb.rotation.x += twist;
      }
    }
    model.updateMatrixWorld(true);
    write(joints, rest);
    return { thud: lastTime < 0.35 && elapsed >= 0.35, still: elapsed >= 0.88 };
  }
  pose(0, 0, 10);
  return {
    model,
    kind: HOUND,
    dog: true as const,
    targets,
    speed,
    stride: speed,
    lane,
    hp: 2,
    push: { x: 0, z: 0 },
    pose,
    skull,
    drop,
    fall,
    flinch: () => {
      recoil = 1;
    },
    impact: (out: T.Vector3) => out.set(0, 0, 0.21).applyMatrix4(body.matrixWorld),
    settle: () => release,
    dispose: release,
  };
}
