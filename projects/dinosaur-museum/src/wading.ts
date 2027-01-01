// SPDX-License-Identifier: GPL-3.0-only

// Offsets and lengths (seconds) in the single water effects buffer.
const entries = [
  [0, 1.27],
  [2.4, 0.52],
  [3.1, 1.43],
  [5.4, 1.11],
] as const;
const lifts = [
  [1.4, 0.83],
  [4.7, 0.52],
  [6.7, 0.64],
] as const;
export type WaterCue = 'splash' | 'drip';

// Choose among audible contacts only. A second foot hitting almost
// simultaneously should blend into the first splash rather than double it.
export function waterSounds(random = Math.random) {
  let lastEntry = -1,
    lastLift = -1,
    lastImpact = -Infinity;
  return (name: WaterCue, now: number, gain: number, speed: number) => {
    const entering = name === 'splash';
    const gap = now - lastImpact;
    // Often the small exit is lost in the wash from the previous impact.
    if (!entering && (gap < 0.09 || random() < 0.39)) return;
    const pool = entering ? entries : lifts;
    const previous = entering ? lastEntry : lastLift;
    let index = Math.floor(random() * (pool.length - Number(previous >= 0)));
    if (previous >= 0 && index >= previous) index++;
    if (entering) {
      lastEntry = index;
      lastImpact = now;
    } else lastLift = index;
    const [offset, duration] = pool[index];
    const level = gap < 0.08 ? 0.34 : gap < 0.17 ? 0.66 : 1;
    const accent = 0.54 + 0.54 * random();
    return {
      offset,
      duration,
      gain: gain * accent * level,
      speed: speed * (0.88 + 0.25 * random()),
      // Keep the initial impact on contact. Only loose drops trail behind.
      delay: entering ? 0 : random() * 0.078,
    };
  };
}
