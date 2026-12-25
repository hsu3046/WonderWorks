// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What the valley sounds like from where the camera is.
import {crickets, drop} from '../../shared/runtime/nature';
import {chance, createSound, near} from '../../shared/runtime/sound';

export interface Moment {
  /** Metres a second at the ear, gusts included. */
  wind: number;
  /** 1 is an ordinary night. */
  current: number;
  /** Metres from the camera to the rapid, and which side it is on: -1 left, 1 right. */
  rapid: number;
  rapidSide: number;
  /** Metres to the nearest water. */
  water: number;
  strokes: number;
  sweep: number;
  knocks: number;
  side: number;
}
export const createRiverSound = (button: HTMLButtonElement) => createSound<Moment>(button, mixer => {
  const deep = mixer.noise({hz: 260}), body = mixer.noise({filter: 'bandpass', hz: 620, q: .5}), rush = mixer.noise({filter: 'bandpass', hz: 1700, q: .5});
  const hiss = mixer.noise({filter: 'highpass', hz: 3600, q: .4}), air = mixer.noise({hz: 340}), leaves = mixer.noise({filter: 'bandpass', hz: 2700, q: .45});
  const hand = mixer.noise({filter: 'bandpass', hz: 900, q: .9}), chirp = crickets(mixer);
  let swell = 0, aim = 0;
  return (now, before, seconds) => {
    // The roar of a rapid is never steady.
    if (chance(1.6, seconds)) aim = Math.random() * 2 - 1;
    swell += (aim - swell) * Math.min(1, seconds * 1.2);
    const force = now.current ** .9, close = near(now.rapid, 13), by = near(now.water, 9), pan = now.rapidSide * .55;
    deep.level((.12 + .50 * close) * force * (1 + swell * .10), .5);
    body.level((.05 + .34 * close) * force * (1 + swell * .16), .3);
    body.tone(560 + 180 * now.current + swell * 60, .5);
    rush.level((.02 * by + .19 * close * close) * force * (1 - swell * .2), .3);
    hiss.level((.006 * by + .055 * close * close) * force, .3);
    for (const layer of [body, rush, hiss]) layer.pan(pan, .3);
    const blow = Math.min(now.wind / 12, 1.2);
    air.level(.03 + .42 * blow * blow, .5);
    air.tone(260 + 420 * blow, .5);
    leaves.level(.012 * blow + .40 * blow ** 1.8, .35);
    leaves.tone(2300 + 900 * blow, .5);
    chirp(.016 * Math.max(0, 1 - now.wind / 7) * (1 - .6 * close), seconds);
    hand.level(Math.min(.3, now.sweep * .055), .08);
    hand.tone(700 + 130 * Math.min(now.sweep, 6), .1);
    hand.pan(now.side * .7, .1);
    if (chance(4.5 * by * force, seconds)) drop(mixer, (.008 + Math.random() * .022) * by, Math.random() * 1.6 - .8);
    if (now.sweep > 1 && chance(now.sweep * 2.2, seconds)) drop(mixer, .03 + Math.random() * .05, now.side * .7);
    if (now.strokes !== before.strokes) {
      mixer.burst({filter: 'lowpass', hz: 1700, to: 280, length: .26, attack: .006, level: .3, pan: now.side * .7, echo: .2});
      for (let i = 0; i < 3; i++) drop(mixer, .11 - i * .025, now.side * .7 + (Math.random() - .5) * .3, .1 + i * .08);
    }
    if (now.knocks !== before.knocks) {
      mixer.strike({hz: 118, to: 62, length: .2, attack: .003, level: .5, pan: now.side * .6, echo: .15});
      mixer.burst({filter: 'lowpass', hz: 900, to: 180, length: .3, attack: .004, level: .4, pan: now.side * .6, echo: .2});
    }
  };
}, {room: 1.8});
