// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The light inside the silk hums. Its threads tick under the load, then part one by one.
import { gusts } from '../../shared/runtime/nature.ts';
import { chance, createSound, type Mixer, type Score } from '../../shared/runtime/sound.ts';
import { studyHidden } from '../shared/reference.ts';
import { stressAt } from './suspension.ts';

export interface Husk {
  /** Seconds into its own cycle. */
  age: number;
  heat: number;
  /** When it was last lit by hand. */
  started: number;
  visible: boolean;
  pan: number;
  /** 1 in front of the lens, less for the ones that hang behind. */
  near: number;
  /** Seconds after the strain begins at which each bundle parts. */
  tears: readonly number[];
}
export interface Moment {
  time: number;
  husks: readonly Husk[];
}

/** Whether time ran past this moment. A jump along the timeline does not count. */
export const passed = (before: number, now: number, at: number) =>
  before < at && now >= at && now - before < 0.5;

export function compose(mixer: Mixer): Score<Moment> {
  const air = mixer.noise({ filter: 'bandpass', hz: 300, q: 0.5 });
  const glow = [
    mixer.drone({ wave: 'triangle', hz: 146.8, cutoff: 700 }),
    mixer.drone({ wave: 'sine', hz: 220.6 }),
    mixer.drone({ wave: 'sine', hz: 329.2 }),
  ];
  return (now, before, seconds) => {
    air.level(0.1 + gusts(now.time * 0.6) * 0.1, 0.6);
    let heat = 0,
      weight = 0,
      side = 0;
    for (const husk of now.husks) {
      heat = Math.max(heat, husk.heat);
      weight += husk.heat;
      side += husk.heat * husk.pan;
    }
    for (const [i, voice] of glow.entries()) {
      // The upper voices only join once the light is strong.
      voice.level(Math.max(0, heat - i * 0.25) * (0.1 - i * 0.02) * (0.85 + 0.15 * Math.sin(now.time * (1.9 + i))), 0.25);
      voice.pan(weight > 0.01 ? side / weight : 0, 0.4);
    }
    now.husks.forEach((husk, i) => {
      const last = before.husks[i]!,
        { pan, near } = husk;
      if (husk.started > last.started)
        for (const [j, hz] of [587.3, 880, 1318.5].entries())
          mixer.strike({ hz, length: 1.8 - j * 0.4, attack: 0.02, level: 0.09 - j * 0.022, pan, delay: j * 0.05, echo: 0.6 });
      if (!husk.visible) return;
      const strain = husk.age - stressAt,
        first = Math.min(...husk.tears),
        release = Math.max(...husk.tears);
      // Single fibres give way long before a bundle does.
      const load = Math.max(0, Math.min(1, (strain + 1.6) / (first + 1.6)));
      if (strain < release && load > 0 && chance(load * load * 16, seconds))
        mixer.burst({ filter: 'highpass', hz: 2600 + Math.random() * 2400, length: 0.014, attack: 0.001, level: (0.05 + load * 0.09) * near, pan });
      husk.tears.forEach((at, bundle) => {
        if (!passed(last.age - stressAt, strain, at)) return;
        const hz = 392 * 2 ** ([0, 3, 7, 10, 12, 15, 19][bundle % 7]! / 12);
        mixer.burst({ hz: 3400, to: 1100, q: 0.8, length: 0.05, attack: 0.001, level: 0.24 * near, pan });
        mixer.strike({ wave: 'triangle', hz, to: hz * 0.94, length: 0.9, level: 0.12 * near, pan, echo: 0.6 });
        mixer.strike({ hz: hz * 2.41, length: 0.35, level: 0.04 * near, pan, echo: 0.4 });
      });
      if (passed(last.age - stressAt, strain, release))
        mixer.burst({ filter: 'bandpass', hz: 900, to: 190, q: 0.6, length: 1.3, attack: 0.18, level: 0.34 * near, pan, echo: 0.3 });
    });
  };
}

export const createSilkSound = (button: HTMLButtonElement) =>
  createSound(button, compose, { room: 2.6, quiet: studyHidden });
