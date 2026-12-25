// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Mixer, Score} from '../../shared/runtime/sound.ts';

export type Heard = {
  flow: number; pulled: boolean; soft: number; hard: number; sauce: boolean; shaking: number;
  picks: number; places: number; chooses: number; bites: number; serves: number; poster: boolean; melt: number;
};
const notes = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1174.66];

export function compose({noise, drone, strike, burst}: Mixer): Score<Heard> {
  const motor = drone({wave: 'sawtooth', hz: 58, cutoff: 260}), hum = drone({wave: 'sine', hz: 116}), squish = noise({filter: 'bandpass', hz: 420, q: 1.1}), pour = noise({filter: 'bandpass', hz: 900, q: 2.2}), room = noise({filter: 'lowpass', hz: 320}), air = noise({filter: 'bandpass', hz: 700, q: .5});
  let step = 0;
  return (now, was) => {
    motor.level(.012 + now.flow * .075, .12); motor.tone(54 + now.flow * 17, .2);
    hum.level(now.poster ? .002 : .018 + now.flow * .04, .15); hum.tone(108 + now.flow * 34, .2);
    squish.level(now.flow * (.09 + .05 * Math.random()), .06); squish.tone(300 + Math.random() * 380, .08);
    pour.level(now.sauce ? .05 + Math.random() * .025 : 0, .06); pour.tone(620 + Math.random() * 420, .09);
    room.level(now.poster ? .01 : .035, .6);
    air.level(now.poster ? .028 + .012 * Math.random() : 0, 1.2); air.tone(500 + Math.random() * 300, 1.4);
    if (now.pulled && !was.pulled) { burst({level: .24, length: .07, hz: 1900, filter: 'bandpass', q: 3}); strike({level: .16, length: .12, hz: 170, to: 90, wave: 'triangle'}); }
    if (!now.pulled && was.pulled) { burst({level: .17, length: .06, hz: 1400, filter: 'bandpass', q: 3}); strike({level: .12, length: .1, hz: 120, to: 150, wave: 'triangle'}); }
    // Each piece ticks. A pile of them sounds like rain on paper.
    for (let i = 0; i < Math.min(3, now.soft); i++) burst({level: .05 + Math.random() * .05, length: .035, hz: 2300 + Math.random() * 2600, filter: 'bandpass', q: 5, pan: Math.random() - .5, delay: Math.random() * .016});
    for (let i = 0; i < Math.min(3, now.hard); i++) strike({level: .035 + Math.random() * .04, length: .05, hz: 2100 + Math.random() * 2400, wave: 'sine', pan: Math.random() * 1.2 - .6, delay: Math.random() * .016});
    if (now.shaking > .2 && Math.random() < now.shaking * .5) burst({level: .05 + now.shaking * .07, length: .05, hz: 3200 + Math.random() * 1800, filter: 'highpass'});
    if (now.picks > was.picks) burst({level: .13, length: .09, hz: 2600, filter: 'bandpass', q: 1.4});
    if (now.places > was.places) { strike({level: .15, length: .13, hz: 260, to: 150, wave: 'triangle'}); burst({level: .09, length: .05, hz: 1500, filter: 'bandpass', q: 2}); }
    if (now.chooses > was.chooses) strike({level: .12, length: .5, hz: notes[step++ % notes.length], wave: 'sine', echo: .35});
    if (now.bites > was.bites) {
      for (let i = 0; i < 3; i++) burst({level: .22 - i * .05, length: .09, hz: 900 + i * 500, filter: 'bandpass', q: 1.2, delay: i * .045});
      strike({level: .12, length: .16, hz: 210, to: 110, wave: 'sine', delay: .02});
    }
    if (now.serves > was.serves) [0, 2, 4, 6].forEach((n, i) => strike({level: .12, length: 1.3, hz: notes[n], wave: 'sine', echo: .5, delay: i * .085, pan: i * .3 - .45}));
  };
}
