// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import { MathUtils } from 'three';

const ease = (from: number, to: number, t: number) => MathUtils.smootherstep(t, from, to);

// One timeline for forward playback, pausing and arbitrary seeks. All times
// are seconds from the start of the shot.
export function flight(t: number) {
  const open = ease(57.78, 59.12, t) * (1 - ease(61.05, 62.12, t));
  const lift = MathUtils.smoothstep(t, 55, 61);
  const dock = ease(58, 60.8, t);
  const power = ease(53, 55.7, t) * (1 - ease(58.4, 60.95, t));
  const arrival = MathUtils.smoothstep(t, 46, 52);
  const bank = ease(62.17, 63.3, t);
  const thrust = ease(62.23, 62.96, t);
  const launch = MathUtils.clamp((t - 62.83) / 1.95, 0, 1) ** 2.7;
  const altitude = 12.41 + (1 - arrival) * 8 + 0.074 * Math.cos(t * 1.4) - bank * 0.35 + launch * 81;
  const sill = altitude - 1.05;
  // During boarding the animal follows the moving sill. Its hooves clear
  // the sliding leaves before they close. Cull only behind the sealed hatch.
  const feet = 11.1 * lift + dock * (sill + 0.26 - 11.1);
  const aboard = dock === 1 && open === 0;
  return { aboard, open, lift, dock, power, arrival, bank, thrust, launch, altitude, sill, feet };
}

export type Flight = ReturnType<typeof flight>;
