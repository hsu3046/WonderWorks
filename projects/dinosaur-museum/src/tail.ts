// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';
import type { walker } from './gait';
import type { Play } from './sound';

const smooth = T.MathUtils.smoothstep;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const up = new T.Vector3(0, 1, 0),
  right = new T.Vector3(1, 0, 0);
const swingPeriod = 15.6;
const sweepStart = 2.77;

// A long draw, rapid sweep, overshoot and a much slower return. The lever
// at the end of the club moves as one piece, driven by the base.
function sweep(t: number) {
  return (
    0.94 * smooth(t, 0.55, 2.28) -
    2.16 * smooth(t, 2.63, 3.47) +
    1.39 * smooth(t, 3.52, 5.04) -
    0.17 * smooth(t, 5.04, 6.16)
  );
}
// Counterbalance from the hips. Feed this into the leg solver before
// planting the feet so the body can brace without dragging the toes.
export function brace(now: number) {
  const t = now % swingPeriod;
  const side = Math.floor(now / swingPeriod) % 2 ? -1 : 1;
  const crouch =
    smooth(t, 0.74, 2.55) - smooth(t, 2.63, 3.59) + 0.54 * (smooth(t, 3.14, 3.66) - smooth(t, 3.71, 5.5));
  return { sway: 0.093 * side * sweep(t + 0.065), drop: 0.103 * crouch };
}

function frame(q: T.Quaternion, yaw: number, pitch: number, tmp: T.Quaternion) {
  return q.setFromAxisAngle(up, yaw).multiply(tmp.setFromAxisAngle(right, pitch));
}

// Work in absolute tangent angles along the tail, expressed relative to the
// pelvis. Converting them back to local joints preserves every link length.
export function tailMotion(
  rig: T.Group,
  id: string,
  walk: ReturnType<typeof walker>,
  seed: number,
  play: Play,
) {
  const mesh = rig.getObjectByName('tail') as T.SkinnedMesh;
  const bones = mesh.skeleton.bones;
  const end = new T.Vector3().fromArray(rig.getObjectByName('body')!.userData.tailEnd);
  const lengths = bones.map((_, i) => (bones[i + 1]?.position ?? end).length());
  const length = lengths.reduce((a, b) => a + b);
  const club = id === 'anky',
    spiked = id === 'stego',
    long = id === 'diplo' || id === 'brachio';
  const sprinter = id === 'raptor' || id === 'compy' || id === 'galli';
  const flexible = long || id === 'spino';
  const flex = club ? 0.21 : sprinter ? 0.31 : flexible ? 0.74 : spiked ? 0.49 : 0.46;
  const freq = long ? 0.84 : sprinter ? 2.42 : 1.32;
  const tmp = new T.Quaternion(),
    rotation = new T.Quaternion(),
    parent = new T.Quaternion();
  const tip = new T.Vector3();
  let arc = 0;
  const links = bones.map((bone, i) => {
    const delta = bones[i + 1]?.position ?? end;
    const u = (arc + 0.5 * lengths[i]) / length;
    arc += lengths[i];
    const yaw = Math.atan2(-delta.x, -delta.z);
    const pitch = Math.asin(delta.y / lengths[i]);
    const rest = frame(new T.Quaternion(), yaw, pitch, tmp).invert();
    return { bone, u, yaw, pitch, rest };
  });
  // Culling and ray tests must include the whole fan swept out by the tail.
  mesh.boundingSphere = new T.Sphere(bones[0].position.clone(), length * 1.16 + 0.6);
  const past = new Float64Array(9);
  const lag = club ? 1.65 : sprinter ? 0.49 : long ? length / 0.46 : length * 0.72;
  let lastSwing = -1;
  return (now: number, time: number, life: number, stride: ReturnType<typeof walk>, bounce = 0) => {
    if (!life) {
      for (const { bone } of links) bone.quaternion.identity();
      lastSwing = -1;
      return 0;
    }
    // Average the headings traced by the hips. Unwrap before interpolating
    // so crossing north can't snap the tail through the opposite side.
    let angle = rig.rotation.y;
    for (let i = 1; i < past.length; i++) {
      const p = walk.predict(Math.max(0, time - (lag * i) / 8));
      past[i] = past[i - 1] + wrap(p.yaw - angle);
      angle = p.yaw;
    }
    const phase = now * freq + seed;
    const elapsed = now + (spiked ? 8.7 : 0);
    const lap = Math.floor(elapsed / swingPeriod),
      local = elapsed - lap * swingPeriod;
    const side = lap % 2 ? -1 : 1;
    const strike = club || spiked;
    const action = strike ? side * sweep(local) : 0;
    parent.identity();
    for (const { bone, u, yaw, pitch, rest } of links) {
      const a = club ? Math.min(u, 0.53) / 0.53 : u;
      const s = a * 8,
        i = Math.min(7, Math.floor(s));
      const trail = T.MathUtils.lerp(past[i], past[i + 1], s - i);
      const falloff = club ? 1 - (1 - a) ** 2 : a;
      const travel = phase - (long ? 5.36 : 4.64) * a;
      const wave = (0.79 * Math.sin(travel) + 0.27 * Math.sin(0.63 * phase - 5.8 * a + 0.6)) * flex;
      const gait =
        Math.sin(stride.phase - 3.25 * a) * stride.activity * (sprinter ? 0.056 : long ? 0.092 : 0.082);
      const follow = (long ? 2.05 : 0.91) * Math.tanh(trail / (long ? 2.05 : 0.91));
      // A small answering sweep travels towards the tip after the head
      // has turned. Keep the rigid club on its own bracing sequence.
      const swish = Math.abs(stride.scan) - 0.19 * a;
      const flick = strike
        ? 0
        : Math.sign(stride.scan) *
          flex *
          0.57 *
          (smooth(swish, 0.14, 0.36) - 1.6 * smooth(swish, 0.38, 0.61) + 0.6 * smooth(swish, 0.61, 0.81));
      const arcYaw =
        (wave * (1 - 0.45 * stride.idle) + gait + flick) * falloff +
        follow * (club ? 0.47 : long ? 1.07 : 0.79);
      const weight = club ? smooth(a, -0.11, 0.91) : smooth(a, -0.15, 1.02);
      const lash = strike
        ? side * sweep(local - (club ? 0.125 : 0.34) * a) * weight * (club ? 1.12 : 0.94)
        : 0;
      const lift =
        ((club ? 0.066 : long ? 0.205 : 0.153) * Math.sin(travel * 1.17 - 0.9) +
          0.054 * Math.cos(phase * 0.42 - 3.2 * a)) *
          falloff +
        0.047 * Math.sin(stride.phase - 2.9 * a) * stride.activity * falloff;
      const aim = yaw + life * (arcYaw + lash - yaw * (club ? 0.85 : 0.64));
      const elevation =
        pitch + life * (lift + (long ? 0.072 : 0.096) * a + 0.17 * Math.abs(lash)) + bounce * falloff;
      frame(rotation, aim, elevation, tmp).multiply(rest);
      bone.quaternion.copy(parent).invert().multiply(rotation);
      parent.copy(rotation);
    }
    if (strike && local >= sweepStart && local < sweepStart + 0.27 && lastSwing !== lap) {
      lastSwing = lap;
      bones.at(-1)!.localToWorld(tip.copy(end));
      play('sweep', tip.x, tip.z, club ? 1.08 : 0.59, club ? 0.9 : 1.12);
    }
    return action * life;
  };
}
