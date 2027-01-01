// SPDX-License-Identifier: GPL-3.0-only
import { bank, fordDepth, surface, type splashes } from './river.ts';
import * as T from 'three';
import { encounterPhase, encounterRoute } from './encounter.ts';
import { tracks, trackPad } from './tracks.ts';
import { sand } from './sand.ts';
import { restSchedule, riverStops, type Gesture } from './rest.ts';
import { brace } from './tail.ts';
import { trailFor } from './roam.ts';
import type { Specimen } from './specimens';
import type { Landing } from './impact';
import type { Play } from './sound';

const V = T.Vector3,
  Q = T.Quaternion;
const up = new V(0, 1, 0),
  tau = 2 * Math.PI;
const smooth = (v: number) => T.MathUtils.smoothstep(v, 0, 1);

// Metres per stride, seconds per stride, clearance, delay and sound weight.
const gaits: Record<string, number[]> = {
  rex: [2.84, 2.72, 0.53, 0.05, 1],
  trike: [1.26, 3.17, 0.29, 0.58, 0.87],
  stego: [1.04, 2.84, 0.28, 1.41, 0.69],
  raptor: [0.82, 0.402, 0.135, 0.85, 0.113],
  brachio: [2.04, 4.42, 0.43, 0.16, 1.24],
  spino: [2.48, 2.82, 0.44, 0.83, 0.92],
  anky: [1.09, 3.26, 0.212, 1.26, 0.58],
  allo: [2.33, 2.06, 0.4, 0.46, 0.74],
  pachy: [0.95, 1.29, 0.175, 1.18, 0.31],
  para: [1.41, 2.69, 0.27, 2.16, 0.84],
  carno: [2.05, 1.91, 0.38, 1.46, 0.69],
  galli: [1.76, 0.967, 0.297, 0.63, 0.37],
  dilo: [1.71, 1.72, 0.343, 1.02, 0.53],
  styra: [0.94, 2.56, 0.185, 1.43, 0.59],
  compy: [0.31, 0.348, 0.049, 1.17, 0.042],
  diplo: [1.78, 4.08, 0.388, 1.8, 1.08],
};

// First pause, gap and optional hold in seconds, staggered so the packs
// and the Allosaurus clear the bends where their routes meet.
const stops: Record<string, [number, number, number?]> = {
  compy: [17, 24, 0.91],
  galli: [17, 43, 0.81],
  raptor: [21, 23, 0.93],
  allo: [9, 24],
};

// Lateral lane, starting offset and pace are independent for each animal.
export interface Runner {
  dx: number;
  dz: number;
  scale: number;
  lane: number;
  delay: number;
  pulse: number;
  behind?: number;
}
export const herds: Record<string, Runner[]> = {
  raptor: [
    { dx: -2.15, dz: 0.15, scale: 1.055, lane: -1.25, delay: 0, pulse: 4.8 },
    { dx: -0.65, dz: 1.5, scale: 1.013, lane: 0.7, delay: 0.18, pulse: 4.15 },
    { dx: 0.9, dz: -1.42, scale: 1.04, lane: -0.1, delay: 0.37, pulse: 5.07 },
    { dx: 2.42, dz: 0.32, scale: 1, lane: 1.47, delay: 0.53, pulse: 3.74 },
  ],
  pachy: [
    { dx: 0, dz: 0, scale: 1, lane: 0, delay: 0, pulse: 1 },
    { dx: 0, dz: 0, scale: 0.94, lane: 1, delay: 0, pulse: 1 },
  ],
  galli: [
    { dx: 0.9, dz: 3.7, scale: 1.01, lane: 1.91, delay: 0, pulse: 7.7 },
    { dx: -1.37, dz: -0.6, scale: 0.96, lane: -1.52, delay: 0.46, pulse: 8.1 },
    { dx: 0.55, dz: -4.98, scale: 0.98, lane: 0, delay: 0.93, pulse: 7.1 },
  ],
  compy: [
    { dx: 1.21, dz: 0.1, scale: 1.02, lane: -0.59, delay: 0, pulse: 3.68 },
    { dx: -0.16, dz: 0.95, scale: 0.96, lane: -0.06, delay: 0.28, pulse: 3.12 },
    { dx: -1.08, dz: -0.28, scale: 1, lane: 0.57, delay: 0.51, pulse: 3.95 },
  ],
};

