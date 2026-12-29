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

/** Solve each elbow or stifle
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
    spot = new T.Vector3(),
    feet = legs.map(({ front, side }) => ({
      anchor: new T.Vector3(),
      homeX: side * (front ? 0.095 : 0.115),
      homeZ: front ? 0.277 : -0.52,
      anchored: false,
      turn: 0,
    }));
  let phase = (id * 0.37) % 1,
    time = 0,
    pace = 0,
    trot = 0,
    motion = 0,
    progress = 0,
    yaw: number | undefined,
    turnRate = 0,
    biteAge = Infinity,
    recoil = 0,
    elapsed = 0,
    roll = 1,
    kick = 0;
  const smooth = T.MathUtils.smoothstep;
  function pose(dt: number, stride: number, distance: number, ready = true) {
    time += dt;
    recoil = Math.max(0, recoil - dt * 4);
    if (!dt) for (const foot of feet) foot.anchored = false;
    const angle = model.rotation.y,
      delta = angle - (yaw ?? angle),
      turnDelta = Math.atan2(Math.sin(delta), Math.cos(delta)),
      forward = Math.min(before.distanceTo(model.position), dt * stride * 1.2),
      // When the player circles the dog, its paws trace arcs around the spine.
      pivot = Math.min(0.42 * Math.abs(turnDelta), dt * 1.6),
      travelled = Math.hypot(forward, pivot),
      speedNow = dt ? travelled / dt : 0,
      sin = Math.sin(angle), cos = Math.cos(angle);
    before.copy(model.position);
    yaw = dt ? angle : undefined;
    // Use distance for foot timing, filtered velocity for stride length and posture.
    const follow = 1 - Math.exp(-dt * 13);
    pace += (speedNow - pace) * follow;
    progress += ((travelled ? forward / travelled : 0) - progress) * follow;
    motion += (smooth(speedNow, 0.025, 0.55) - motion) * (1 - Math.exp(-dt * 20));
    turnRate += ((dt ? clamp(turnDelta / dt, -3, 3) : 0) - turnRate) * follow;
    const length = 0.76 + 0.17 * Math.min(2.6, pace) + 0.12 * trot,
      step = Math.hypot(forward / length, pivot / 0.47);
    // A change in speed must not rewind the forelegs or skip a footfall.
    trot += clamp(smooth(pace, 1.38, 2.05) - trot, -1.6 * step, 1.6 * step);
    const stance = 0.638 - 0.178 * trot;
    phase += step;
    const cycle = phase * tau,
      near = 1 - smooth(distance, 0.95, 2.1);
    // Brace, push off, snap, then land. A closed damage window leaves the paws down.
    if (distance <= 0.94 && ready && biteAge >= 0.85) biteAge = 0;
    biteAge += dt;
    const pulse = (start: number, peak: number, end: number) =>
        smooth(biteAge, start, peak) * (1 - smooth(biteAge, peak, end)),
      brace = pulse(0, 0.065, 0.145),
      spring = pulse(0.06, 0.215, 0.48),
      snap = pulse(0.155, 0.232, 0.375),
      absorb = pulse(0.39, 0.49, 0.69),
      rise = 0.438 * spring - 0.045 * brace - 0.043 * absorb,
      arc = Math.sin(rise), back = 1 - Math.cos(rise),
      drive = 0.108 * snap - 0.034 * brace - 0.04 * recoil,
      load = Math.cos(2 * cycle - 0.9) * motion,
      sway = Math.sin(cycle - 0.75) * motion,
      breath = Math.sin(4.1 * time + id),
      height = 0.674 + 0.014 * spring + 0.005 * breath + (0.009 + 0.013 * trot) * load
        - 0.024 * brace - 0.027 * absorb - 0.043 * recoil,
      pitch = 0.016 + 0.033 * load * (1 - trot) - rise + 0.069 * recoil;
    body.position.set(0.014 * sway, height + 0.445 * arc, drive - 0.445 * back);
    body.rotation.set(pitch, -0.037 * sway - 0.031 * turnRate, 0.03 * sway - 0.036 * turnRate);
    // Counter the shoulder motion with the neck. Keep the gaze forward as the dog tracks the player.
    head.position.set(0, 0.126 + 0.066 * near - 0.033 * trot * motion - 0.008 * load + 0.021 * spring,
      0.453 - 0.057 * near + 0.054 * snap - 0.058 * recoil);
    head.rotation.set(
      0.16 - 0.51 * near + 0.021 * load + 0.22 * snap - 0.19 * recoil + 0.015 * breath,
      0.026 * sway + 0.042 * turnRate + 0.024 * Math.sin(2.8 * time + id),
      -0.029 * sway + 0.025 * Math.sin(time * 3.1),
    );
    jaw.rotation.x = 0.047 + 0.024 * breath + 0.065 * near + 0.115 * pulse(0, 0.15, 0.222) - 0.107 * snap;
    tail.rotation.set(0.086 + 0.14 * trot * motion + 0.047 * load + 0.22 * spring,
      0.22 * motion * Math.sin(cycle - 1.6) - 0.14 * turnRate + 0.058 * Math.sin(time * 2.6), 0);
    body.updateMatrix();
    let landed = false;
    for (const [i, { front, joint, hock, side }] of legs.entries()) {
      const foot = feet[i]!;
      // Hind, fore on the same side, then the other side. In a trot the diagonal pairs meet.
      const offset = (side > 0 ? 0.5 : 0) + (front ? 0.24 + 0.26 * trot : 0),
        turn = T.MathUtils.euclideanModulo(phase - offset, 1),
        swing = clamp((turn - stance) / (1 - stance), 0, 1),
        lift = Math.sin(Math.PI * swing) ** 2 * motion,
        reach = length * (0.5 * stance - turn + smooth(swing, 0, 1)),
        lead = side === (id % 2 ? 1 : -1),
        jump = front ? pulse(lead ? 0.048 : 0.08, 0.223, lead ? 0.442 : 0.477) : 0;
      if (front && turn < foot.turn - 0.5 && travelled > 0 && jump < 0.05) landed = true;
      foot.turn = turn;
      // A planted paw keeps its room position. Fade from that exact spot into
      // the next swing, including when a turn or a sudden stop shortens a step.
      const planted = dt > 0 && (turn < stance || motion < 0.02) && !jump;
      let x = foot.homeX + clamp(turnRate * foot.homeZ * 0.074, -0.059, 0.059) * motion,
        z = foot.homeZ + motion * progress * reach;
      if (foot.anchored) {
        const dx = foot.anchor.x - model.position.x, dz = foot.anchor.z - model.position.z,
          release = Math.max(smooth(swing, 0, 0.26), smooth(jump, 0, 0.6)),
          heldX = clamp(dx * cos - dz * sin, x - 0.068, x + 0.068),
          heldZ = foot.homeZ + clamp(dx * sin + dz * cos - foot.homeZ, -0.338, 0.338);
        x = T.MathUtils.lerp(heldX, x, release);
        z = T.MathUtils.lerp(heldZ, z, release);
        if (release >= 1) foot.anchored = false;
      }
      if (planted && !foot.anchored) {
        foot.anchor.set(model.position.x + x * cos + z * sin, 0, model.position.z - x * sin + z * cos);
        foot.anchored = true;
      }
      // Lift early when a fast turn or acceleration reaches the end of the stride.
      const toeOff = smooth(foot.homeZ - z, 0.308, 0.338) * (1 - lift) * motion,
        curl = Math.sin(tau * swing) * lift,
        pawZ = z + jump * (lead ? 0.255 : 0.162) - 0.038 * curl,
        pawY = 0.068 + 0.023 * toeOff + (front ? 0.099 : 0.081) * lift + jump * (lead ? 0.362 : 0.321);
      const paw = joints[joint + 2]!;
      paw.position.set(x, pawY, pawZ);
      paw.rotation.x = 0.17 * toeOff + lift * (front ? 0.48 : 0.32) + 0.39 * curl + jump * (0.41 - 0.49 * snap);
      // The rear ankle unfolds behind the hip at push-off and folds under on recovery.
      let endY = pawY, endZ = pawZ;
      if (!front) {
        const angle = -0.24 - 1.95 * (pawZ - foot.homeZ) + 0.36 * lift;
        endZ += 0.18 * Math.sin(angle);
        endY += 0.18 * Math.cos(angle);
        joints[hock]!.position.set(x, endY, endZ);
        joints[hock]!.rotation.x = angle + 0.24;
      }
      // Let the shoulder blade travel over the ribs. Give at the shoulder rather
      // than stretching the upper leg or snapping the elbow through a straight line.
      const upper = joints[joint]!, lower = joints[joint + 1]!,
        hip = upper.position.set(foot.homeX, front ? 0.015 : 0, front ? 0.26 : -0.445).applyMatrix4(body.matrix);
      hip.z += (front ? 0.29 : 0.115) * (z - foot.homeZ);
      const a = front ? 0.312 : 0.255, b = front ? 0.347 : 0.294,
        dx = x - hip.x, dz = endZ - hip.z,
        span = Math.hypot(endY - hip.y, dx, dz),
        scale = Math.min(1, (a + b - 0.004) / span);
      hip.lerp(spot.set(x, endY, endZ), 1 - scale);
      const d = span * scale,
        bend = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)),
        slope = Math.atan2(hip.z - endZ, hip.y - endY),
        tilt = Math.asin(clamp(dx * scale / (a + b), -1, 1)),
        angle = slope + (front ? bend : -bend);
      upper.rotation.set(angle, 0, tilt);
      lower.position.set(0, -a, 0).applyQuaternion(upper.quaternion).add(hip);
      const knee = lower.position;
      lower.rotation.set(Math.atan2(knee.z - endZ, knee.y - endY), 0, Math.asin(clamp((x - knee.x) / b, -1, 1)));
    }
    model.updateMatrixWorld(true);
    write(joints, 0);
    return landed;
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
    // The supporting limbs buckle before the flank lands. Fold each lower leg
    // about its own knee, so a mid-bite fall doesn't freeze both paws in the air.
    const fold = smooth(elapsed, 0, 0.31) - smooth(lastTime, 0, 0.31);
    tail.rotation.y += (roll * 0.12 - tail.rotation.y) * (1 - Math.exp(-dt * 6));
    for (const { joint, side, front, hock } of legs) {
      const pivot = joints[joint]!.position,
        knee = joints[joint + 1]!,
        under = side === -roll,
        twist = (front ? 1 : -1) * (under ? 0.44 : 0.22) * fold,
        flex = (front ? -1 : 1) * (under ? 0.64 : 0.42) * fold;
      joints[joint]!.rotation.x += twist;
      knee.position.sub(pivot).applyAxisAngle(axis, twist).add(pivot);
      knee.rotation.x += twist + flex;
      for (const i of front ? [joint + 2] : [joint + 2, hock]) {
        const limb = joints[i]!;
        limb.position.sub(pivot).applyAxisAngle(axis, twist).add(pivot);
        limb.position.sub(knee.position).applyAxisAngle(axis, flex).add(knee.position);
        limb.rotation.x += twist + flex;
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
