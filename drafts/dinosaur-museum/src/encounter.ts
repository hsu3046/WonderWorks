// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';
import type { Play } from './sound';

// A short approach followed by two different circuits. Phase is measured in
// strides, including planted turns. Both feet are down at phase 2 and 3.
export const duelPeriod = 52;
export const impactAt = 2.8;
export function encounterPhase(t: number) {
  const lap = Math.floor(t / duelPeriod),
    u = t - lap * duelPeriod;
  let phase;
  if (u < 1.48) phase = 0;
  else if (u < impactAt) {
    const r = (u - 1.48) / (impactAt - 1.48);
    phase = 2 * r ** 1.52;
  } else if (u < 3.39) phase = 2;
  else if (u < 4.89) phase = 2 + T.MathUtils.smoothstep(u, 3.39, 4.89);
  else if (u < 49.8) {
    const a = (u - 4.89) / (49.8 - 4.89);
    phase = 3 + 50 * (a - 0.032 * Math.sin(a * Math.PI * 4));
  } else phase = 53;
  return lap * 53 + phase;
}

// Distances to the crowns are measured with the neck folded forward.
// The two poses differ slightly to compensate for the smaller animal.
export function encounterRoute(x: number, z: number, second: boolean, fitted = false) {
  const sign = second ? -1 : 1;
  // A shorter dome on the fitted pair leaves a 10.5 cm gap at the
  // original stop. Keep the gallery's skeletal contact unchanged.
  const meet = fitted ? (second ? 1.389 : 1.476) : second ? 1.442 : 1.529;
  const start = meet + 2.14;
  const path = (
    second
      ? [
          [-1.19, -meet],
          [0.66, -meet],
          [2.33, -meet],
          [7, 3.45],
          [10.4, 6.53],
          [14.85, 5.25],
          [15.15, 2.61],
          [13.2, 0.95],
          [6.49, -0.98],
          [2.5, -4.9],
          [-1, -7.76],
          [-1.98, -6.99],
          [-1.13, -6.26],
          [0, -start - 1.62],
          [0, -start],
          [0, -start + 2],
        ]
      : [
          [1.19, meet],
          [-0.66, meet],
          [-2.33, meet],
          [-8.58, -1.27],
          [-13.72, -3.46],
          [-17.53, -2.16],
          [-16.04, 2.35],
          [-12.81, 4.56],
          [-7.83, 5.68],
          [-3.84, 5.96],
          [-0.85, 6.54],
          [1.72, 6.36],
          [1.28, 5.51],
          [0, start + 1.65],
          [0, start],
          [0, start - 2],
        ]
  ).map(([a, b]) => new T.Vector3(a, 0, b));
  const circuit = new T.CatmullRomCurve3(path);
  circuit.arcLengthDivisions = 750;
  const lengths = circuit.getLengths(),
    len = circuit.getLength();
  const from = lengths[Math.round(750 / 15)] / len,
    to = lengths[Math.round((750 * 14) / 15)] / len;
  const pt = new T.Vector3(),
    tangent = new T.Vector3();
  return (cycle: number) => {
    const u = T.MathUtils.euclideanModulo(cycle, 53);
    const yaw = second ? 0 : Math.PI;
    if (u <= 2) return { x, z: z + sign * (start - 1.07 * u), yaw };
    // Plant the feet in turn to face out of the lock before walking on.
    if (u < 3) {
      const a = T.MathUtils.smoothstep(u, 2, 3);
      return { x: x - 0.66 * sign * a, z: z + sign * meet, yaw: yaw + (a * Math.PI) / 2 };
    }
    const f = T.MathUtils.lerp(from, to, (u - 3) / 50);
    circuit.getPointAt(f, pt);
    // Average direction across a body length on the far turns.
    tangent.subVectors(circuit.getPointAt(f + 0.017), circuit.getPointAt(f - 0.017));
    return { x: x + pt.x, z: z + pt.z, yaw: Math.atan2(tangent.x, tangent.z) };
  };
}

export function sparring(rig: T.Group, second: boolean, play: Play) {
  const head = rig.getObjectByName('head')!,
    jaw = rig.getObjectByName('jaw')!;
  const neck = [0, 1, 2, 3].map((i) => rig.getObjectByName('neck' + i)!);
  const arms = ['armL', 'armR'].map((n) => rig.getObjectByName(n)!);
  const pos = new T.Vector3();
  let previous = -1;
  return (t: number, life: number) => {
    if (!life) {
      previous = -1;
      return;
    }
    const lap = Math.floor(t / duelPeriod),
      u = t % duelPeriod,
      dt = u - impactAt;
    const hold = life * (1 - T.MathUtils.smoothstep(u, 3.45, 5.3) + T.MathUtils.smoothstep(u, 49, 51.9));
    const ready = T.MathUtils.smoothstep(u, second ? 0.31 : 0.53, 1.64);
    const lower = ready * (1 - T.MathUtils.smoothstep(dt, 0.065, 0.49));
    const shock = dt < 0 ? 0 : Math.sin(16 * dt) * Math.exp(-6.5 * dt);
    const pitch = (second ? 0.697 : 0.82) * lower - 0.13 * shock;
    const turn = T.MathUtils.smoothstep(dt, 0.036, 0.334) * (1 - T.MathUtils.smoothstep(dt, 0.85, 1.62));
    if (hold > 0) {
      neck.forEach((n, i) => {
        n.rotation.x = T.MathUtils.lerp(n.rotation.x, pitch * [0.48, 0.31, 0.15, 0.06][i], hold);
        n.rotation.y = T.MathUtils.lerp(n.rotation.y, turn * 0.285, hold);
      });
      head.rotation.set(
        T.MathUtils.lerp(head.rotation.x, 1.445 * lower - pitch - 0.37 * shock, hold),
        T.MathUtils.lerp(head.rotation.y, 0.3 * turn, hold),
        head.rotation.z * (1 - hold),
      );
      jaw.rotation.x *= 1 - hold * lower;
      for (const arm of arms) arm.rotation.x = T.MathUtils.lerp(arm.rotation.x, 0.47 * lower + 0.26 * shock, hold);
    }
    if (!second && dt >= 0 && dt < 0.3 && previous !== lap) {
      previous = lap;
      head.getWorldPosition(pos);
      play('clash', pos.x, pos.z, 0.94, 1);
      play('quake', pos.x, pos.z, 0.4, 1.42);
    }
    return hold * (lower * 0.225 - shock * 0.27);
  };
}
