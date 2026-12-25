// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What the glen sounds like from where the camera is.
import {birds, drop} from '../../shared/runtime/nature';
import {chance, createSound} from '../../shared/runtime/sound';

export interface Moment {
  /** Metres a second at the ear, gusts included. */
  wind: number;
  /** 0 at the grass, 1 high above it. */
  high: number;
  /** 0 in clear air, 1 deep in the fog, which swallows the high notes. */
  muffled: number;
  /** 0 to 1: how close the needles of a wood are. */
  trees: number;
  /** 0 to 1: how much the birds feel like singing at this hour. */
  song: number;
  sweep: number;
  side: number;
}
export const createGlenSound = (button: HTMLButtonElement) => createSound<Moment>(button, mixer => {
  const air = mixer.noise({hz: 320}), hollow = mixer.noise({filter: 'bandpass', hz: 480, q: 1.6}), grass = mixer.noise({filter: 'highpass', hz: 3000, q: .4});
  const needles = mixer.noise({filter: 'bandpass', hz: 1300, q: .55}), hand = mixer.noise({filter: 'bandpass', hz: 420, q: .8}), sing = birds(mixer);
  let swell = 0, aim = 0;
  return (now, _before, seconds) => {
    // Wind over a hill comes in long breaths.
    if (chance(.7, seconds)) aim = Math.random() * 2 - 1;
    swell += (aim - swell) * Math.min(1, seconds * .8);
    const blow = Math.min(now.wind / 12, 1.25), dull = 1 - .6 * now.muffled;
    air.level((.055 + .55 * blow ** 1.5) * (1 + swell * .22), .5);
    air.tone((230 + 420 * blow + swell * 40) * (1 - .3 * now.muffled), .5);
    hollow.level(.10 * blow ** 1.6 * (.4 + .6 * now.high) * (1 + swell * .4), .5);
    hollow.tone(360 + 330 * blow + swell * 70, .7);
    grass.level(.07 * blow ** 1.7 * (1 - now.high) * dull, .3);
    needles.level((.015 + .32 * blow ** 1.6) * now.trees * dull * (1 + swell * .3), .4);
    needles.tone(1050 + 600 * blow, .5);
    sing(.045 * now.song * (1 - .5 * now.muffled), seconds, .34 * now.song);
    hand.level(Math.min(.26, now.sweep * .10), .12);
    hand.tone(300 + 150 * Math.min(now.sweep, 4), .15);
    hand.pan(now.side * .7, .1);
    // Fog gathers on the needles and drips.
    if (chance(1.5 * now.muffled * (.3 + now.trees), seconds)) drop(mixer, .012 + Math.random() * .02, Math.random() * 1.6 - .8);
  };
}, {room: 2.6});
