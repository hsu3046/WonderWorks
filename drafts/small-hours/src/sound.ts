// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Every sound is made in code: clockwork, tyres on six kinds of ground, coffee, embers, a cat and two tunes.
// The tunes are ours. Each star on the way gives one of the twelve bars back.
import {createSound, chance, type Mixer} from '../runtime/sound';
import type {Event} from './drive';
import type {Matter} from './place';

export interface Heard {
  speed: number; boost: number; air: boolean; steer: number; pan: number;
  wood: number; flour: number; coffee: number; cloth: number; board: number; pile: number; tall: number;
  distance: number; events: readonly Event[]; tune: Tune;
  /** How near the fire, the cat and the train are, from 0 to 1, and on which side. */
  fire: number; fireSide: number; cat: number; catSide: number; train: number; trainSide: number;
}
// Beats in quarter notes, pitches in half steps from F4.
type Note = readonly [beat: number, pitch: number];
export interface Tune {
  bars: readonly (readonly Note[])[]; roots: readonly number[];
  /** Seconds in a beat and beats in a bar. */
  beat: number; count: number;
  /** Steel teeth of a music box, or little bells. */
  voice: 'comb' | 'bell';
}
/** A slow waltz for the music box in the kitchen. */
export const waltz: Tune = {beat: .46, count: 3, voice: 'comb', roots: [-12, -8, -7, -12, -10, -3, -5, -5, -12, -7, -5, -12], bars: [
  [[0, 0], [1, 4], [2, 7]], [[0, 12], [1.5, 11], [2, 7]], [[0, 9], [1, 7], [2, 5]], [[0, 4], [2, 0]],
  [[0, 2], [1, 5], [2, 9]], [[0, 14], [1.5, 12], [2, 9]], [[0, 11], [1, 9], [2, 7]], [[0, 7], [1, 4], [2, 7]],
  [[0, 12], [1, 16], [2, 14]], [[0, 12], [1, 9], [2, 5]], [[0, 7], [1, 5], [2, 4]], [[0, 0], [1, 7], [2, 12]],
]};
/** A quiet carol of bells for the tree in the living room. */
export const carol: Tune = {beat: .40, count: 4, voice: 'bell', roots: [-12, -8, -10, -5, -3, -3, -2, -5, -12, -7, -5, -12], bars: [
  [[0, 7], [1, 9], [2, 12], [3, 9]], [[0, 7], [2, 4]], [[0, 5], [1, 7], [2, 9], [3, 14]], [[0, 12], [2, 7]],
  [[0, 9], [1, 12], [2, 16], [3, 14]], [[0, 12], [1.5, 11], [2, 9]], [[0, 10], [1, 9], [2, 7], [3, 5]], [[0, 4], [1, 5], [2, 7]],
  [[0, 7], [1, 9], [2, 12], [3, 16]], [[0, 17], [1, 16], [2, 14], [3, 12]], [[0, 9], [1, 14], [2, 11], [3, 7]], [[0, 12], [1, 7], [2, 4], [3, 0]],
]};
export const lengthOf = (t: Tune) => t.bars.length * t.count * t.beat;
export const LENGTH = lengthOf(waltz);
const F4 = 349.23;

export function pluck(mix: Mixer, pitch: number, level: number, delay = 0, pan = 0) {
  const hz = F4 * 2 ** (pitch / 12) * 2;
  // A steel tooth: its own tone, two partials that are out of tune, and the tick of the pin.
  mix.strike({hz, level: level * .26, length: 2.4, attack: .002, delay, pan, echo: .5});
  mix.strike({hz: hz * 2.003, level: level * .055, length: 1.1, attack: .002, delay, pan, echo: .4});
  mix.strike({hz: hz * 5.42, level: level * .05, length: .26, attack: .001, delay, pan, echo: .3});
  mix.burst({hz: 5200, level: level * .035, length: .02, delay, pan});
}
/** A bar of brass over a small tube: after the tone itself its second one is two octaves up. */
export function chime(mix: Mixer, pitch: number, level: number, delay = 0, pan = 0) {
  const hz = F4 * 2 ** (pitch / 12) * 2;
  mix.strike({hz, level: level * .20, length: 1.9, attack: .003, delay, pan, echo: .7});
  mix.strike({hz: hz * 1.003, level: level * .07, length: 2.6, attack: .003, delay, pan, echo: .7});
  mix.strike({hz: hz * 4.01, level: level * .06, length: .5, attack: .001, delay, pan, echo: .5});
  mix.burst({hz: 6400, level: level * .018, length: .012, delay, pan});
}
export function playBar(mix: Mixer, tune: Tune, index: number, level = 1, delay = 0) {
  const bar = tune.bars[index], root = tune.roots[index]!, bell = tune.voice === 'bell', play = bell ? chime : pluck;
  if (!bar) return;
  for (const [beat, pitch] of bar) play(mix, pitch, level, delay + beat * tune.beat, .1);
  play(mix, root, level * .7, delay, -.15);
  if (bell) play(mix, root + 7, level * .4, delay + 2 * tune.beat, -.2);
}

