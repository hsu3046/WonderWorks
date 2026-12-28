// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Silk is heard the way a spider feels it: every pluck, footstep and break travels along it.
import { drop, gusts } from '../../shared/runtime/nature.ts';
import { chance, createSound, type Mixer, type Options, type Score } from '../../shared/runtime/sound.ts';
import { studyHidden } from '../shared/reference.ts';
import type { Look } from './vendor/versions.ts';

export interface Moment {
  time: number;
  air: Look['air'];
  wind: number;
  held: boolean;
  /** How far the held thread is from where it was taken, in web radii. */
  pull: number;
  pan: number;
  /** Threads broken since this web was spun. */
  broken: number;
  /** Speed of each spider, 0 when it rests. */
  steps: readonly { speed: number; pan: number }[];
}

export function compose(mixer: Mixer): Score<Moment> {
  const breeze = mixer.loop(new URL('./wind.mp3', import.meta.url).href, 20),
    birds = mixer.loop(new URL('./birds.mp3', import.meta.url).href, 31),
    insects = mixer.loop(new URL('./insects.mp3', import.meta.url).href, 21),
    rain = mixer.noise({ filter: 'bandpass', hz: 2700, q: 0.4 });
  const thread = mixer.drone({ wave: 'triangle', hz: 330, cutoff: 1500 });
  const pluck = (hz: number, level: number, pan: number, delay = 0) => {
    mixer.strike({ wave: 'triangle', hz, to: hz * 0.985, length: 1.1, attack: 0.003, level, pan, delay, echo: 0.5 });
    mixer.strike({ hz: hz * 2.76, length: 0.3, attack: 0.002, level: level * 0.3, pan, delay, echo: 0.3 });
  };
  let foot = 0;

  return (now, before, seconds) => {
    const gust = gusts(now.time) * (0.6 + now.wind);
    const storm = now.air === 'rain', night = now.air === 'fireflies';
    breeze.level(.17 + .25 * gust, .65);
    birds.level(storm || night ? 0 : now.air === 'motes' ? .44 : .29, .8);
    insects.level(storm ? .035 : night ? .35 : .13, .8);
    rain.level(now.air === 'rain' ? 0.2 : 0, 0.5);
    if (now.air === 'rain' && chance(5, seconds)) drop(mixer, 0.05, Math.random() * 1.6 - 0.8);
    // A held thread sings higher as it is drawn out.
    thread.level(now.held ? Math.min(1, now.pull * 2.4) * 0.09 : 0, 0.05);
    thread.tone(300 + now.pull * 620, 0.05);
    thread.pan(now.pan, 0.1);
    if (now.held && !before.held) pluck(520 + Math.random() * 130, 0.16, now.pan);
    if (!now.held && before.held) {
      const level = Math.min(0.42, 0.1 + before.pull * 0.8);
      pluck(330 + before.pull * 240, level, before.pan);
      // The shock shakes dew off the outer turns.
      for (let i = 0; i < Math.round(before.pull * 9); i++)
        drop(mixer, 0.05, Math.random() * 1.4 - 0.7, 0.1 + Math.random() * 0.5, Math.random() * 0.4);
    }
    const breaks = now.broken - before.broken;
    for (let i = 0; i < Math.min(5, breaks); i++) {
      const pan = now.pan + Math.random() * 0.3 - 0.15,
        delay = i * 0.018;
      mixer.burst({ filter: 'highpass', hz: 2200, length: 0.03, attack: 0.001, level: 0.42 - i * 0.06, pan, delay });
      mixer.strike({ hz: 1250 - i * 130, to: 520, length: 0.16, attack: 0.002, level: 0.16 - i * 0.02, pan, delay, echo: 0.4 });
    }
    // Eight feet, taken in quick uneven pairs.
    const walking = now.steps.reduce((sum, step) => sum + step.speed, 0);
    foot += seconds * walking * 34;
    if (foot < 1) return;
    foot = Math.min(foot - 1, 1) * Math.random();
    const [lead, other] = now.steps;
    const pan = (Math.random() * walking < (lead?.speed ?? 0) ? lead : other)?.pan ?? 0;
    mixer.strike({ hz: 1500 + Math.random() * 900, length: 0.03, attack: 0.002, level: 0.05, pan, echo: 0.2 });
  };
}

export const createWebSound = (button: HTMLButtonElement, connectMusic?: Options['connectMusic']) =>
  createSound(button, compose, { room: 1.1, toggleFade: 1.15, connectMusic, defaultOn: true, quiet: studyHidden });
