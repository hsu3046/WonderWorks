// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The rounds in the pistol and on the belt, and how a fresh magazine gets into it.

/** What a full-size service pistol in 9 mm holds. */
export const MAGAZINE = 17,
  /** Three magazines in all, one of them in the pistol. */
  START = 2 * MAGAZINE,
  /** Nobody carries more than this besides. */
  MOST = 5 * MAGAZINE;
/**
 * Seconds after the start of a change: the old magazine leaves, the new one is in, and on a pistol
 * that was shot empty the other hand takes hold of the open slide and lets it spring shut.
 */
export const OUT = 0.22,
  CLATTER = OUT + 0.43,
  IN = 0.92,
  PULL = 1.27,
  SLIDE = 1.4;
/** When the pistol can fire again. */
export const ready = (open: boolean) => (open ? 1.75 : 1.25);

export type Moment = 'out' | 'clatter' | 'in' | 'pull' | 'slide';

export type Rounds = ReturnType<typeof rounds>;
export function rounds() {
  let loaded = MAGAZINE,
    spare = START,
    /** Seconds since the change of the magazine began, or -1. */
    age = -1,
    open = false,
    /** This change began with an empty pistol. */
    empty = false;
  return {
    get loaded() {
      return loaded;
    },
    get spare() {
      return spare;
    },
    get left() {
      return loaded + spare;
    },
    get changing() {
      return age >= 0;
    },
    get age() {
      return age;
    },
    /** The age at which this change is over. */
    get ends() {
      return ready(empty);
    },
    /** The slide stays back after the last round. */
    get open() {
      return open;
    },
    reset() {
      loaded = MAGAZINE;
      spare = START;
      age = -1;
      open = false;
    },
    /** One round leaves the barrel, if there is one and nobody is changing the magazine. */
    fire(): boolean {
      if (age >= 0 || !loaded) return false;
      open = --loaded === 0;
      return true;
    },
    /** Begin to change the magazine, if that brings anything. */
    change(): boolean {
      if (age >= 0 || !spare || loaded === MAGAZINE) return false;
      age = 0;
      empty = open;
      return true;
    },
    /** Put it away in the middle of a change. What is not in it yet stays on the belt. */
    stop() {
      if (age >= IN) open = false;
      age = -1;
    },
    /** What happens to the pistol in the next `seconds`. */
    step(seconds: number): Moment[] {
      if (age < 0) return [];
      const from = age,
        passed = (at: number) => from < at && age >= at,
        moments: Moment[] = [];
      age += seconds;
      if (passed(OUT)) moments.push('out');
      if (passed(CLATTER)) moments.push('clatter');
      if (passed(IN)) {
        const more = Math.min(MAGAZINE - loaded, spare);
        loaded += more;
        spare -= more;
        moments.push('in');
      }
      if (empty && passed(PULL)) moments.push('pull');
      if (empty && passed(SLIDE)) {
        open = false;
        moments.push('slide');
      }
      if (age >= ready(empty)) age = -1;
      return moments;
    },
    /** Put a magazine from the floor on the belt, if there is room for it. */
    take(): boolean {
      if (spare >= MOST) return false;
      spare = Math.min(MOST, spare + MAGAZINE);
      return true;
    },
  };
}

/**
 * How likely somebody who falls leaves a magazine behind, for so many rounds in the pocket and on
 * the floor. Whoever misses a lot finds more, but nobody can count on it: a player who shoots well
 * lives on about two magazines. With no round left anywhere, the game itself lays one by a door.
 */
export const luck = (left: number) => Math.min(0.45, Math.max(0.04, 0.5 - left / 100));
