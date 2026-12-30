// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Every sound is made in code: clockwork, tyres on five kinds of ground, coffee, and the music box.
// The tune is ours. Each star on the counter gives one of its twelve bars back.
import {createSound, chance, type Mixer} from '../runtime/sound';
import type {Event} from './drive';
import type {Matter} from './layout';

export interface Heard {
  speed: number; boost: number; air: boolean; steer: number; pan: number;
  wood: number; flour: number; coffee: number; cloth: number; board: number;
  distance: number; events: readonly Event[]; tune: number;
}
// A slow waltz in F. Beats in quarter notes, pitches in half steps from F4.
type Note = readonly [beat: number, pitch: number];
export const bars: readonly (readonly Note[])[] = [
  [[0, 0], [1, 4], [2, 7]], [[0, 12], [1.5, 11], [2, 7]], [[0, 9], [1, 7], [2, 5]], [[0, 4], [2, 0]],
  [[0, 2], [1, 5], [2, 9]], [[0, 14], [1.5, 12], [2, 9]], [[0, 11], [1, 9], [2, 7]], [[0, 7], [1, 4], [2, 7]],
  [[0, 12], [1, 16], [2, 14]], [[0, 12], [1, 9], [2, 5]], [[0, 7], [1, 5], [2, 4]], [[0, 0], [1, 7], [2, 12]],
];
const roots = [-12, -8, -7, -12, -10, -3, -5, -5, -12, -7, -5, -12];
export const BEAT = .46, LENGTH = bars.length * 3 * BEAT;
const F4 = 349.23;

export function pluck(mix: Mixer, pitch: number, level: number, delay = 0, pan = 0) {
  const hz = F4 * 2 ** (pitch / 12) * 2;
  // A steel tooth: its own tone, two partials that are out of tune, and the tick of the pin.
  mix.strike({hz, level: level * .26, length: 2.4, attack: .002, delay, pan, echo: .5});
  mix.strike({hz: hz * 2.003, level: level * .055, length: 1.1, attack: .002, delay, pan, echo: .4});
  mix.strike({hz: hz * 5.42, level: level * .05, length: .26, attack: .001, delay, pan, echo: .3});
  mix.burst({hz: 5200, level: level * .035, length: .02, delay, pan});
}
export function playBar(mix: Mixer, index: number, level = 1, delay = 0) {
  const bar = bars[index];
  if (!bar) return;
  for (const [beat, pitch] of bar) pluck(mix, pitch, level, delay + beat * BEAT, .1);
  pluck(mix, roots[index]!, level * .7, delay, -.15);
}

