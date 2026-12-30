// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Every sound is made in code: clockwork, tyres on eight kinds of ground, coffee, the sea, embers, a cat and three tunes.
// The tunes are ours. Each star on the way gives one of the twelve bars back.
import {createSound, chance, type Mixer} from '../runtime/sound';
import type {Event} from './drive';
import type {Matter} from './place';

export interface Heard {
  speed: number; boost: number; air: boolean; steer: number; pan: number;
  wood: number; flour: number; coffee: number; cloth: number; board: number; pile: number; tall: number; sea: number; salt: number; comb: number;
  distance: number; events: readonly Event[]; tune: Tune;
  /** How near the fire, the cat and the train are, from 0 to 1, and on which side. */
  fire: number; fireSide: number; cat: number; catSide: number; train: number; trainSide: number;
  /** The sea, wherever it can be heard, the water that falls into it, and the lighthouse. */
  tide: number; fall: number; fallSide: number; horn: number; hornSide: number;
}
// Beats in quarter notes, pitches in half steps from F4.
type Note = readonly [beat: number, pitch: number];
export interface Tune {
  bars: readonly (readonly Note[])[]; roots: readonly number[];
  /** Seconds in a beat and beats in a bar. */
  beat: number; count: number;
  /** Steel teeth of a music box, little bells, or drops that fall into glasses. */
  voice: 'comb' | 'bell' | 'glass';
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
/** A barcarolle in six eighths for the sea in the bathroom. */
export const barcarolle: Tune = {beat: .25, count: 6, voice: 'glass', roots: [-12, -5, -3, -7, -8, -10, -5, -5, -12, -7, -5, -12], bars: [
  [[0, 7], [2, 9], [3, 12], [5, 16]], [[0, 14], [2, 12], [3, 11]], [[0, 9], [2, 12], [3, 16], [5, 14]], [[0, 17], [3, 14], [5, 12]],
  [[0, 16], [2, 12], [3, 7], [5, 9]], [[0, 14], [2, 9], [3, 5], [5, 7]], [[0, 7], [2, 11], [3, 14], [5, 12]], [[0, 11], [3, 7]],
  [[0, 12], [2, 16], [3, 19], [5, 16]], [[0, 17], [2, 14], [3, 9], [5, 5]], [[0, 7], [2, 14], [3, 11], [5, 7]], [[0, 12], [2, 7], [3, 4], [5, 0]],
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
/** A drop into a glass: a quick slip upwards, then the glass rings. */
export function drip(mix: Mixer, pitch: number, level: number, delay = 0, pan = 0) {
  const hz = F4 * 2 ** (pitch / 12) * 2;
  mix.strike({hz: hz * .62, to: hz * 1.25, level: level * .10, length: .055, attack: .002, delay, pan, echo: .5});
  mix.strike({hz, level: level * .20, length: 1.7, attack: .012, delay: delay + .018, pan, echo: .8});
  mix.strike({hz: hz * 2.76, level: level * .032, length: .7, attack: .004, delay: delay + .018, pan, echo: .7});
}
export const voiceOf = (t: Tune) => ({comb: pluck, bell: chime, glass: drip})[t.voice];
export function playBar(mix: Mixer, tune: Tune, index: number, level = 1, delay = 0) {
  const bar = tune.bars[index], root = tune.roots[index]!, bell = tune.voice === 'bell', play = voiceOf(tune);
  if (!bar) return;
  for (const [beat, pitch] of bar) play(mix, pitch, level, delay + beat * tune.beat, .1);
  play(mix, root, level * .7, delay, -.15);
  if (bell) play(mix, root + 7, level * .4, delay + 2 * tune.beat, -.2);
  if (tune.voice === 'glass') { play(mix, root + 7, level * .35, delay + 2 * tune.beat, -.25); play(mix, root + 12, level * .42, delay + 3 * tune.beat, -.2); }
}

export const music: {mixer?: Mixer} = {};
export const listen = (button: HTMLButtonElement) => createSound<Heard>(button, mix => {
  music.mixer = mix;
  const roll = mix.noise({filter: 'bandpass', hz: 420, q: .8}), hiss = mix.noise({filter: 'highpass', hz: 3200}), crunch = mix.noise({filter: 'bandpass', hz: 1500, q: .6});
  const wash = mix.noise({filter: 'bandpass', hz: 760, q: .7}), room = mix.noise({filter: 'lowpass', hz: 210}), hum = mix.drone({wave: 'sine', hz: 100, cutoff: 260});
  const gear = mix.drone({wave: 'triangle', hz: 180, cutoff: 1500});
  const brush = mix.noise({filter: 'bandpass', hz: 2300, q: .5}), embers = mix.noise({filter: 'lowpass', hz: 300}), purr = mix.drone({wave: 'sawtooth', hz: 25, cutoff: 340}), breath = mix.noise({filter: 'bandpass', hz: 620, q: .8});
  const surf = mix.noise({filter: 'bandpass', hz: 460, q: .5}), pour = mix.noise({filter: 'bandpass', hz: 1500, q: .35}), deep = mix.noise({filter: 'lowpass', hz: 260}), paddle = mix.noise({filter: 'bandpass', hz: 620, q: .7});
  let tide = 0, tooth = 0;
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
    // Bath salt is coarser than flour, and wet at the edge.
    if (now.salt > 0) { crunch.level(ground * v * .20 * now.salt * (.5 + Math.random()), .03); crunch.tone(2100 + 900 * v, .1); }
    // Breakers come in about every four and a half seconds, the same as they are drawn.
    tide += dt * 1.36;
    const comes = Math.max(0, Math.cos(tide)) ** 2;
    surf.level(now.tide * (.010 + .026 * comes), .25); surf.tone(380 + 420 * comes, .3);
    pour.level(.15 * now.fall * (.9 + .2 * Math.random()), .08); pour.pan(now.fallSide * .8, .2); pour.tone(1300 + 700 * now.fall, .2);
    deep.level(.11 * now.fall ** 1.5, .1); deep.pan(now.fallSide * .5, .2);
    // Afloat, the wheels paddle: a wash that beats with their turning.
    paddle.level(ground * now.sea * (.018 + .15 * v * (.6 + .4 * Math.sin(now.distance * 3.1)) * (.75 + .5 * Math.random())), .04); paddle.tone(420 + 520 * v, .08);
    if (now.sea > .4 && chance(1.2 + 7 * v, dt)) mix.strike({hz: 260 + 420 * Math.random(), to: 620 + 700 * Math.random(), level: .010 + .014 * v, length: .05, pan: now.pan * .5, echo: .3});
    if (now.tide > 0 && chance(.42, dt)) { const hz = 900 + 1100 * Math.random(); mix.strike({hz, to: hz * 1.6, level: .012, length: .05, pan: Math.random() * 1.6 - .8, echo: .9}); }
    // Over the comb each tooth clacks.
    tooth += now.speed * dt * now.comb;
    if (tooth > .82) { tooth %= .82; mix.strike({hz: 760 + 220 * Math.random(), to: 520, level: .045, length: .022, pan: now.pan * .4, echo: .2, wave: 'triangle'}); mix.burst({hz: 2700, q: 3, level: .030, length: .008, pan: now.pan * .4}); }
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
  rubber: [330, .06, .12], cork: [420, .06, .16], pumice: [210, .05, .24], soap: [170, .07, .16], horn: [620, .06, .2],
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
    // A duck has a whistle in its belly.
    if (e.matter === 'rubber') for (const [delay, from, to] of [[.01, 980, 1500], [.13, 1420, 880]] as const) mix.strike({hz: from, to, level: .055 * Math.max(.4, e.power), length: .12, attack: .012, delay, pan, echo: .5, wave: 'triangle'});
  } else if (e.kind === 'splash') {
    mix.burst({hz: 520, to: 260, q: .5, level: .42 * e.power, length: .34, attack: .01, pan, echo: .3});
    mix.burst({hz: 2600, to: 1300, q: .4, level: .20 * e.power, length: .55, attack: .03, delay: .04, pan, echo: .4});
    for (let i = 0; i < 9; i++) mix.strike({hz: 400 + 900 * Math.random(), to: 900 + 1300 * Math.random(), level: .030 * e.power, length: .045, delay: .16 + .55 * Math.random(), pan: pan + Math.random() * .8 - .4, echo: .5});
  } else if (e.kind === 'pop') {
    for (let i = 0; i < 1 + 3 * e.power; i++) { const hz = 1500 + 2600 * Math.random(); mix.strike({hz, to: hz * 1.7, level: .016, length: .018, delay: .05 * Math.random(), pan: pan + Math.random() * .8 - .4}); mix.burst({hz: 4200, level: .010, length: .008, delay: .05 * Math.random(), pan}); }
  } else if (e.kind === 'land') {
    mix.strike({hz: 150, to: 60, level: .30 * e.power, length: .10, pan});
    mix.burst({hz: 2300, q: 3, level: .10 * e.power, length: .05, pan});
    mix.strike({hz: 2150, level: .03 * e.power, length: .18, pan, echo: .3});
  } else if (e.kind === 'wind') {
    // One tooth of the ratchet. The fuller the spring, the higher and harder it clicks, and every ninth ends a grip.
    const full = e.power, last = e.index! % 9 === 0;
    mix.burst({hz: 2500 + 1500 * full, q: 4, level: .13 + .10 * full, length: .020, pan, echo: .25});
    mix.strike({hz: 1250 + 950 * full, to: 900 + 700 * full, level: .040 + .035 * full, length: .035, pan, echo: .35, wave: 'triangle'});
    mix.strike({hz: 210 + 90 * full, to: 130, level: .07 + .06 * full, length: .045, pan});
    if (last) { mix.strike({hz: 420 + 260 * full, to: 330 + 200 * full, level: .06, length: .16, pan, echo: .5, wave: 'triangle'}); mix.burst({hz: 900, q: 1.2, level: .09, length: .06, pan, echo: .3}); }
  } else if (e.kind === 'boost') {
    // The ratchet lets go.
    for (let i = 0; i < 22; i++) mix.burst({hz: 1900 + i * 70, q: 4, level: .055 * (1 - i / 30), length: .018, delay: .02 + .55 * (i / 22) ** 1.5, pan});
    mix.burst({hz: 600, to: 2600, level: .05, length: .4, attack: .06, pan});
  } else if (e.kind === 'star') playBar(mix, now.tune, e.index ?? 0, 1.15);
  else if (e.kind === 'arrive' && now.tune.voice === 'bell') for (const [delay, length] of [[.25, .28], [.62, .75]] as const) for (const hz of [622, 740, 932]) mix.strike({hz, to: hz * .985, level: .030, length, attack: .05, delay, pan: now.trainSide * .5, echo: .5, wave: 'triangle'});
  else if (e.kind === 'arrive' && now.tune.voice === 'glass') for (const [delay, length] of [[.3, 1.5], [2.3, 1.9]] as const) for (const [hz, level] of [[98, .075], [147, .05], [196.6, .03], [294, .012]] as const) mix.strike({hz: hz * 1.02, to: hz * .985, level, length, attack: .16, delay, pan: now.hornSide * .5, echo: .8, wave: 'triangle'});
}