export interface Obstacle {
  x: number;
  z: number;
  angle: number;
  length: number;
  width: number;
}
export function footprint(s: Specimen): Obstacle {
  const [x, z, angle] = s.pose;
  return { x, z, angle, length: 0, width: s.radius * 0.55 };
}

// Contact shadows and dust share the same planted pad positions.
export function groundEffects(
  scene: T.Scene,
  onLanding: Landing,
  outdoor = false,
  population = 25,
  water?: ReturnType<typeof splashes>,
) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 96;
  const ctx = tile.getContext('2d')!,
    g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.3, '#ffffff99');
  g.addColorStop(1, '#ffffff00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  const map = new T.CanvasTexture(tile);
  const stamp = new T.PlaneGeometry(1, 1);
  const shadows = new T.InstancedMesh(
    stamp,
    new T.MeshBasicMaterial({ map, transparent: true, opacity: 0.81, depthWrite: false }),
    population * 5,
  );
  shadows.frustumCulled = false;
  scene.add(shadows);
  const eye = new V();
  const dust = sand(scene, outdoor);
  const prints = tracks(scene, outdoor);
  const o = new T.Object3D(),
    dark = new T.Color(0x150c05);
  return {
    water,
    begin(camera?: T.Camera) {
      if (camera) eye.copy(camera.position);
      shadows.count = 0;
    },
    land(
      x: number,
      z: number,
      t: number,
      weight: number,
      front: boolean,
      yaw: number,
      pad: ReturnType<typeof trackPad>,
    ) {
      if (outdoor && (x - eye.x) ** 2 + (z - eye.z) ** 2 > 35 ** 2) return;
      onLanding(x, z, t, weight, front);
      dust.land(x, z, t, weight, front, yaw);
      prints.land(x, z, t, weight, yaw, pad);
    },
    shadow(x: number, z: number, angle: number, width: number, len: number) {
      if (outdoor) {
        const d2 = (x - eye.x) ** 2 + (z - eye.z) ** 2;
        if (d2 > 32 ** 2 || bank(x, z) < 0.6) return;
        const fade = 1 - T.MathUtils.smoothstep(d2, 24 ** 2, 32 ** 2);
        width *= fade;
        len *= fade;
      }
      o.rotation.set(-Math.PI / 2, angle, 0, 'YXZ');
      o.position.set(x, 0.008, z);
      o.scale.set(width, len, 1);
      o.updateMatrix();
      shadows.setMatrixAt(shadows.count, o.matrix);
      shadows.setColorAt(shadows.count++, dark);
    },
    finish(t: number, life: number, camera: T.Camera) {
      dust.update(t, life, camera);
      prints.update(t, life);
      shadows.instanceMatrix.needsUpdate = true;
      if (shadows.instanceColor) shadows.instanceColor.needsUpdate = true;
    },
  };
}

type Pose = { x: number; z: number; yaw: number };
type LegMap = Record<string, number[][]>;

