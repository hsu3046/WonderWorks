// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A drum skin full of water: it tightens as it is pulled, rings when it is let go and spills.
import { drop, gusts } from '../../shared/runtime/nature.ts';
import { chance, createSound, type Mixer, type Score } from '../../shared/runtime/sound.ts';
import { studyHidden } from '../shared/reference.ts';

export interface Moment {
  time: number;
  /** How far the edge is pulled, from 0 to the point where it splits. 0 when nothing holds it. */
  pull: number;
  torn: boolean;
  /** Seconds since it split. */
  spilled: number;
  pan: number;
  /** Changes with every new cell. */
  cell: number;
}

export function compose(mixer: Mixer): Score<Moment> {
  const fluid = mixer.noise({ filter: 'bandpass', hz: 260, q: 0.5 }),
    spill = mixer.noise({ filter: 'bandpass', hz: 900, q: 0.6 });
  const skin = mixer.drone({ wave: 'triangle', hz: 150, cutoff: 900 }),
    squeak = mixer.noise({ filter: 'bandpass', hz: 900, q: 7 });
  const bubble = (level: number, pan = Math.random() * 1.2 - 0.6, delay = 0) =>
    drop(mixer, level, pan, delay, 0.35 + Math.random() * 0.65);

  return (now, before, seconds) => {
    fluid.level(0.2 + gusts(now.time * 0.8) * 0.14, 0.5);
    if (chance(0.55, seconds)) bubble(0.05);

    const speed = seconds > 0 ? Math.abs(now.pull - before.pull) / seconds : 0;
    skin.level(now.torn ? 0 : now.pull * 0.2, 0.05);
    skin.tone(130 + now.pull ** 1.5 * 260, 0.05);
    skin.pan(now.pan, 0.1);
    squeak.level(now.pull ? Math.min(1, speed) * (0.2 + now.pull) * 0.7 : 0, 0.06);
    squeak.tone(650 + now.pull * 1500, 0.06);
    squeak.pan(now.pan, 0.1);
    spill.level(now.torn ? Math.exp(-now.spilled * 0.9) * 0.4 : 0, 0.08);
    spill.tone(420 + 900 * Math.exp(-now.spilled * 0.8), 0.2);

    if (now.cell !== before.cell) {
      for (let i = 0; i < 6; i++) drop(mixer, 0.07, 0, i * 0.07, 1 - i * 0.16);
      return;
    }
    if (now.torn) {
      if (!before.torn) {
        mixer.burst({ filter: 'lowpass', hz: 3200, to: 190, length: 0.6, attack: 0.002, level: 0.8, pan: now.pan });
        mixer.strike({ hz: 460, to: 62, length: 0.4, level: 0.4, pan: now.pan });
      }
      if (chance(18 * Math.exp(-now.spilled * 1.1), seconds)) bubble(0.09);
      return;
    }
    // Let go: it overshoots and comes back a few times, a little lower on each pass.
    if (before.pull > 0.08 && !now.pull) {
      const hz = 150 + before.pull * 170;
      for (let i = 0; i < 4; i++)
        mixer.strike({ hz: hz * (1.5 - i * 0.12), to: hz * (0.8 - i * 0.06), length: 0.2, attack: 0.012, level: before.pull * 0.42 * 0.55 ** i, delay: i * 0.15, pan: before.pan * (i % 2 ? -0.5 : 1) });
    }
  };
}

// The cell still moves on when it is reset behind the open guide, so keep what was last seen.
export const createCellSound = (button: HTMLButtonElement) =>
  createSound(button, compose, { room: 1.2, onDemand: true, quiet: studyHidden });
