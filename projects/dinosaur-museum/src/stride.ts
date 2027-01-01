// SPDX-License-Identifier: GPL-3.0-only
import type { PerspectiveCamera } from 'three';
import type { Visitor } from './walk';

// Only distance travelled after collision resolution drives the camera.
export function walking(visitor: Visitor) {
  let phase = 0.6,
    strength = 0,
    pace = 0;
  return {
    stop() {
      strength = 0;
      phase = 0.6;
      pace = 0;
    },
    tick(distance: number, dt: number) {
      const speed = Math.min(5.6, distance / Math.max(0.001, dt));
      const force = Math.min(1, speed / 2.65);
      strength += (force - strength) * (1 - Math.exp(-dt * 13));
      pace += (Math.min(1, speed / 5.6) - pace) * (1 - Math.exp(-dt * 10));
      if (speed > 0.16 && dt > 0) {
        phase += distance / (0.75 + 0.208 * speed);
        phase %= 2;
      } else if (strength < 0.012) {
        strength = 0;
        phase = 0.6;
      }
      return strength > 0;
    },
    apply(camera: PerspectiveCamera) {
      const p = phase * Math.PI,
        amount = strength * (0.74 + 0.53 * pace);
      const sway = 0.017 * amount * Math.sin(p - 0.4);
      camera.position.x += Math.cos(visitor.yaw) * sway;
      camera.position.z -= Math.sin(visitor.yaw) * sway;
      camera.position.y -= 0.019 * amount * Math.cos(p * 2 - 0.35);
      camera.rotation.z += 0.0026 * amount * Math.sin(p - 0.28);
      camera.rotation.x -= 0.0016 * amount * Math.sin(p * 2);
    },
  };
}