export function walker(
  rig: T.Group,
  s: Specimen,
  obstacle: Obstacle,
  fx: ReturnType<typeof groundEffects>,
  play: Play,
  runner?: Runner,
  fitted = false,
  fieldPath?: number[][],
) {
  const [step, duration, lift, startTime, mass] = gaits[s.id];
  const [x, z, angle] = s.pose;
  const scale = runner?.scale ?? s.scale ?? 1;
  const originX = x + (runner?.dx ?? 0),
    originZ = z + (runner?.dz ?? 0);
  const stride = step * scale;
  // Family members share forward speed, not footfall timing. Small
  // individuals take more steps per metre and have their own rest schedule.
  const family = !!fieldPath && runner?.behind !== undefined;
  const period = duration * (family ? scale / Math.sqrt(s.scale ?? 1) : Math.sqrt(scale));
  const spar = s.id === 'pachy';
  const delay = startTime + (runner?.delay ?? 0);
  const weight = mass * scale * scale;
  rig.scale.setScalar(scale);
  const body = rig.getObjectByName('body')!;
  const joints = body.userData.legs as LegMap;
  const four = !!joints.frontL;
  const small = s.id === 'compy' || s.id === 'raptor';
  const running = small || s.id === 'galli';
  const walking = !running && !spar;
  const long = s.id === 'brachio' || s.id === 'diplo';
  // A hind foot leads the forefoot on its side. Keep the swing shorter
  // than this lag, so two feet off the ground are always a diagonal pair.
  // Sauropod timing inspired by Lallensack & Falkingham (2022).
  const foreLag = long ? 0.34 : 0.29;
  const stance = running ? 0.345 : four ? (long ? 0.73 : 0.745) : 0.568;
  const burden = walking ? T.MathUtils.smoothstep(weight, 0.38, 1.45) : 0;
  // The gaps between swings differ for two and four legs. Centre each
  // rest in a gap, alternating left and right on successive stops.
  const planted = four ? (1 - stance + foreLag) / 2 : running ? 0.025 : (stance - 0.5) / 2;
  const [start, gap, pause] = stops[s.id] ?? [10.2, 32];
  const first = long
    ? (s.id === 'brachio' ? 3 : 3.5) + planted
    : Math.floor((start + 4 * delay) / period) + 0.5 + planted;
  const interval = Math.floor((gap + (running ? delay * 3 : 8 * delay + burden * 7)) / period) + 0.5;
  const schedule = restSchedule(
    first * period,
    interval * period,
    pause ?? 1.85 + 1.18 * burden + delay * 0.26,
    running ? 0.8 * period : Math.min(0.88, period * 0.25),
    period,
  );
  const gazeSide = (runner ? runner.lane < 0 : Math.sin(angle) > 0) ? -1 : 1;
  const pulse = tau / (runner?.pulse ?? 4.8);
  function cycleAt(time: number, rest?: Gesture, reserve = false) {
    if (spar) return encounterPhase(time);
    const elapsed = Math.max(0, time - delay);
    const t = running
      ? elapsed - (0.22 * Math.sin(elapsed * pulse)) / pulse
      : family && runner.behind
        ? elapsed + 0.52 * Math.sin(elapsed * pulse)
        : elapsed;
    if (byRiver) return byRiver(t, rest);
    return reserve ? t / period : schedule(t, rest);
  }
  const contactWidth = small ? s.radius * 0.217 * scale : 0.38 + 0.77 * weight;
  const torso = (four ? joints.frontL[0][2] : rig.getObjectByName('neck0')!.position.z * 0.77) * scale;
  // Steer the midpoint of a quadruped's trunk. Hips and shoulders trace the
  // same curve instead of swinging the shoulders sideways around the hips.
  const mid = four ? torso / 2 : 0;
  const restAngle = new Q(),
    path = new V(),
    toBody = new Q();
  // The body node contains both the rib cage and the joint pivots. Roll it
  // around the hip sockets, keeping the navigation frame upright.
  const pelvis = new V(0, joints.backL[0][1], 0);
  const halfTrack = Math.abs(joints.backL[3][0]);
  const transfer = halfTrack * (0.12 + 0.12 * burden) * scale;
  let offsetX = 0;
  let pathYaw = 0;
  const pathLoop = spar
    ? null
    : trailFor(
        s.id,
        originX,
        originZ,
        angle,
        mid,
        family ? 0 : (runner?.lane ?? 0),
        fieldPath,
        family
          ? { lane: runner.lane, behind: runner.behind!, leaderMid: (mid * (s.scale ?? 1)) / scale }
          : undefined,
      );
  const travel = pathLoop ?? encounterRoute(x, z, !!runner?.lane, fitted);
  const byRiver =
    fieldPath && long && pathLoop
      ? riverStops(s.id, pathLoop.metres, period, stride, planted, !!runner?.behind)
      : null;
  function route(c: number): Pose {
    if (spar) return travel(Math.max(0, c));
    const ramp = four ? 1 : 0.5;
    const distance = stride * (c < 0 ? 0 : c < ramp ? (c * c) / (2 * ramp) : c - ramp / 2);
    return travel(distance);
  }
  // Every segment turns around the anatomical joint. Its mesh origin was
  // recentered for meshopt, so move that offset under the new pivot exactly once.
  function pivot(name: string, point: T.Vector3) {
    const part = rig.getObjectByName(name)!;
    const wrapper = new T.Group();
    wrapper.name = name + 'Pivot';
    part.parent!.add(wrapper);
    wrapper.position.copy(point);
    part.position.sub(point);
    wrapper.add(part);
    return wrapper;
  }
  // Keep the two most recent loads in real seconds so a slow turn or
  // a planned stop never freezes the animal at the bottom of a step.
  let hindAt = -Infinity,
    foreAt = -Infinity;
  const depth = walking ? (0.012 + 0.102 * burden) * smooth((weight - 0.45) / 0.34) : 0;
  const dip = 0.105 + burden * 0.082;
  const recovery = Math.min(period * 0.39, 0.59 + burden * 0.54);
  function loaded(age: number) {
    return smooth(age / dip) * (1 - smooth((age - dip) / recovery));
  }
  const legs = Object.entries(joints).map(([key, data]) => {
    const [hip, knee, ankle, pad] = data.map((a) => new V().fromArray(a));
    const upper = pivot(key + 'Upper', hip),
      shin = pivot(key + 'Shin', knee),
      foot = pivot(key + 'Foot', ankle);
    const femur = knee.clone().sub(hip),
      tibia = ankle.clone().sub(knee);
    const a = femur.length(),
      b = tibia.length();
    femur.normalize();
    tibia.normalize();
    const pole = knee.clone().sub(hip);
    const hinge = ankle.clone().sub(hip).normalize();
    pole.addScaledVector(hinge, -pole.dot(hinge)).normalize();
    const front = key.startsWith('front'),
      left = key.endsWith('L');
    // Start with a full lift of the first rear foot from the static pose.
    const offset = (left ? 0 : 0.5) + (front ? foreLag : 0) + (four ? 1 - stance : 0);
    const from = new V(),
      to = new V(),
      target = new V(),
      dir = new V(),
      bend = new V();
    const ankleToPad = pad.clone().sub(ankle);
    const sole = new V();
    const print = trackPad(s.id, four, front, left, pad.y * scale);
    let previous = -1,
      lastTime = -Infinity,
      lastY = 0,
      lastX = 0,
      lastZ = 0;
    let lastSplash = -Infinity;
    // On the last running stride the trailing foot lands further under
    // the hip. It stays there while the other foot catches up.
    function supportAt(landing: number) {
      if (!running) return stance;
      const next = first + interval * Math.round((landing + 0.5 - first) / interval);
      return Math.abs(next - landing - (0.5 + planted)) < 1e-5 ? 0.55 : stance;
    }
    function plant(out: T.Vector3, c: number) {
      // The first support is already on the floor in the display pose.
      // Do not interpolate a planted biped ankle towards a future stance.
      const atRest = four ? c < 0 : walking && c + offset <= 0;
      const landing = c + offset;
      const support = supportAt(landing);
      const pose = route(atRest ? 0 : landing + support * 0.5);
      out.copy(ankle).multiplyScalar(scale).applyAxisAngle(up, pose.yaw);
      out.x += pose.x;
      out.z += pose.z;
      return pose.yaw;
    }
    return (cycle: number, time: number, activity: number) => {
      const clock = cycle - offset,
        beat = Math.floor(clock),
        phase = clock - beat;
      // A sprinter lengthens its last stance to put both feet down.
      const support = supportAt(beat + offset);
      const u = four && beat < -1 ? 0 : Math.max(0, (phase - support) / (1 - support));
      const blend = smooth(u);
      const start = plant(from, beat),
        end = plant(to, beat + 1);
      const turn = end - start,
        relative = start + Math.atan2(Math.sin(turn), Math.cos(turn)) * blend - pathYaw;
      const yaw = rig.rotation.y + Math.atan2(Math.sin(relative), Math.cos(relative)) * activity;
      const swing = Math.sin(Math.PI * u) ** 1.45;
      const height = swing * lift * activity;
      // Blend in the pelvis frame so a turn through 180° cannot flip a foot
      // across the gallery during sunrise.
      target
        .lerpVectors(from, to, blend)
        .sub(path)
        .multiplyScalar(1 / scale)
        .applyQuaternion(restAngle)
        .lerp(ankle, 1 - activity);
      target.x -= offsetX;
      target.y += height - rig.position.y / scale;
      sole
        .copy(ankleToPad)
        .applyAxisAngle(up, yaw)
        .add(dir.copy(target).applyQuaternion(rig.quaternion))
        .multiplyScalar(scale)
        .add(rig.position);
      const wading = fieldPath && Math.abs(sole.x + 29) < 19;
      const bed = wading ? fordDepth(sole.x, sole.z) : 0;
      if (fieldPath) {
        // Lift the toes clear of the water on the swing. The soles stay
        // locked at the riverbed, independently of the height of the hips.
        const extra = swing * Math.min(0.21, bed * 0.64);
        target.y += (extra - bed) / scale;
        const y = height * scale + extra - bed - surface;
        const wet = y <= 0,
          wasWet = lastY <= 0;
        if (
          fx.water &&
          wet !== wasWet &&
          time > lastTime &&
          time - lastTime < 0.3 &&
          time - lastSplash > 0.085
        ) {
          const f = lastY / (lastY - y);
          const x = lastX + f * (sole.x - lastX),
            z = lastZ + f * (sole.z - lastZ);
          const strength = weight * (0.25 + 0.75 * smooth((fordDepth(x, z) - 0.03) / 0.13));
          if (strength > 0.04 && fx.water.step(x, z, time, strength, wet, yaw)) {
            lastSplash = time;
            // A slicing step produces less sound than a fast plunge.
            const rate = Math.abs(lastY - y) / (time - lastTime);
            const force = 0.59 + 0.51 * smooth(rate / 2.55);
            play(
              wet ? 'splash' : 'drip',
              x,
              z,
              (wet ? 0.94 : 0.44) * Math.sqrt(strength) * force,
              (1.12 - 0.36 * Math.min(weight, 1.35)) * (front ? 1.04 : 1),
            );
          }
        }
        lastTime = time;
        lastX = sole.x;
        lastY = y;
        lastZ = sole.z;
      }
      const contact =
        beat !== previous && beat >= 0 && (beat > 0 || offset > 0) && previous === beat - 1 && activity > 0.16;
      previous = beat;
      if (contact) {
        if (front) foreAt = time;
        else hindAt = time;
        const heavy = weight * (front ? 0.49 : 1);
        const speed = small
          ? (s.id === 'compy' ? 2.6 : 2.12) / Math.sqrt(scale)
          : (1.12 - 0.31 * weight) * (left ? 0.97 : 1.03) * (front ? 1.06 : 1);
        play(left ? 'stepA' : 'stepB', sole.x, sole.z, (bed > 0.04 ? 0.18 : 0.84) * heavy, speed);
        if (weight >= 0.9 && !front) play('quake', sole.x, sole.z, 0.27 * heavy, speed * 0.89);
        fx.land(sole.x, sole.z, time, weight, front, yaw, print);
      }
      fx.shadow(sole.x, sole.z, yaw, contactWidth * (1 - (0.52 * height) / lift), contactWidth * 1.24);
      // The planted foot is specified in world space. Solve the knee from the
      // intersection of two spheres in the moving pelvis coordinate system.

      // Undo the entire torso transform only after computing contact effects.
      // Both ankle position and sole orientation stay locked in world space.
      target.sub(body.position).applyQuaternion(toBody);
      dir.subVectors(target, hip);
      const distance = T.MathUtils.clamp(dir.length(), Math.abs(a - b) + 0.0001, a + b - 0.0001);
      dir.normalize();
      const reach = (distance * distance + a * a - b * b) / (2 * distance);
      bend.copy(pole).addScaledVector(dir, -dir.dot(pole)).normalize();
      shin.position
        .copy(hip)
        .addScaledVector(dir, reach)
        .addScaledVector(bend, Math.sqrt(Math.max(0, a * a - reach * reach)));
      upper.quaternion.setFromUnitVectors(femur, bend.subVectors(shin.position, hip).normalize());
      shin.quaternion.setFromUnitVectors(tibia, bend.subVectors(target, shin.position).normalize());
      foot.position.copy(target);
      foot.rotation.set((-0.22 * height) / lift, yaw - rig.rotation.y, 0, 'YXZ');
      foot.quaternion.premultiply(toBody);
    };
  });
  obstacle.length = torso;
  obstacle.width = (small ? s.radius * 0.39 : s.radius * 0.59 + 0.15) * scale;
  function locate(pose: Pose, sway: number, drop: number) {
    rig.rotation.y = pose.yaw;
    rig.position.set(pose.x + sway * Math.cos(pose.yaw), -drop, pose.z - sway * Math.sin(pose.yaw));
    obstacle.x = pose.x;
    obstacle.z = pose.z;
    obstacle.angle = pose.yaw;
  }
  const walk = (time: number, life: number, now = time) => {
    if (!life || now < hindAt || now < foreAt) hindAt = foreAt = -Infinity;
    const rest: Gesture = { idle: 0, scan: 0 };
    const cycle = life ? cycleAt(time, rest) : 0;
    const moving = 1 - rest.idle;
    const pose = route(cycle),
      phase = cycle * tau;
    const awake = life * smooth(cycle * (four ? 8 : 3.6));
    const activity = awake * moving;
    const weightShift = s.id === 'anky' ? brace(now) : null;
    // Local +X is the right side. A quadruped loads its right hip while
    // backL swings. A biped loads the left leg midway through its stance.
    const support = phase - Math.PI * (four ? 1 - stance : stance + 1);
    const load = Math.cos(support);
    const settling = smooth(cycle / (four ? 0.19 : 0.25)) * life * moving;
    const heavy = transfer * settling;
    const sway =
      (weightShift?.sway ?? 0) * life +
      (spar ? 0 : running ? scale * lift * 0.19 * Math.sin(phase - 0.55) * activity : heavy * load);
    // The chest follows the forefoot sequence, damping the displacement
    // while the opposite diagonal supports the animal. Roll peaks later.
    const chest = four ? 0.62 * Math.cos(support - tau * foreLag) + 0.38 * load : load;
    const twist = four ? Math.atan2(heavy * (chest - load), torso) : 0;
    const roll = -(0.018 + 0.024 * burden) * Math.cos(support - (four ? 0.51 : 0.2)) * (walking ? settling : 0);
    body.rotation.set(0, twist, roll, 'YXZ');
    body.position.copy(pelvis).applyQuaternion(body.quaternion).negate().add(pelvis);
    toBody.copy(body.quaternion).invert();
    offsetX = sway / scale;
    const compression = running
      ? 0.19 + 0.21 * Math.cos(2 * phase - tau * stance)
      : four
        ? 0.34 + 0.065 * Math.cos(2 * (phase - tau * (1 - stance)) - 0.38)
        : 0.32 + 0.14 * Math.cos(2 * phase - 0.38);
    const sink = depth * (loaded(now - hindAt) + 0.55 * loaded(now - foreAt));
    const drop =
      scale * lift * (compression * activity + (running ? 0.34 : 0.24) * rest.idle * awake) +
      (sink + (weightShift?.drop ?? 0)) * life;
    // Spread the change in ground height over the space between the feet.
    const under =
      fieldPath && Math.abs(pose.x + 29) < 25
        ? 0.5 *
          (fordDepth(pose.x, pose.z) +
            fordDepth(pose.x + torso * Math.sin(pose.yaw), pose.z + torso * Math.cos(pose.yaw)))
        : 0;
    locate(pose, sway, drop + under);
    pathYaw = pose.yaw;
    path.set(pose.x, 0, pose.z);
    restAngle.setFromAxisAngle(up, -pathYaw);
    fx.shadow(
      rig.position.x + Math.sin(pose.yaw + twist) * torso * 0.48,
      rig.position.z + Math.cos(pose.yaw + twist) * torso * 0.48,
      pose.yaw,
      s.radius * 1.7 * scale,
      torso + 2.4 * weight,
    );
    for (const leg of legs) leg(cycle, now, walking ? life : awake);
    const turn = route(cycle + 0.48).yaw - route(cycle - 0.48).yaw;
    const bend = T.MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.62, 0.62);
    return {
      phase,
      activity,
      roll,
      twist,
      idle: rest.idle,
      sip: rest.sip,
      scan: rest.scan * gazeSide,
      beat: Math.sin(phase) * activity,
      bend: bend * activity,
    };
  };
  // The torso centre moves less than the hips on the staggered gait.
  // Reserve part of the excursion while predicting a crossing.
  return Object.assign(walk, {
    family,
    advance(time: number) {
      locate(route(cycleAt(time)), offsetX * scale, -rig.position.y);
    },
    swayAllowance: walking ? 0.6 * transfer : 0,
    reserve: (time: number) => route(cycleAt(time, undefined, true)),
    predict: (time: number) => route(cycleAt(time)),
  });
}
