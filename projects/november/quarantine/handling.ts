// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The pistol in the hands of somebody who moves: how far a shot throws it up, how wide the shots
// scatter and how the steps carry the eye. The view, the reticle and the bullets all use it.
const DEGREE = Math.PI / 180;

export interface Stance {
  /** 0 standing, 1 at the usual pace. */
  walking: number;
  /** 0 at the usual pace, 1 at the fast one. */
  running: number;
  /** 0 from the hip, 1 with the sights at the eye. */
  sights: number;
}

/** How fast the hand takes a kick back. It is highest after 1 / RETURN seconds. */
const RETURN = 16,
  /** The highest point of one kick in degrees, from the hip and along the sights. */
  RISE = [2.1, 1.25],
  /** What a quick series leaves for the player to pull down again, in degrees a shot. */
  STAY = [0.65, 0.32],
  /** Half the angle of the cone that holds every shot, in degrees. */
  CONE = { still: 0.8, walking: 1.4, running: 1.1, hot: 1.8 },
  /** The part of it that is left along the sights. */
  STEADY = 0.15;

const between = ([hip, eye]: number[], sights: number) => hip! + (eye! - hip!) * sights;

export function handling() {
  // Up and to the side: where the kick has thrown the aim, and how fast it still moves.
  const at = [0, 0],
    speed = [0, 0];
  let heat = 0;
  return {
    /** Radians that the kick adds to the view and to every shot. */
    get up() {
      return at[0]!;
    },
    get side() {
      return at[1]!;
    },
    /** 0 after a rest and close to 1 in a quick series. */
    get heat() {
      return heat;
    },
    reset() {
      at.fill(0);
      speed.fill(0);
      heat = 0;
    },
    /** One shot, `power` times as strong as that of the pistol. `chance` is from 0 to 1. Returns the radians that the aim does not come back by itself. */
    shoot(sights: number, chance: number, calm = false, power = 1): number {
      const part = (calm ? 0.35 : 1) * power,
        push = between(RISE, sights) * DEGREE * RETURN * Math.E * part;
      speed[0]! += push;
      speed[1]! += push * (chance - 0.5) * 0.5;
      const stay = between(STAY, sights) * DEGREE * heat * part;
      heat = Math.min(1, heat + 0.34);
      return stay;
    },
    step(seconds: number) {
      // A damped spring, solved for the whole step, so that any frame rate gives the same kick.
      const left = Math.exp(-RETURN * seconds);
      for (const i of [0, 1]) {
        const drive = speed[i]! + RETURN * at[i]!;
        at[i] = (at[i]! + drive * seconds) * left;
        speed[i] = (speed[i]! - RETURN * drive * seconds) * left;
      }
      heat *= Math.exp(-3.2 * seconds);
    },
    /** Half the angle in radians of the cone that holds the next shot. */
    spread({ walking, running, sights }: Stance): number {
      const wide = CONE.still + CONE.walking * walking + CONE.running * running + CONE.hot * heat;
      return wide * DEGREE * (1 + (STEADY - 1) * sights);
    },
  };
}

/** Somewhere in the cone, more often near its middle: radians to the left and up. */
export function scatter(spread: number, far: number, round: number): [left: number, up: number] {
  return [spread * far * Math.cos(round * 2 * Math.PI), spread * far * Math.sin(round * 2 * Math.PI)];
}

export interface Step extends Omit<Stance, 'sights'> {
  /** Only the frame that plants a foot: left, neither, right. */
  landed: -1 | 0 | 1;
  /** From −1 over the left foot to 1 over the right one. */
  swing: number;
  /** 0 when a foot lands and 1 in the middle of the leap. */
  lift: number;
}
/** The rhythm of the steps at a speed in metres a second. Faster means longer steps, not only quicker ones. */
export function gait(usual: number, fast: number) {
  let phase = 0;
  const now: Step = { swing: 0, lift: 0, walking: 0, running: 0, landed: 0 };
  return (seconds: number, speed: number): Readonly<Step> => {
    const settle = 1 - Math.exp(-seconds * 9),
      previous = Math.floor(phase / Math.PI);
    now.walking += (Math.min(1, speed / usual) - now.walking) * settle;
    now.running += (Math.min(1, Math.max(0, (speed - usual) / (fast - usual))) - now.running) * settle;
    if (now.walking < 0.004) now.walking = phase = 0;
    // From 2.5 steps a second to 3.2.
    else phase += Math.PI * (2.5 + 0.7 * now.running) * (0.4 + 0.6 * now.walking) * seconds;
    const planted = Math.floor(phase / Math.PI);
    now.landed = planted > previous && speed > 0.15 ? (planted % 2 ? -1 : 1) : 0;
    now.swing = Math.sin(phase);
    // The foot lands hard and the body leaves the floor softly.
    now.lift = Math.abs(now.swing) ** 1.3;
    return now;
  };
}