export const music: {mixer?: Mixer} = {};
export const listen = (button: HTMLButtonElement) => createSound<Heard>(button, mix => {
  music.mixer = mix;
  const roll = mix.noise({filter: 'bandpass', hz: 420, q: .8}), hiss = mix.noise({filter: 'highpass', hz: 3200}), crunch = mix.noise({filter: 'bandpass', hz: 1500, q: .6});
  const wash = mix.noise({filter: 'bandpass', hz: 760, q: .7}), room = mix.noise({filter: 'lowpass', hz: 210}), hum = mix.drone({wave: 'sine', hz: 100, cutoff: 260});
  const gear = mix.drone({wave: 'triangle', hz: 180, cutoff: 1500});
  const brush = mix.noise({filter: 'bandpass', hz: 2300, q: .5}), embers = mix.noise({filter: 'lowpass', hz: 300}), purr = mix.drone({wave: 'sawtooth', hz: 25, cutoff: 340}), breath = mix.noise({filter: 'bandpass', hz: 620, q: .8});
  let ticks = 0, clock = 0, tock = false, joint = 0, lungs = 0, chuff = 0;
  return (now, before, dt) => {
    const v = Math.min(1.6, now.speed / 19), ground = now.air ? 0 : 1;
    room.level(.020, .8); hum.level(.0045, .8);
    roll.level(ground * v * (.10 * now.wood + .13 * now.board + .02 * now.cloth), .06); roll.tone(260 + 330 * v + 240 * now.board, .08);
    hiss.level(ground * v * (.015 * now.wood + .05 * now.cloth), .08);
    crunch.level(ground * v * .17 * now.flour * (.75 + .5 * Math.random()), .04); crunch.tone(1150 + 700 * v, .1);
    wash.level(ground * v * .24 * now.coffee * (.7 + .6 * Math.random()), .05); wash.tone(520 + 540 * v, .08);
    // Yarn brushes along the belly, more of it where the meadow is deep.
    brush.level(ground * v * (.030 * now.pile + .085 * now.tall) * (.8 + .4 * Math.random()), .06); brush.tone(1500 + 1300 * v, .1);
    embers.level(.05 * now.fire * (.8 + .5 * Math.random()), .12); embers.pan(now.fireSide * .8, .2);
    if (now.fire > .04 && chance(5.5, dt)) { const l = Math.random() ** 3; mix.burst({hz: 1500 + 4200 * Math.random(), q: 2, level: now.fire * (.03 + .16 * l), length: .008 + .03 * l, pan: now.fireSide * .8, echo: .25}); }
    // In and out, about nineteen times a minute. It purrs both ways, a little lower on the way out.
    lungs += dt / 3.2;
    const out = lungs % 1 > .46, swell = Math.sin(Math.PI * (out ? (lungs % 1 - .46) / .54 : lungs % 1 / .46)) ** .6;
    purr.level(.10 * now.cat * swell * (out ? 1 : .8), .05); purr.tone(out ? 23.5 : 26.5, .1); purr.pan(now.catSide * .7, .2);
    breath.level(.012 * now.cat * swell, .08); breath.pan(now.catSide * .7, .2);
    if (now.train > 0) { chuff += dt * 5; if (chuff > 1) { chuff -= 1; mix.burst({hz: 900, to: 420, q: .8, level: .035 * now.train, length: .09, pan: now.trainSide * .7, echo: .2}); } }
    for (const layer of [roll, crunch, wash, brush]) layer.pan(now.pan * .5, .2);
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
  fur: [120, .10, .10], cloth: [140, .08, .14], pile: [130, .07, .10], glass: [1720, .5, .16], metal: [980, .6, .14], clay: [820, .22, .2], wood: [240, .09, .3], board: [260, .1, .3], paper: [150, .08, .22], biscuit: [330, .05, .2],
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
  } else if (e.kind === 'star') playBar(mix, now.tune, e.index ?? 0, 1.15);
  else if (e.kind === 'arrive' && now.tune.voice === 'bell') for (const [delay, length] of [[.25, .28], [.62, .75]] as const) for (const hz of [622, 740, 932]) mix.strike({hz, to: hz * .985, level: .030, length, attack: .05, delay, pan: now.trainSide * .5, echo: .5, wave: 'triangle'});
}
