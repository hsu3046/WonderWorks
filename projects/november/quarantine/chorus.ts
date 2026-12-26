// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Who groans, and when. A groan tells the player where somebody is, so the nearest speak most often.

/** Seconds of one groan, and before the same person groans again. */
const BREATH = 3.5,
  REST = 7;
/** Beyond this many metres nobody is heard. */
const EARSHOT = 26;

export interface Voiced {
  id: number;
  /** Metres from the player. */
  away: number;
}

/** Call it once a frame with everybody who stands. It returns the one who starts to groan now, if anybody does. */
export function chorus(random: () => number = Math.random) {
  const spoke = new Map<number, number>();
  let clock = 0,
    next = 1.5;
  return (seconds: number, crowd: Iterable<Voiced>): number | undefined => {
    clock += seconds;
    if (clock < next) return;
    let chosen: number | undefined,
      least = Infinity,
      near = Infinity;
    for (const { id, away } of crowd) {
      if (away > EARSHOT || clock - (spoke.get(id) ?? -Infinity) < REST) continue;
      near = Math.min(near, away);
      const turn = away * (0.4 + random());
      if (turn < least) [chosen, least] = [id, turn];
    }
    if (chosen === undefined) {
      next = clock + 0.5;
      return;
    }
    for (const [id, at] of spoke) if (clock - at > REST) spoke.delete(id);
    spoke.set(chosen, clock);
    // Two voices may overlap for a moment, but a third would be a choir.
    next = clock + BREATH * (0.65 + 0.03 * Math.min(near, 20) + 0.5 * random());
    return chosen;
  };
}
