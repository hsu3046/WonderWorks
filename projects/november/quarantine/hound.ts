// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { collapseHound, type Surroundings } from './hound-fall.ts';
import { HOUND } from './wardrobe.ts';
import type { Arrival } from './waves';
import type { Rig } from './cast';
import { headShape, type Skull } from './aim.ts';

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

const tau = Math.PI * 2, topSpeed = 11.7;
export const windUpDistance = 2.42;
const clamp = T.MathUtils.clamp;
const takeoff = -0.135, touchdown = 0.326;
const duration = touchdown - takeoff;

// Height and vertical velocity agree on both sides of launch and first paw contact.
// On the ground the legs compress and release the weight of the trunk.
function jumpHeight(age: number) {
  const speed = 4.905 * duration;
  if (age < takeoff) {
    const t = Math.min(0.072, takeoff - age);
    return -speed * t * (1 - t / 0.144);
  }
  if (age < touchdown) return 4.905 * (age - takeoff) * (touchdown - age);
  const t = Math.min(0.082, age - touchdown);
  return -speed * t * (1 - t / 0.164);
}

/** Solve each elbow or stifle
 * from the planted paw upwards, with a separate backward-pointing rear hock. */
export function hound(
  id: number,
  { x, z, lane, speed }: Arrival,
  write: (joints: T.Object3D[], settle: number) => void,
  release: () => void,
  surroundings?: Surroundings,
) {
  const model = new T.Group(),
    body = new T.Object3D(),
    head = new T.Object3D(),
    jaw = new T.Object3D(),
    tail = new T.Object3D(),
    limbs = Array.from({ length: 14 }, () => new T.Object3D()),
    joints = [body, head, jaw, tail, ...limbs];
  model.position.set(x, 0, z);
  model.add(body, ...limbs);
  body.add(head, tail);
  head.add(jaw);
  jaw.position.set(0, -0.023, 0.137);
  tail.position.set(0, 0.03, -0.55);
  const before = model.position.clone(),
    spot = new T.Vector3(),
    velocity = new T.Vector3(),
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
    gallop = 0,
    motion = 0,
    progress = 0,
    lastHeight = 0,
    yaw: number | undefined,
    turnRate = 0,
    biteAge = Infinity,
    runningBite = false,
    recoil = 0,
    collapse: ReturnType<typeof collapseHound> | undefined;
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
    if (dt) {
      spot.subVectors(model.position, before).divideScalar(dt).clampLength(0, topSpeed);
      velocity.lerp(spot, 1 - Math.exp(-dt * 22));
    }
    before.copy(model.position);
    yaw = dt ? angle : undefined;
    // Use distance for foot timing, filtered velocity for stride length and posture.
    const follow = 1 - Math.exp(-dt * 13);
    pace += (speedNow - pace) * follow;
    progress += ((travelled ? forward / travelled : 0) - progress) * follow;
    motion += (smooth(speedNow, 0.025, 0.55) - motion) * (1 - Math.exp(-dt * 20));
    // Finish the exponential fade once stopped so resting paws sit exactly on the floor.
    if (!travelled && motion < 1e-6) motion = 0;
    turnRate += ((dt ? clamp(turnDelta / dt, -3, 3) : 0) - turnRate) * follow;
    // Sprint with a longer suspended phase. A hound already at speed on entry
    // needs a full stride before the filtered pace catches up.
    const strideLength = 0.76 + 0.17 * Math.min(2.6, pace) + 0.12 * trot + gallop * (0.35 + 0.084 * pace),
      length = Math.max(strideLength, Math.max(pace, speedNow) / 3.6),
      step = Math.hypot(forward / length, pivot / 0.47);
    // A change in speed must not rewind the forelegs or skip a footfall.
    trot += clamp(smooth(pace, 1.38, 2.05) - trot, -1.6 * step, 1.6 * step);
    gallop += clamp(smooth(pace, 2.75, 4.5) - gallop, -1.15 * step, 1.15 * step);
    // Limit planted travel to the span of a leg even as the stride lengthens.
    const stance = Math.min(0.638 - 0.178 * trot - 0.174 * gallop, 0.64 / length);
    phase += step;
    const cycle = phase * tau,
      near = 1 - smooth(distance, 0.95, 2.1);
    // Gather on the last stride. A stationary second bite has a shorter wind-up.
    if (ready && biteAge >= 0.85 && (distance <= 0.94 || (distance <= windUpDistance && forward > dt * 2))) {
      runningBite = distance > 0.94;
      biteAge = runningBite ? -Math.min(0.38, (distance - 0.94) / 3.88) - dt : 0;
    }
    biteAge += dt;
    const pulse = (start: number, peak: number, end: number) =>
        smooth(biteAge, start, peak) * (1 - smooth(biteAge, peak, end)),
      brace = runningBite ? pulse(-0.38, -0.215, -0.089) : pulse(0, 0.052, 0.12),
      spring = runningBite ? pulse(-0.213, 0.059, 0.355) : pulse(0.048, 0.18, 0.447),
      tuck = runningBite ? pulse(-0.185, -0.006, 0.16) : pulse(0.044, 0.125, 0.244),
      snap = pulse(0.085, 0.195, 0.347),
      absorb = pulse(0.29, 0.391, 0.59),
      lean = (id % 2 ? 1 : -1) * (spring + 0.44 * snap),
      gather = smooth(biteAge, -0.38, -0.207),
      recover = smooth(biteAge, 0.408, 0.605),
      leap = runningBite ? gather * (1 - recover) : 0,
      flight = runningBite ? leap * jumpHeight(biteAge) : 0,
      run = motion * (1 - (runningBite ? leap : pulse(0, 0.1, 0.45))),
      // Once in contact, rear up on the hind legs for the next bite.
      rise = (runningBite ? 0.235 : 0.398) * spring - 0.062 * brace - 0.051 * absorb,
      arc = Math.sin(rise), back = 1 - Math.cos(rise),
      // The collision centre is under the chest. Keep the long muzzle outside the camera
      // as the weight rocks back over the hindquarters, including on repeat bites.
      braceBack = 0.143 * (1 - smooth(distance, 0.83, 1.48)),
      drive = (runningBite ? 0.026 * snap - 0.072 * brace : 0.036 * snap) - braceBack - 0.04 * recoil,
      load = Math.cos(2 * cycle + 0.87 * gallop - 0.9) * run,
      sway = Math.sin(cycle - 0.75) * run * (1 - 0.65 * gallop),
      breath = Math.sin(4.1 * time + id),
      height = 0.674 + flight + 0.005 * breath + (0.009 + 0.013 * trot - 0.061 * gallop) * load
        - (runningBite ? 0 : 0.061 * brace + 0.045 * absorb - 0.048 * spring) - 0.043 * recoil,
      pitch = 0.016 + 0.033 * load * (1 - trot) + 0.105 * gallop * run * Math.sin(cycle + 0.28) - rise + 0.069 * recoil;
    body.position.set(0.014 * sway + 0.026 * lean, height + 0.445 * arc, drive - 0.445 * back);
    body.rotation.set(pitch, -0.037 * sway - 0.031 * turnRate, 0.03 * sway - 0.036 * turnRate);
    // Counter the shoulder motion with the neck. Keep the gaze forward as the dog tracks the player.
    head.position.set(0, 0.126 + 0.066 * near - 0.033 * trot * run - 0.008 * load + 0.064 * spring + 0.045 * snap,
      0.453 - 0.051 * near + 0.027 * snap - 0.058 * recoil);
    head.rotation.set(
      0.16 - 0.51 * near + 0.021 * load + 0.19 * spring + 0.16 * snap - 0.19 * recoil + 0.015 * breath,
      0.026 * sway + 0.042 * turnRate + 0.024 * Math.sin(2.8 * time + id) - 0.06 * lean,
      -0.029 * sway + 0.025 * Math.sin(time * 3.1) - 0.105 * lean,
    );
    jaw.rotation.x = 0.047 + 0.024 * breath + 0.065 * near + 0.115 * pulse(0, 0.15, 0.222) - 0.107 * snap;
    tail.rotation.set(0.086 + 0.14 * trot * run + 0.46 * gallop * run + 0.047 * load + 0.22 * spring,
      0.22 * run * Math.sin(cycle - 1.6) - 0.14 * turnRate + 0.058 * Math.sin(time * 2.6), 0);
    body.updateMatrix();
    let landed = false;
    for (const [i, { front, joint, hock, side }] of legs.entries()) {
      const foot = feet[i]!;
      // Hind, fore on the same side, then the other side. In a trot the diagonal pairs meet.
      // At full speed stagger each pair, with a suspension phase after each push.
      const offset = (side > 0 ? 0.5 - 0.395 * gallop : 0) + (front ? 0.24 + 0.26 * trot : 0),
        turn = T.MathUtils.euclideanModulo(phase - offset, 1),
        swing = clamp((turn - stance) / (1 - stance), 0, 1),
        lift = Math.sin(Math.PI * swing) ** 2 * run,
        reach = length * (0.5 * stance - turn + smooth(swing, 0, 1)),
        lead = side === (id % 2 ? 1 : -1),
        contact = (runningBite ? touchdown : 0.36) + (lead ? 0 : 0.038),
        jump = front ? pulse((runningBite ? -0.237 : 0.04) + (lead ? 0 : 0.026), 0.138, contact) : 0;
      if (front && turn < foot.turn - 0.5 && travelled > 0 && jump < 0.05 && run > 0.3) landed = true;
      if (front && biteAge >= contact && biteAge - dt < contact) landed = true;
      foot.turn = turn;
      // A planted paw keeps its room position. Fade from that exact spot into
      // the next swing, including when a turn or a sudden stop shortens a step.
      const planted = dt > 0 && (turn < stance || motion < 0.02) && !jump && !leap;
      let x = foot.homeX + clamp(turnRate * foot.homeZ * 0.074, -0.059, 0.059) * motion,
        z = foot.homeZ - braceBack + run * progress * reach;
      if (foot.anchored) {
        const dx = foot.anchor.x - model.position.x, dz = foot.anchor.z - model.position.z,
          release = Math.max(smooth(swing, 0, 0.26), smooth(jump, 0, 0.6), leap),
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
        // Plant the hind feet for the final push, trail behind the pelvis, then fold under it.
        push = takeoff - (lead ? 0.022 : 0),
        trail = biteAge < push ? clamp(distance - (lead ? 1.34 : 1.25), 0, 0.414)
          : Math.max(-0.115, 3.5 * (push - biteAge)),
        fold = smooth(biteAge, -0.048, 0.278),
        rearZ = foot.homeZ - braceBack * fold + (trail - 0.17) * (1 - fold) + (lead ? 0.083 : 0.042) * pulse(0.072, 0.246, 0.379),
        rearLift = pulse(push, 0.145, lead ? 0.45 : 0.395),
        reachOut = pulse(runningBite ? -0.156 : 0.067, 0.174, contact),
        pawZ = (front ? z + (lead ? 0.316 : 0.218) * reachOut - 0.104 * tuck
          : T.MathUtils.lerp(z, rearZ, leap)) - 0.038 * curl,
        airborne = runningBite && biteAge > takeoff && biteAge < touchdown ? flight : 0,
        pawY = 0.068 + 0.023 * toeOff + ((front ? 0.099 : 0.081) + 0.069 * gallop) * lift
          + 0.356 * leap * (1 - gather) + airborne
          + (front ? jump * (lead ? 0.307 : 0.259) + 0.106 * tuck : 0.186 * rearLift * leap);
      const paw = joints[joint + 2]!;
      paw.position.set(x, pawY, pawZ);
      paw.rotation.x = 0.17 * toeOff + lift * (front ? 0.48 : 0.32) + 0.39 * curl
        + (front ? 0.44 * jump + 0.54 * tuck - 0.55 * reachOut : 0.62 * rearLift * leap);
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
    if (dt) velocity.y = clamp((body.position.y - lastHeight) / dt, -3, 3);
    lastHeight = body.position.y;
    write(joints, 0);
    return landed;
  }
  // The muzzle projects well beyond the braincase, especially in profile.
  const skull = headShape(head, new T.Vector3(0, 0.055, 0.141), new T.Vector3(0.135, 0.157, 0.218));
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
  function drop(at: T.Vector3, flight: T.Vector3, through: boolean) {
    const lateral = flight.x * Math.cos(model.rotation.y) - flight.z * Math.sin(model.rotation.y);
    const side = Math.abs(lateral) > 0.08 ? -Math.sign(lateral) : Math.sin(phase * tau + id) > 0 ? 1 : -1;
    collapse = collapseHound(model, joints, velocity, at, flight, through, side, surroundings);
  }
  function fall(dt: number) {
    const result = collapse!(dt);
    model.updateMatrixWorld(true);
    write(joints, clamp(1 - body.position.y, 0.01, 1));
    return result;
  }
  pose(0, 0, 10);
  return {
    model,
    kind: HOUND,
    dog: true as const,
    targets,
    speed: Math.min(topSpeed, 9.1 + 1.1 * speed),
    stride: 0,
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
