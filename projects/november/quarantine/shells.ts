// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The pump-action shotgun: what is in its tube and in the pocket, how the shells get there one by
// one, how the shot spreads and what it does to a body at which distance.

/** What the tube holds. */
export const TUBE = 6,
  /** What lies in one box. */
  BOX = 4,
  /** Nobody carries more than this besides. */
  POCKET = 12;
/** The wave that brings the shotgun. */
export const ARMS = 3;
/** How likely somebody who falls leaves a box behind, for so many shells in the tube, the pocket and on the floor. */
export const spill = (left: number) => Math.min(0.17, Math.max(0.04, 0.19 - left / 90));
/** Seconds after a shot: the fore-end comes back, the empty case flies, a fresh shell goes in, and it is ready. */
export const BACK = 0.14,
  FORTH = 0.26,
  READY = 0.40;
/** Seconds until the hand is at the loading port, and for each shell from then on. */
export const REACH = 0.15,
  EACH = 0.25,
  /** When a shell clicks in. */
  CLICK = 0.17,
  /** The hand goes back to the fore-end after the last one. */
  BACKHAND = 0.08;

export type Action = 'back' | 'forth' | 'insert';

export type Shells = ReturnType<typeof shells>;
export function shells() {
  let owned = false,
    loaded = 0,
    spare = 0,
    /** Seconds since the last shot. */
    age = 9,
    /** Seconds since the hand went for the first shell, or -1. */
    filling = -1,
    /** When the next shell clicks in and, once that is known, when the hand is back. Both count like `filling`. */
    next = 0,
    ends = 0,
    last = false,
    reloadAfterPump = false,
    /** It hangs on the shoulder. A pump that was cut short goes on when it is back in the hands. */
    away = false;
  return {
    /** The player has found it. */
    get owned() {
      return owned;
    },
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
      return filling >= 0;
    },
    get age() {
      return age;
    },
    get filling() {
      return filling;
    },
    get ready() {
      return age >= READY;
    },
    /** Seconds until it can fire. */
    get wait() {
      return Math.max(0, READY - age);
    },
    reset() {
      owned = false;
      loaded = spare = 0;
      age = 9;
      filling = -1;
      away = reloadAfterPump = false;
    },
    /** Pick it up from the floor, full. */
    find() {
      if (owned) return false;
      owned = true;
      loaded = TUBE;
      return true;
    },
    /** One shell leaves the barrel. That also ends the filling of the tube after the shell in the hand. */
    fire(): boolean {
      if (!loaded || age < READY) return false;
      if (filling >= 0) {
        last = true;
        // The hand has only just let go of a shell and has not reached for the next one.
        if (!ends && next > REACH + CLICK && filling < next - EACH + BACKHAND) ends = next - EACH + BACKHAND;
        return false;
      }
      loaded--;
      age = 0;
      return true;
    },
    /** Begin to fill the tube, if that brings anything. */
    change(): boolean {
      if (filling >= 0 || reloadAfterPump || !spare || loaded === TUBE) return false;
      // Accept R immediately after firing. The hand still completes the pump first.
      reloadAfterPump = age < READY;
      if (!reloadAfterPump) filling = 0;
      ends = 0;
      next = REACH + CLICK;
      last = false;
      return true;
    },
    /** Put it away in the middle of something. */
    stop() {
      filling = -1;
      reloadAfterPump = false;
      away = true;
    },
    /** Take it in the hands again. */
    draw() {
      away = false;
    },
    /** What happens to it in the next `seconds`. */
    step(seconds: number): Action[] {
      const moments: Action[] = [],
        before = age;
      if (away) return moments;
      age += seconds;
      if (before < BACK && age >= BACK) moments.push('back');
      if (before < FORTH && age >= FORTH) moments.push('forth');
      if (reloadAfterPump && age >= READY) {
        reloadAfterPump = false;
        filling = age - READY;
      } else if (filling >= 0) filling += seconds;
      else return moments;
      // However long the picture takes, every shell counts once and the end is never missed.
      while (!ends && filling >= next) {
        loaded++;
        spare--;
        moments.push('insert');
        if (last || !spare || loaded === TUBE) ends = next + BACKHAND;
        next += EACH;
      }
      if (ends && filling >= ends) filling = -1;
      return moments;
    },
    /** Put a box from the floor into the pocket, if there is room for it. */
    take(): boolean {
      if (spare >= POCKET) return false;
      spare = Math.min(POCKET, spare + BOX);
      return true;
    },
  };
}

const DEGREE = Math.PI / 180;
/** One shell can hit several targets side by side. */
export const PELLETS = 18;
/**
 * Half the width and half the height of the shot, in radians. From the hip it takes in the two or three
 * who walk next to each other. Along the sights it stays together for a single one farther off.
 */
export const cone = (sights: number): [wide: number, high: number] => [(13 - 9 * sights) * DEGREE, (3.4 - 0.8 * sights) * DEGREE];
/** Where they go, in radians to the left and up. */
export function pattern(rng: () => number, sights: number): [left: number, up: number][] {
  const [wide, high] = cone(sights),
    turn = rng() * 6.283;
  return Array.from({ length: PELLETS }, (_, i) => {
    // One pellet goes exactly through the reticle. The others spiral out.
    if (i === 0) return [0, 0];
    const far = Math.sqrt((i + 0.35 + 0.4 * rng()) / PELLETS),
      round = turn + i * 2.39996;
    return [wide * far * Math.cos(round), high * far * Math.sin(round)];
  });
}
/** Pellet impact controls knockback independently of damage. */
export function impulse(away: number, head: boolean): number {
  const near = away < 6 ? 1 : Math.max(0.25, 1 - (away - 6) * 0.09);
  return (head ? 1.4 : 0.85) * near;
}
/** How far it throws back somebody who is still standing, in metres. */
export const shove = (worth: number) => Math.min(1.15, 0.3 * worth);
