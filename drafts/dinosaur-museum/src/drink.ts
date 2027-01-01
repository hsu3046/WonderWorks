// SPDX-License-Identifier: GPL-3.0-only
import { MathUtils, Vector3, type Object3D, type BufferGeometry } from 'three';
import { sipExtension, drinkHalf } from './rest.ts';
import { bank, surface } from './river.ts';

const smooth = MathUtils.smoothstep;
export type Ripple = (x: number, z: number, time: number, weight: number, yaw: number) => void;

// Imported skins carry different neck proportions from the fossil mounts.
// Put the hinges inside their painted weight bands before binding, in metres
// from the hips. This leaves the undeformed vertices and their UVs untouched.
const hinges: Record<string, number[][]> = {
  brachio: [
    [6.25, 5],
    [7.7, 6.48],
    [9.3, 7.59],
    [10.85, 8.75],
    [12.09, 10.83],
  ],
  diplo: [
    [3.94, 5.32],
    [4.12, 6.65],
    [4.35, 8.03],
    [4.74, 9.42],
    [5.04, 10.79],
  ],
};
export function alignNeck(rig: Object3D, id: string) {
  const pivots = hinges[id];
  if (!pivots) return;
  for (let i = 0; i < pivots.length; i++) {
    const [y, z] = pivots[i],
      [py, pz] = pivots[i - 1] ?? [0, 0];
    rig.getObjectByName(i === 4 ? 'head' : 'neck' + i)!.position.set(0, y - py, z - pz);
  }
}

// The original weights below the skull follow the z axis. That shortens
// the last four vertebrae into one rigid section on an upright neck.
// Space the blends along the diagonal of the neck, leaving legs untouched.
// Only once per shared geometry, including the compact export.
const aligned = new WeakSet<BufferGeometry>();
export function fitNeck(geometry: BufferGeometry) {
  if (aligned.has(geometry)) return;
  aligned.add(geometry);
  const { position, skinWeight, skinIndex } = geometry.attributes;
  // In the fitted Brachiosaurus the first six bones run from body to head.
  // Stations follow the centre line from the shoulder to the skull.
  // Quadratic weights spread flexion across neighbouring joints.
  const centres = [9.8, 12.55, 15.48, 18.33, 21.45, 23.7];
  const values = new Float64Array(6);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i),
      z = position.getZ(i);
    if (y < 1.6 || z < 1.8) continue;
    const h = y + z;
    let k = 0;
    while (k < 4 && h > centres[k + 1]) k++;
    const u =
      h > centres[5]
        ? 5 + Math.min(0.5, (h - centres[5]) / 1.7)
        : k + MathUtils.clamp((h - centres[k]) / (centres[k + 1] - centres[k]), 0, 1);
    const at = Math.min(5, Math.round(u)),
      v = u - at;
    let left = 1,
      used = 0;
    for (let j = 0; j < 4; j++) {
      const index = skinIndex.getComponent(i, j),
        w = skinWeight.getComponent(i, j);
      if (index <= 5 || w < 0.0001) continue;
      skinIndex.setComponent(i, used, index);
      skinWeight.setComponent(i, used++, w);
      left -= w;
    }
    if (used === 4) continue;
    values.fill(0);
    const mix = smooth(z, 3.85, 5.95) * smooth(y, 4.65, 6.9);
    values[0] = 1 - mix;
    values[Math.max(at - 1, 0)] += 0.5 * (0.5 - v) ** 2 * mix;
    values[at] += (0.75 - v * v) * mix;
    values[Math.min(at + 1, 5)] += 0.5 * (0.5 + v) ** 2 * mix;
    const first = used;
    let total = 0;
    for (; used < 4; used++) {
      let best = 0;
      for (let j = 1; j <= 5; j++) if (values[j] > values[best]) best = j;
      skinIndex.setComponent(i, used, best);
      skinWeight.setComponent(i, used, values[best]);
      total += values[best];
      values[best] = 0;
    }
    for (let j = first; j < 4; j++)
      skinWeight.setComponent(i, j, (skinWeight.getComponent(i, j) * Math.max(left, 0)) / total);
  }
}

export function drinking(id: string, neck: Object3D[], head: Object3D, ripple?: Ripple) {
  const tall = id === 'brachio';
  const joints = [...neck, head];
  const bend = tall ? [0.932, 0.64, 0.124, -0.4, -0.581] : [0.448, 0.24, 0.222, 0.125, -0.14];
  const yaw = tall ? [-0.025, -0.018, 0, 0, 0.04] : [0.36, 0.24, 0.18, 0.08, 0.02];
  const [hy, hz] = hinges[id][4];
  // The low edge of the actual snout, expressed in the skull frame.
  const lip = tall ? new Vector3(0.225, 11.93 - hy, 13.34 - hz) : new Vector3(-0.18, 4.84 - hy, 12.96 - hz);
  const contact = new Vector3(),
    axis = new Vector3();
  let wet = false;
  return (seconds: number | undefined, now: number) => {
    if (seconds === undefined) {
      wet = false;
      return;
    }
    const half = drinkHalf(tall);
    const t = seconds;
    // Settle the forefeet, reach out, take two sips with a small swallow
    // between them and lift slowly. Start the reach at the skull.
    const swallow = smooth(t, -0.96, -0.29) * (1 - smooth(t, -0.23, 0.52));
    // Let the neck settle into the water, then undo the extra bend on
    // the swallow. The longer Brachiosaurus neck has greater leverage.
    const dip =
      smooth(t, -2.08 - sipExtension, -1.2 - sipExtension) *
      (1 - smooth(t, 1.04 + sipExtension, 1.94 + sipExtension)) *
      (1 - swallow);
    for (let j = 0; j < joints.length; j++) {
      const lag = (4 - j) * 0.105;
      const u =
        smooth(t, -half + lag, -1.86 - sipExtension + 0.3 * lag) *
        (1 - smooth(t, 1.52 + sipExtension + lag * 0.37, half - 0.44 + lag));
      const r = joints[j].rotation;
      // Small pulses at the jaw while submerged. Keep the nostrils clear.
      const pulse = j === 4 ? 0.003 * Math.sin(5.2 * t) * (1 - swallow) : 0;
      const settle = j === 0 ? (tall ? 0.01 : 0.011) : j === 3 ? 0.003 : 0;
      const pitch = pulse + dip * settle + bend[j] - (j === 0 ? 0.021 : j === 4 ? 0.072 : 0) * swallow;
      r.x += u * (pitch - r.x);
      r.y += u * (yaw[j] - r.y);
      r.z *= 1 - u;
    }
    if (Math.abs(t) > 2.6 + sipExtension) {
      wet = false;
      return;
    }
    head.localToWorld(contact.copy(lip));
    const touching = contact.y <= surface + 0.005 && bank(contact.x, contact.z) < -0.25;
    if (touching && !wet) {
      head.getWorldDirection(axis);
      ripple?.(contact.x, contact.z, now, tall ? 0.32 : 0.22, Math.atan2(axis.x, axis.z));
    }
    wet = touching;
  };
}
