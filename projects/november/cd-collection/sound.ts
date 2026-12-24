// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Polystyrene cases: their edges as they pass, the slide off the shelf and the hinge.
import { createSound, type Mixer, type Score } from '../../shared/runtime/sound.ts';
import { studyHidden } from '../shared/reference.ts';

export interface Moment {
  /** The case in front, counted along the shelf. */
  place: number;
  selected: number | null;
  open: boolean;
  layout: number;
}

export function compose(mixer: Mixer): Score<Moment> {
  // No two cases are quite alike, and neither are two taps on the same one.
  const tap = (level: number, delay = 0, pan = 0) => {
    const hz = 1750 * (0.88 + Math.random() * 0.24);
    mixer.burst({ hz: hz * 1.7, q: 1.6, length: 0.024, attack: 0.001, level: level * 1.5, delay, pan });
    mixer.strike({ wave: 'triangle', hz, to: hz * 0.8, length: 0.04, attack: 0.001, level: level * 0.4, delay, pan });
  };
  const thud = (level: number, delay = 0) => {
    mixer.burst({ filter: 'lowpass', hz: 1500, to: 300, length: 0.07, attack: 0.001, level, delay });
    mixer.strike({ hz: 310, to: 170, length: 0.07, level: level * 0.4, delay });
  };
  return (now, before) => {
    if (now.selected !== before.selected) {
      const away = now.selected === null;
      // The case leaves or returns with a slide, and its neighbours close up.
      mixer.burst({ hz: away ? 2300 : 1100, to: away ? 1000 : 2700, q: 0.8, length: 0.26, attack: 0.05, level: 0.34 });
      if (away) thud(0.34, 0.24);
      else tap(0.2, 0.2);
      return;
    }
    if (now.open !== before.open) {
      if (now.open) {
        // Two catches let go one after the other. The lid then comes to rest.
        tap(0.34);
        tap(0.26, 0.045);
        mixer.burst({ hz: 1300, to: 2100, q: 1.8, length: 0.3, attack: 0.1, level: 0.1, delay: 0.05 });
        thud(0.2, 0.44);
      } else {
        mixer.burst({ hz: 2000, to: 1200, q: 1.8, length: 0.28, attack: 0.08, level: 0.1 });
        thud(0.36, 0.38);
        tap(0.34, 0.4);
      }
    }
    if (now.layout !== before.layout)
      for (let i = 0; i < 9; i++) tap(0.12 + Math.random() * 0.1, i * 0.045 + Math.random() * 0.02, (i - 4) * 0.16);
    const passed = now.place - before.place;
    for (let i = 0; i < Math.min(5, Math.abs(passed)); i++) tap(0.3 - i * 0.03, i * 0.035, Math.sign(passed) * 0.25);
  };
}

export const createShelfSound = (button: HTMLButtonElement) =>
  createSound(button, compose, { volume: 1.25, onDemand: true, quiet: studyHidden });
