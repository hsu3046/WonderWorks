// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Urethane wheels on concrete, trucks on a rail and the sea around the deck.
import { drop, gusts } from '../../shared/runtime/nature.ts';
import { chance, createSound, near, type Mixer, type Score } from '../../shared/runtime/sound.ts';
import { studyHidden } from '../shared/reference.ts';
import { halfDepth, halfWidth, parkHeight, type Inputs, type Rider } from './physics.ts';
import { cadence, kicks } from './stance.ts';

const wheelRadius = 0.087,
  wheelbase = 0.52,
  slab = 2.4;

export function hear(rider: Rider, input: Inputs, time: number) {
  return {
    time,
    pace: Math.hypot(rider.vx, rider.vz),
    turn: rider.turn,
    impact: rider.impact,
    grounded: rider.grounded,
    grinding: rider.grinding,
    jumped: rider.jumped,
    swimming: rider.splash > 0,
    brake: input.brake,
    /** Metres rolled since the skater set off. */
    rolled: rider.roll * wheelRadius,
    flat: parkHeight(rider.x, rider.z) < 0.02,
    /** Strokes a second, or 0 when the foot is on the deck. */
    push: kicks(rider, input) ? cadence(rider.speed) : 0,
    shore: Math.max(0, Math.min(halfWidth - Math.abs(rider.x), halfDepth - Math.abs(rider.z))),
  };
}
export type Moment = ReturnType<typeof hear>;

export function compose(mixer: Mixer): Score<Moment> {
  const sea = mixer.noise({ hz: 430 }),
    wash = mixer.noise({ filter: 'bandpass', hz: 950, q: 0.5 }),
    wind = mixer.noise({ filter: 'bandpass', hz: 700, q: 0.5 });
  const wheels = mixer.noise({ filter: 'bandpass', hz: 620, q: 0.6 }),
    hum = mixer.drone({ wave: 'sawtooth', hz: 60, cutoff: 380 }),
    scrub = mixer.noise({ filter: 'bandpass', hz: 1900, q: 1.3 });
  const steel = mixer.noise({ filter: 'bandpass', hz: 3100, q: 2.2 }),
    ring = mixer.drone({ wave: 'triangle', hz: 620, cutoff: 2600 });
  let stroke = 0;
  const clack = (level: number, delay = 0) =>
    mixer.burst({ filter: 'lowpass', hz: 1500, to: 320, length: 0.055, level, delay });

  return (now, before, seconds) => {
    // Waves draw back before they break, so the wash follows the swell.
    const swell = gusts(now.time * 0.9),
      breaking = gusts(now.time * 0.9 - 1.1) ** 2,
      close = 0.45 + near(now.shore, 7) * 0.55;
    sea.level((0.1 + swell * 0.16) * close, 0.4);
    wash.level(breaking * 0.2 * close, 0.4);
    if (chance(0.07, seconds)) {
      const pan = Math.random() * 1.6 - 0.8,
        hz = 1350 + Math.random() * 350,
        cries = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < cries; i++)
        mixer.strike({ wave: 'triangle', hz, to: hz * 0.68, length: 0.3, attack: 0.05, level: 0.045, pan, delay: i * 0.36, echo: 0.5 });
    }

    const rolling = now.grounded && !now.grinding && !now.swimming,
      fast = Math.min(1, now.pace / 12);
    wheels.level(rolling ? fast ** 0.8 * 0.42 : 0, 0.05);
    wheels.tone(360 + now.pace * 62, 0.1);
    hum.level(rolling ? fast * 0.09 : 0, 0.05);
    hum.tone(54 + now.pace * 9, 0.1);
    wind.level(now.swimming ? 0 : Math.max(0, fast - 0.3) * (now.grounded ? 0.16 : 0.26), 0.2);
    const sliding = rolling ? Math.abs(now.turn) * fast * 0.14 + (now.brake ? Math.min(1, now.pace / 7) * 0.4 : 0) : 0;
    scrub.level(sliding, 0.06);
    scrub.tone(1300 + now.pace * 110, 0.1);
    steel.level(now.grinding ? 0.16 + fast * 0.2 : 0, 0.03);
    ring.level(now.grinding ? 0.05 : 0, 0.05);
    ring.tone(560 + now.pace * 14, 0.1);

    // Front wheels, then rear, over every joint between the slabs.
    const joints = Math.floor(now.rolled / slab) - Math.floor(before.rolled / slab);
    if (rolling && now.flat && joints === 1) {
      const level = 0.05 + fast * 0.16;
      clack(level);
      clack(level * 0.8, wheelbase / Math.max(2, now.pace));
    }
    const last = stroke;
    stroke = now.push ? (stroke + seconds * now.push) % 1 : 0;
    if (last < 0.27 && stroke >= 0.27)
      mixer.burst({ filter: 'bandpass', hz: 900, to: 1700, q: 0.7, length: 0.26, attack: 0.03, level: 0.3 });

    if (now.swimming) {
      if (before.swimming) return;
      mixer.burst({ filter: 'lowpass', hz: 2800, to: 260, length: 1, attack: 0.015, level: 0.85 });
      mixer.strike({ hz: 170, to: 58, length: 0.3, level: 0.3 });
      for (let i = 0; i < 7; i++) drop(mixer, 0.05, Math.random() - 0.5, 0.25 + Math.random() * 0.8);
      return;
    }
    // The skater starts again on the ramp. That is not a landing.
    if (before.swimming) return;
    if (now.grinding && !before.grinding)
      for (const [i, hz] of [1180, 1870, 2730].entries())
        mixer.strike({ hz, length: 0.5 - i * 0.12, level: 0.1 - i * 0.02 });
    else if (now.grounded && !before.grounded) {
      const level = 0.2 + now.impact * 0.5;
      mixer.burst({ filter: 'lowpass', hz: 1300, to: 130, length: 0.17, level });
      mixer.strike({ hz: 150, to: 62, length: 0.14, level: level * 0.6 });
      clack(level * 0.5, 0.05);
    } else if (now.impact > before.impact + 0.05) {
      // Wood against a trunk or a post.
      mixer.strike({ wave: 'triangle', hz: 210, to: 88, length: 0.16, level: 0.14 + now.impact * 0.4 });
      mixer.burst({ hz: 760, to: 260, length: 0.11, level: 0.2 + now.impact * 0.4 });
    }
    if (now.jumped && !before.jumped) {
      mixer.burst({ hz: 1900, to: 620, q: 0.9, length: 0.07, level: 0.6 });
      mixer.strike({ wave: 'triangle', hz: 430, to: 190, length: 0.08, level: 0.24 });
    }
  };
}

export const createSkateSound = (button: HTMLButtonElement) =>
  createSound(button, compose, { room: 0.9, quiet: studyHidden });
