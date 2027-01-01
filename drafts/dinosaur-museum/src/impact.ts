// SPDX-License-Identifier: GPL-3.0-only
import { MathUtils, type PerspectiveCamera } from 'three';

export type Landing = (x: number, z: number, t: number, weight: number, front: boolean) => void;

// A damped vertical impulse followed by a much smaller, faster vibration.
// Only the rendered camera moves. Walking, aiming and the map use the
// visitor's unperturbed pose, restored at the start of every frame.
export function footfalls(camera: PerspectiveCamera) {
  const smooth = MathUtils.smoothstep;
  const hits: { time: number; force: number; side: number }[] = [];
  function clear() {
    hits.length = 0;
  }
  const land: Landing = (x, z, time, weight, front) => {
    if (weight < 0.68) return;
    const dx = x - camera.position.x,
      dz = z - camera.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance >= 20) return;
    const a = Math.cos(camera.rotation.y),
      b = Math.sin(camera.rotation.y);
    const ahead = -dx * b - dz * a;
    if (ahead <= 0) return;
    // Allow a visible leg to drive the effect when the foot is just below
    // the frame. Fade at the sides of the actual horizontal field of view.
    const side = dx * a - dz * b;
    const half = MathUtils.degToRad(camera.fov) / 2;
    const edge = Math.tan(half) * camera.aspect * ahead;
    const visible = 1 - smooth(Math.abs(side), edge * 0.72, edge + 0.48 * weight);
    const top = Math.atan2(4 * weight - camera.position.y, distance);
    const bottom = Math.atan2(-camera.position.y, distance);
    const vertical = 1 - smooth(Math.max(camera.rotation.x - top, bottom - camera.rotation.x), half, half + 0.23);
    const strength = Math.min(1, (weight - 0.59) / 0.89);
    const force = strength * (front ? 0.56 : 1) * visible * vertical * (1 - smooth(distance, 3.4, 20));
    if (force > 0.025) hits.push({ time, force, side: side / distance });
  };
  function apply(now: number) {
    let drop = 0,
      pitch = 0,
      tilt = 0;
    for (let i = hits.length - 1; i >= 0; i--) {
      const hit = hits[i];
      const age = now - hit.time;
      if (age < 0 || age >= 0.56) {
        hits.splice(i, 1);
        continue;
      }
      const t = age + 0.012;
      const gain = hit.force * (1 - smooth(age, 0.34, 0.56));
      // Strengthen the initial compression, leaving the settling motion unchanged.
      const punch = 1 + 0.15 * (1 - smooth(age, 0.06, 0.16));
      const thud = gain * Math.exp(-6.6 * t) * Math.sin(26 * t);
      const ring = gain * Math.exp(-10 * t) * Math.sin(61 * t);
      drop += punch * (0.106 * thud + 0.017 * ring);
      pitch += punch * (0.016 * thud + 0.004 * ring);
      tilt += hit.side * (0.009 * thud - 0.003 * ring);
    }
    // Bound coincident steps even where several large animals cross.
    camera.position.y -= MathUtils.clamp(drop, -0.064, 0.095);
    camera.rotation.x -= MathUtils.clamp(pitch, -0.011, 0.015);
    camera.rotation.z += MathUtils.clamp(tilt, -0.005, 0.005);
  }
  return { land, apply, clear };
}
