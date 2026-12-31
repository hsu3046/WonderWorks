// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The pump-action shotgun that waits in one of the rooms, as long as a real one: a barrel of 47 cm and
// 96 cm from the muzzle to the butt. It has the grip of the pistol, so the
// same right hand fits round it, and a second grip under the fore-end for its mirror image.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mesh } from '../shared/studio';
import { BACK, CLICK, EACH, FORTH, REACH } from './shells.ts';
import type { Shells } from './shells.ts';

export type Finishes = Record<'black' | 'steel' | 'edge' | 'bright' | 'shadow' | 'amber' | 'glow' | 'red', T.Material>;
/** From the grip in the right hand to the one in the left. */
const FORE = new T.Vector3(0, 0.004, -0.395),
  /** Where the shells go in. */
  PORT = new T.Vector3(0.012, -0.055, -0.15);

export function buildShotgun(mats: Finishes, right: T.Mesh) {
  const prop = new T.Group(),
    /** The fore-end, which runs back along the tube with the left hand on it. */
    pump = new T.Group(),
    still = new Map<T.Material, T.BufferGeometry[]>(),
    sliding = new Map<T.Material, T.BufferGeometry[]>();
  let batches = still;
  const bake = (mat: T.Material, g: T.BufferGeometry) => {
    batches.set(mat, [...(batches.get(mat) ?? []), g.index ? g.toNonIndexed() : g]);
  };
  const panel = (mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0.002, pitch = 0) =>
    bake(mat, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)).rotateX(pitch).translate(x, y, z));
  const tube = (mat: T.Material, y: number, radius: number, from: number, to: number, end = radius, sides = 24) =>
    bake(mat, new T.CylinderGeometry(end, radius, from - to, sides).rotateX(-Math.PI / 2).translate(0, y, (from + to) / 2));

  // The receiver, rounded on top, with the port where the empty cases leave.
  panel(mats.steel, 0, 0.006, -0.085, 0.043, 0.078, 0.236, 0.012);
  panel(mats.steel, 0, 0.012, 0.034, 0.039, 0.06, 0.03, 0.012);
  panel(mats.shadow, 0.0205, 0.017, -0.105, 0.004, 0.026, 0.078, 0.001);
  panel(mats.bright, 0.019, 0.017, -0.105, 0.004, 0.02, 0.07, 0.001);
  panel(mats.edge, 0, 0.046, -0.085, 0.012, 0.004, 0.22, 0.001);
  // The barrel over the tube of the magazine, and the clamp that holds both.
  tube(mats.steel, 0.028, 0.0142, -0.2, -0.674);
  tube(mats.bright, 0.028, 0.0143, -0.67, -0.676);
  tube(mats.shadow, 0.028, 0.0112, -0.664, -0.6768);
  tube(mats.black, -0.004, 0.0132, -0.2, -0.61);
  tube(mats.steel, -0.004, 0.0146, -0.61, -0.638, 0.0125);
  panel(mats.black, 0, 0.012, -0.592, 0.034, 0.05, 0.022, 0.006);
  // The stock, with a cheek piece, a hollow under it and a pad against the shoulder.
  tube(mats.steel, -0.004, 0.0155, 0.12, 0.04);
  panel(mats.black, 0, -0.004, 0.158, 0.036, 0.042, 0.19, 0.014);
  panel(mats.black, 0, 0.0125, 0.175, 0.03, 0.026, 0.13, 0.011);
  panel(mats.black, 0, -0.049, 0.232, 0.032, 0.09, 0.044, 0.01, 0.12);
  panel(mats.black, 0, -0.063, 0.172, 0.026, 0.018, 0.12, 0.007, -0.5);
  panel(mats.shadow, 0, -0.038, 0.265, 0.038, 0.134, 0.024, 0.009);
  for (const y of [-0.075, -0.05, -0.025, 0]) panel(mats.edge, 0, y, 0.2782, 0.03, 0.004, 0.0015, 0.0006);
  // A guard with slots over the hot barrel.
  panel(mats.black, 0, 0.0445, -0.395, 0.026, 0.006, 0.35, 0.003);
  for (let i = 0; i < 11; i++) panel(mats.shadow, 0, 0.0478, -0.245 - i * 0.03, 0.012, 0.002, 0.017, 0.0008);
  // Sights: a notch between two dots at the back and one dot in front.
  for (const s of [-1, 1]) {
    panel(mats.black, s * 0.0105, 0.055, 0.012, 0.009, 0.016, 0.018, 0.002);
    panel(mats.glow, s * 0.0105, 0.058, 0.0215, 0.0036, 0.0036, 0.001, 0.0005);
  }
  panel(mats.black, 0, 0.05, -0.654, 0.006, 0.018, 0.014, 0.002);
  panel(mats.glow, 0, 0.0565, -0.6465, 0.0036, 0.0036, 0.001, 0.0005);
  // The grip, the trigger and its guard sit exactly where they are on the pistol.
  panel(mats.black, 0, -0.041, -0.02, 0.036, 0.03, 0.1, 0.008);
  panel(mats.black, 0, -0.111, 0.02, 0.058, 0.168, 0.105, 0.014, -0.26);
  panel(mats.steel, 0, -0.194, 0.044, 0.058, 0.008, 0.108, 0.003, -0.2);
  panel(mats.black, 0, -0.082, -0.126, 0.02, 0.062, 0.009, 0.003, 0.1);
  panel(mats.black, 0, -0.114, -0.077, 0.02, 0.009, 0.092, 0.003);
  panel(mats.black, 0, -0.109, -0.123, 0.02, 0.017, 0.009, 0.003, -0.75);
  panel(mats.steel, 0, -0.066, -0.076, 0.011, 0.028, 0.01, 0.003, 0.18);
  panel(mats.steel, 0, -0.087, -0.08, 0.011, 0.022, 0.008, 0.003, -0.3);
  // Pins, the safety and a loop for a sling.
  for (const s of [-1, 1])
    for (const z of [-0.18, -0.03]) bake(mats.edge, new T.SphereGeometry(1, 12, 8).scale(0.002, 0.005, 0.005).translate(s * 0.0212, -0.014, z));
  panel(mats.amber, 0, 0.034, 0.03, 0.012, 0.02, 0.012, 0.003);
  // Four spare shells on the left side.
  panel(mats.black, -0.0245, 0.006, -0.085, 0.006, 0.026, 0.118, 0.002);
  for (let i = 0; i < 4; i++) {
    const z = -0.045 - i * 0.027;
    bake(mats.red, new T.CylinderGeometry(0.0098, 0.0098, 0.05, 14).translate(-0.036, 0.012, z));
    bake(mats.amber, new T.CylinderGeometry(0.0106, 0.0106, 0.014, 14).translate(-0.036, -0.02, z));
  }

  batches = sliding;
  panel(mats.black, 0, -0.002, -0.42, 0.052, 0.046, 0.185, 0.013);
  for (const s of [-1, 1]) for (let i = 0; i < 11; i++) panel(mats.shadow, s * 0.0258, -0.002, -0.343 - i * 0.0155, 0.003, 0.03, 0.006, 0.001);
  // Two bars run from it into the receiver.
  for (const s of [-1, 1]) panel(mats.steel, s * 0.017, -0.004, -0.268, 0.004, 0.012, 0.15, 0.001);
  panel(mats.black, FORE.x, -0.113 + FORE.y, 0.02 + FORE.z, 0.056, 0.166, 0.1, 0.014, -0.26);
  prop.add(pump);
  for (const [mat, all] of still) mesh(prop, mergeGeometries(all), mat);
  for (const [mat, all] of sliding) mesh(pump, mergeGeometries(all), mat);

  const mine = right.clone(),
    other = right.clone();
  other.scale.x *= -1;
  other.position.copy(FORE);
  prop.add(mine, other);
  /** The shell between the fingers on its way to the port. */
  const shell = new T.Group();
  mesh(shell, new T.CylinderGeometry(0.0098, 0.0098, 0.052, 14).rotateX(Math.PI / 2).translate(0, 0, -0.033), mats.red);
  mesh(shell, new T.CylinderGeometry(0.0106, 0.0106, 0.014, 14).rotateX(Math.PI / 2), mats.amber);
  prop.add(shell);

  const { smoothstep: ease, lerp } = T.MathUtils,
    away = new T.Vector3(-0.17, -0.34, 0.12),
    grip = new T.Vector3(0, -0.11, 0.02),
    at = new T.Vector3();
  let tilt = 0;
  return {
    prop,
    muzzle: new T.Vector3(0, 0.028, -0.735),
    /** Move the fore-end and the left hand. Returns how far the port is turned up and how hard the last shell went in. */
    work({ age, filling, changing }: Pick<Shells, 'age' | 'filling' | 'changing'>, dt: number) {
      const slid = age > 3 ? 0 : ease(age, BACK - 0.06, BACK + 0.02) * (1 - ease(age, FORTH - 0.07, FORTH + 0.01));
      pump.position.z = 0.088 * slid;
      // Down to the pocket and up to the port again for every shell.
      const turn = changing ? (filling - REACH) / EACH : 0,
        part = changing && turn > 0 ? turn - Math.floor(turn) : 0,
        load = changing ? Math.min(1, filling / REACH) : Math.max(0, tilt - dt / 0.12);
      tilt = load;
      const up = changing && filling > REACH ? ease(part, 0.1, 0.62) * (1 - ease(part, 0.76, 1)) : 0,
        click = changing && filling > REACH ? Math.exp(-Math.max(0, part * EACH - CLICK) * 16) * (part * EACH > CLICK ? 1 : 0) : 0;
      if (load > 0) {
        // The palm comes with the shell. The hand is modelled round a grip, so its middle leads.
        at.copy(away).lerp(PORT, up).sub(grip);
        other.position.copy(FORE).setZ(FORE.z + pump.position.z).lerp(at, ease(load, 0, 1));
      } else other.position.copy(FORE).setZ(FORE.z + pump.position.z);
      shell.visible = changing && filling > REACH && part * EACH < CLICK + 0.03;
      shell.position.copy(away).lerp(PORT, up).y += 0.014;
      return { load: ease(load, 0, 1), click, slid: lerp(0, 1, slid) };
    },
  };
}
