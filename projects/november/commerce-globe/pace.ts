// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
const stretch = 90, // frames
  slow = 1 / 45; // seconds each

/**
 * Gives up one luxury at a time while the device cannot keep up, and never takes one back,
 * so the picture does not switch to and fro.
 */
export function keepPace(luxuries: readonly (() => void)[]) {
  let dropped = 0,
    frames = 0,
    total = 0;
  return (seconds: number) => {
    if (dropped === luxuries.length) return;
    // A long gap is a hidden tab or a pause. It says nothing about the drawing.
    if (seconds <= 0 || seconds > 0.25) {
      frames = total = 0;
      return;
    }
    total += seconds;
    if (++frames < stretch) return;
    if (total / frames > slow) luxuries[dropped++]!();
    frames = total = 0;
  };
}
