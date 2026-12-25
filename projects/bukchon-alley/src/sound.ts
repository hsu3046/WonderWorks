// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A winter evening in the lane: the city beyond the roofs, wind in the juniper and one's own steps.
import { gusts } from '../../shared/runtime/nature.ts';
import { chance, createSound, near, type Mixer } from '../../shared/runtime/sound.ts';

export interface Moment {
  time: number;
  x: number;
  z: number;
  /** Radians, anticlockwise from north. */
  yaw: number;
  /** Metres walked so far. */
  steps: number;
  /** 0 at dusk and 1 at night. */
  night: number;
}

const JUNIPER = [-14.2, -1.6] as const,
  SHOP = [-4, -1.3] as const,
  ROAD = [18, 2] as const;
/** From -1 on the left to 1 on the right of someone who looks along `yaw`. */
export function side(x: number, z: number, yaw: number, [px, pz]: readonly [number, number]): number {
  const dx = px - x,
    dz = pz - z,
    far = Math.hypot(dx, dz);
  return far < 0.3 ? 0 : ((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / far) * 0.8;
}

function footfall(mixer: Mixer, left: boolean) {
  const pan = left ? -0.12 : 0.12,
    level = 0.055 + Math.random() * 0.02;
  mixer.burst({ filter: 'lowpass', hz: 420, to: 140, q: 0.6, length: 0.09, level: level * 1.5, pan });
  // Grit under the sole, a moment after the heel.
  mixer.burst({ filter: 'bandpass', hz: 2600 + Math.random() * 900, q: 0.7, length: 0.07, level: level * 0.55, pan, delay: 0.035, echo: 0.2 });
}

export const createLaneSound = (button: HTMLButtonElement) =>
  createSound<Moment>(
    button,
    (mixer) => {
      const city = mixer.noise({ filter: 'lowpass', hz: 190 }),
        street = mixer.noise({ filter: 'bandpass', hz: 520, q: 0.5 });
      const needles = mixer.noise({ filter: 'bandpass', hz: 2300, q: 0.45 }),
        eaves = mixer.noise({ filter: 'bandpass', hz: 480, q: 0.6 });
      const fan = mixer.drone({ wave: 'triangle', hz: 118, cutoff: 260 });
      let passing = 0;
      return (now, before, seconds) => {
        const wind = gusts(now.time);
        city.level(0.2 - 0.05 * now.night);
        // A car goes by on Bukchon-ro now and then.
        if (chance(1 / 26, seconds)) passing = 1;
        passing = Math.max(0, passing - seconds / 6);
        street.level(0.018 + 0.05 * Math.sin(passing * Math.PI) ** 2, 0.4);
        street.pan(side(now.x, now.z, now.yaw, ROAD), 0.3);
        street.tone(430 + 260 * passing, 0.4);
        const tree = near(Math.hypot(now.x - JUNIPER[0], now.z - JUNIPER[1]), 5);
        needles.level(0.012 + 0.11 * wind * tree, 0.5);
        needles.pan(side(now.x, now.z, now.yaw, JUNIPER), 0.2);
        eaves.level(0.02 + 0.035 * wind, 0.7);
        fan.level(0.03 * near(Math.hypot(now.x - SHOP[0], now.z - SHOP[1]), 2.2), 0.3);
        fan.pan(side(now.x, now.z, now.yaw, SHOP), 0.2);
        const stride = 0.68;
        const pace = Math.floor(now.steps / stride);
        if (pace > Math.floor(before.steps / stride) && now.steps - before.steps < stride) footfall(mixer, pace % 2 === 0);
      };
    },
    { room: 0.7, volume: 0.85 },
  );
