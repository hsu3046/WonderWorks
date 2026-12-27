// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Six distinct 128 m stretches form a continuous, periodic shoreline.
export function beachAt(s: number) {
  const a = s * Math.PI / 384
  return 38 + 11.47*Math.cos(a*4+.33) + 3.18*Math.cos(a*11+2.4) + .359*Math.sin(31*a)
}
export const setback = [9.5,15,0,5] as const
