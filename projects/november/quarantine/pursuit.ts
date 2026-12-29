// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export interface Bearing {
  away: number;
  side: number;
  back: number;
}

/** Positive Z is behind the player at zero yaw. */
export function locate(x: number, z: number, yaw: number): Bearing {
  const away = Math.hypot(x, z), scale = 1 / Math.max(away, 0.5);
  return {
    away,
    side: (x * Math.cos(yaw) - z * Math.sin(yaw)) * scale,
    back: (x * Math.sin(yaw) + z * Math.cos(yaw)) * scale,
  };
}

export function perspective({ away, side, back }: Bearing, step = false) {
  const rear = Math.max(0, back),
    near = 1 / (1 + (away / (step ? 4 : 6)) ** 1.6),
    fade = Math.min(1, Math.max(0, ((step ? 15 : 29) - away) / 4));
  // Soften the treble behind the head. Preserve the transient even on mono speakers.
  return {
    level: near * fade * (1 + 0.55 * rear),
    dull: (850 + 11600 * near ** 1.5) * (1 - 0.36 * rear),
    pan: 0.92 * side,
    wet: 0.07 + 0.36 * (1 - near),
  };
}

/** A sprint can close over ten metres in a second. Let the nails cut through the room tone. */
export function houndMix({ away, side, back }: Bearing, claws = false) {
  const rear = Math.max(0, back),
    near = 1 / (1 + (away / (claws ? 9 : 8)) ** 1.45),
    fade = Math.min(1, Math.max(0, ((claws ? 28 : 32) - away) / 5));
  return {
    level: near * fade * (1 + 0.36 * rear),
    dull: ((claws ? 3600 : 1200) + 9400 * near) * (1 - 0.24 * rear),
    pan: 0.92 * side,
    wet: 0.075 + 0.31 * (1 - near),
  };
}

export interface Walker extends Bearing {
  id: number;
  landed: boolean;
}

/** One rear warning independent of the regular chorus. Reserve a footfall lane for it. */
export function listeners(crowd: Walker[]) {
  let rear: Walker | undefined;
  const near = crowd.filter((p) => p.away < 15).sort((a, b) => a.away - b.away);
  for (const p of near) {
    if (p.back > 0.3) {
      rear = p;
      break;
    }
  }
  const steps = near.slice(0, 3);
  if (rear && !steps.includes(rear)) steps[2] = rear;
  return { steps: steps.filter((p) => p.landed), warning: rear && rear.away <= 6.5 ? rear : undefined };
}
