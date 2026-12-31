// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
/** Every blow costs one segment. All attackers share the time it takes to recover. */
export const SEGMENTS = 5,
  /** What a first-aid kit gives back. */
  KIT = 2,
  /** How likely a wave brings one, if none is waiting in a room. */
  AID = 0.4;

/** Seconds after the last blow. The floor impact is shared with the sound mix. */
export const LANDING = 0.54, GAME_OVER = 2;

const recovery = (attackers: number) => attackers > 1 ? 1 : 1.7;
const contactTime = 0.2;

function ease(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}

/** The head accelerates down, rolls onto one cheek, and settles after one small bounce. */
function collapse(age: number, side: number, back: number, calm: boolean) {
  const t = calm ? 0 : Math.min(1, age / LANDING),
    turn = side > 0.15 ? 1 : -1,
    lean = ease(t * t),
    sinceLanding = age - LANDING,
    rebound = !calm && sinceLanding > 0 && sinceLanding < 0.17 ? Math.sin(Math.PI * sinceLanding / 0.17) : 0,
    settle = ease((t - 0.12) / 0.88);
  return {
    drop: t * t,
    bounce: 0.045 * rebound,
    tilt: turn * (1.22 * lean - 0.055 * rebound),
    yaw: turn * 0.14 * settle,
    settle,
    nod: 0.26 * Math.sin(Math.PI * settle) + 0.045 * rebound,
    slide: -turn * 0.21 * settle,
    retreat: -0.16 * back * settle,
    lower: ease((t - 0.06) / 0.73),
    fade: ease((age - 0.09) / 1.77),
    over: age + 1e-9 >= GAME_OVER,
  };
}

export function vitals() {
  let left = SEGMENTS,
    kits = 0,
    contact = 0,
    age = Infinity,
    side = 0,
    back = 0;

  function heal() {
    if (!left || left === SEGMENTS) return false;
    left = Math.min(SEGMENTS, left + KIT);
    return true;
  }

  return {
    get left() {
      return left;
    },
    get percent() {
      return (100 * left) / SEGMENTS;
    },
    /** Begin the bite early enough that the jaws close when damage is dealt. */
    canWindUp(attackers: number) {
      return left > 0 && age + contactTime >= recovery(attackers);
    },
    /** A brush while slipping past a doorway doesn't count. Only the front row can land a blow. */
    step(seconds: number, attackers: number, right = 0, behind = 0) {
      if (seconds <= 0) return false;
      age += seconds;
      contact = attackers ? contact + seconds : 0;
      if (!left || contact + 1e-9 < contactTime || age + 1e-9 < recovery(attackers)) return false;
      left--;
      side = right;
      back = behind;
      age = 0;
      return true;
    },
    heal,
    get kits() {
      return kits;
    },
    /** An injured player uses a new kit immediately and keeps any previous reserve. */
    takeKit() {
      if (!left) return false;
      if (!heal()) kits++;
      return true;
    },
    useKit() {
      if (!kits || !heal()) return false;
      kits--;
      return true;
    },
    /** Recoil away from the attacker, a shorter rebound, then settle exactly at the player's aim. */
    effect(calm: boolean) {
      const t = calm || age >= 0.48 ? 0 : age,
        decay = (1 - t / 0.48) ** 2,
        kick = Math.sin(31 * t) * decay,
        tilt = Math.sin(24 * t) * decay,
        rebound = Math.sin(63 * t) * decay,
        turn = Math.abs(side) > 0.15 ? Math.sign(side) : left % 2 ? 1 : -1;
      return {
        pitch: 0.115 * kick + 0.021 * rebound,
        yaw: turn * (0.052 + 0.045 * Math.abs(side)) * kick,
        roll: turn * (0.148 * tilt - 0.019 * rebound),
        drop: 0.065 * tilt,
        pulse: calm ? 0 : Math.max(0, 1 - age / 0.6) ** 2,
        critical: left === 1 ? 1 : 0,
        fall: left ? null : collapse(age, side, back, calm),
        side,
        back,
      };
    },
  };
}
