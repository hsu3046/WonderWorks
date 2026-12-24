// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Outdoor sounds that more than one work needs. See sound.ts for how they are played.
import {chance, type Mixer} from './sound.ts';

/** Slow swells of wind from 0 to 1. They never line up, so the wind does not seem to loop. */
export const gusts = (time: number): number =>
  .5 + .24 * Math.sin(time * .31) + .16 * Math.sin(time * .73 + 1.3) + .1 * Math.sin(time * 1.87 + 4.1);

/** A drop that lands in still water. The bubble it traps rises in pitch as it closes. */
export function drop(mixer: Mixer, level: number, pan = 0, delay = 0, size = Math.random()): void {
  const hz = 1150 - size * 650;
  mixer.strike({hz, to: hz * 2.1, length: .06 + size * .07, attack: .003, level, pan, delay, echo: .35});
}

/** Songbirds out of sight. Each one repeats a short phrase of its own. */
export function birds(mixer: Mixer) {
  return (level: number, seconds: number, rate = .28): void => {
    if (!chance(rate, seconds)) return;
    const hz = 2500 + Math.random() * 2100, bend = Math.random() < .5 ? 1.26 : .8;
    const notes = 2 + Math.floor(Math.random() * 4), gap = .1 + Math.random() * .1;
    const pan = Math.random() * 1.7 - .85, loudness = level * (.35 + Math.random() * .65);
    for (let i = 0; i < notes; i++) {
      const pitch = hz * (1 + (i % 2) * .09 + Math.random() * .03);
      mixer.strike({hz: pitch, to: pitch * bend, length: .06 + Math.random() * .05, attack: .014, level: loudness, pan, delay: i * gap, echo: .55});
    }
  };
}

/** Crickets keep their own time, a little apart from each other. */
export function crickets(mixer: Mixer) {
  const voices = [{hz: 4150, pan: -.6, rest: .66}, {hz: 4480, pan: .5, rest: .81}, {hz: 3890, pan: .1, rest: 1.27}].map(voice => ({...voice, wait: Math.random()}));
  return (level: number, seconds: number): void => {
    for (const voice of voices) {
      voice.wait -= seconds;
      if (voice.wait > 0) continue;
      voice.wait = voice.rest * (.94 + Math.random() * .12);
      for (let i = 0; i < 3; i++) mixer.strike({hz: voice.hz, length: .034, attack: .008, level, pan: voice.pan, delay: i * .046});
    }
  };
}
