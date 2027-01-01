// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Measurements of the shoe, in metres. The solver and the visible mesh both read them,
// so the sole that is planted is the sole that is drawn.
// Origin: the floor under the ankle joint while the whole sole is down. +z is the toe.
/** The shoe as it was drawn. */
export const last = {
  /** Height of the ankle joint while the sole is down. */
  ankle: .155,
  /** Back and front edge of the heel tip. */
  heelBack: -.056, heelFront: -.046,
  /** The line under the ball of the foot, where the front of the shoe bends. */
  ball: .086,
  toe: .156,
  /** The toe tip stays this far off the floor. */
  spring: .005,
} as const;
/** How much larger than drawn this body wears it. */
export const SIZE = 1.08;
export const shoe = Object.fromEntries(Object.entries(last).map(([k, v]) => [k, v * SIZE])) as unknown as Record<keyof typeof last, number>;
