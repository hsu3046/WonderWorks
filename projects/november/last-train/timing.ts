// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';

export const duration = 53.5;
export const loopOverlap = 2.6;
export const fadeStart = duration - loopOverlap;
export const fadeEnd = duration - 0.4;

// Keep the first three impacts on the crash zoom, then let tracking drift and
// briefly catch again. The last 0.4 seconds settle into the clean opening shot.
export function tapeBurst(elapsed: number) {
  const hit = (at: number, width = 0.083) =>
    1 - T.MathUtils.smoothstep(Math.abs(elapsed - at), 0.018, elapsed < at ? 0.044 : width);
  const drift = T.MathUtils.smoothstep(elapsed, 0.53, 0.75) * (1 - T.MathUtils.smoothstep(elapsed, 1.91, 2.18));
  return Math.max(
    0.75 * hit(0.15), hit(0.4), 0.86 * hit(0.6),
    drift * (0.4 + 0.1 * Math.sin(17 * elapsed)),
    0.82 * hit(1.04, 0.23), hit(1.62, 0.16), 0.86 * hit(2.1),
  );
}