export const music: {mixer?: Mixer} = {};
export const listen = (button: HTMLButtonElement) => createSound<Heard>(button, mix => {
  music.mixer = mix;
  const roll = mix.noise({filter: 'bandpass', hz: 420, q: .8}), hiss = mix.noise({filter: 'highpass', hz: 3200}), crunch = mix.noise({filter: 'bandpass', hz: 1500, q: .6});
  const wash = mix.noise({filter: 'bandpass', hz: 760, q: .7}), room = mix.noise({filter: 'lowpass', hz: 210}), hum = mix.drone({wave: 'sine', hz: 100, cutoff: 260});
  const gear = mix.drone({wave: 'triangle', hz: 180, cutoff: 1500});
  let ticks = 0, clock = 0, tock = false, joint = 0;
  return (now, before, dt) => {
    const v = Math.min(1.6, now.speed / 19), ground = now.air ? 0 : 1;
    room.level(.020, .8); hum.level(.0045, .8);
    roll.level(ground * v * (.10 * now.wood + .13 * now.board + .02 * now.cloth), .06); roll.tone(260 + 330 * v + 240 * now.board, .08);
    hiss.level(ground * v * (.015 * now.wood + .05 * now.cloth), .08);
    crunch.level(ground * v * .17 * now.flour * (.75 + .5 * Math.random()), .04); crunch.tone(1150 + 700 * v, .1);
    wash.level(ground * v * .24 * now.coffee * (.7 + .6 * Math.random()), .05); wash.tone(520 + 540 * v, .08);
    for (const layer of [roll, crunch, wash]) layer.pan(now.pan * .5, .2);
    // The spring drives a train of small wheels; its pitch is their speed.
    gear.level(Math.min(.022, v * .015) * (now.boost ? 1.5 : 1), .06); gear.tone(110 + 170 * v, .07);
    ticks += now.speed * dt * (now.boost ? 1.15 : 1.5);
    if (ticks > 1) { ticks %= 1; const l = .020 + .024 * Math.min(1, v); mix.burst({hz: 3000 + 900 * Math.random(), q: 5, level: l, length: .018, pan: now.pan * .4}); mix.strike({hz: 1850, to: 1500, level: l * .35, length: .014, pan: now.pan * .4}); }
    // Boards of the counter: a soft double knock at each joint.
    joint += now.speed * dt * now.wood;
    if (joint > 37) { joint = 0; for (const delay of [0, 3.4 / Math.max(6, now.speed)]) mix.strike({hz: 170, to: 92, level: .05, length: .06, delay, pan: now.pan * .4}); }
    if (now.coffee > .2 && now.speed > 5 && chance(9 * v, dt)) mix.strike({hz: 380 + 700 * Math.random(), to: 900 + 900 * Math.random(), level: .022, length: .05, pan: now.pan * .5, echo: .3});
    clock += dt;
    if (clock > 1) { clock -= 1; tock = !tock; mix.strike({hz: tock ? 1240 : 1050, to: 700, level: .010, length: .03, pan: -.6, echo: .7}); mix.burst({hz: 2600, level: .006, length: .02, pan: -.6, echo: .6}); }
    if (now.air && !before.air) mix.burst({hz: 900, to: 1900, level: .02, length: .16});
    for (const e of now.events) sing(mix, e, now);
  };
}, {volume: .68, room: 1.5, defaultOn: true, toggleFade: .5});

const hard: Partial<Record<Matter, readonly [hz: number, length: number, level: number]>> = {
  glass: [1720, .5, .16], metal: [980, .6, .14], clay: [820, .22, .2], wood: [240, .09, .3], board: [260, .1, .3], paper: [150, .08, .22], biscuit: [330, .05, .2],
};
function sing(mix: Mixer, e: Event, now: Heard) {
  const pan = now.pan * .4;
  if (e.kind === 'bump') {
    const [hz, length, level] = hard[e.matter ?? 'wood'] ?? hard.wood!;
    mix.strike({hz, to: hz * .96, level: level * e.power, length, pan, echo: .4, wave: length > .2 ? 'sine' : 'triangle'});
    if (length > .2) mix.strike({hz: hz * 2.71, level: level * .4 * e.power, length: length * .6, pan, echo: .4});
    mix.burst({hz: 1300, level: .13 * e.power, length: .03, pan});
    mix.strike({hz: 190, to: 90, level: .16 * e.power, length: .07, pan});
  } else if (e.kind === 'land') {
    mix.strike({hz: 150, to: 60, level: .30 * e.power, length: .10, pan});
    mix.burst({hz: 2300, q: 3, level: .10 * e.power, length: .05, pan});
    mix.strike({hz: 2150, level: .03 * e.power, length: .18, pan, echo: .3});
  } else if (e.kind === 'boost') {
    // The ratchet lets go.
    for (let i = 0; i < 22; i++) mix.burst({hz: 1900 + i * 70, q: 4, level: .055 * (1 - i / 30), length: .018, delay: .02 + .55 * (i / 22) ** 1.5, pan});
    mix.burst({hz: 600, to: 2600, level: .05, length: .4, attack: .06, pan});
  } else if (e.kind === 'star') playBar(mix, e.index ?? 0, 1.15);
}
