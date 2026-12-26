// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Contact-driven spot effects blend with the recorded score and foley.
// Trigger transients from the actual pairs found by the physics engine.
import { createSound, type Mixer, type Score, type Strike, type Burst } from '../runtime/sound.ts';
import { hits, samples, end, type Tracks } from './track.ts';
import { shells } from './fireworks.ts';
import { effectsGain } from './sampler.ts';
import { R, coil } from './plan.ts';
import { cue as c, domino } from './cues.ts';
import { Vector3 } from 'three';

export const volume = 1.74 * effectsGain;
export interface SoundFrame {
  time: number;
  speed: number;
  surface: number;
  rail: number;
  pan: number;
  distance: number;
  bracket: number;
}
export const events = hits
  .filter(([t, a, b, velocity]) => {
    // Keep even the soft fourth transfer. The fallen row can settle
    // again during the steel jump, long after its initial strikes.
    if (a.startsWith('tile') && b.startsWith('tile')) return domino.includes(t);
    // A tiny vibration of a cradle wire must not ring as loudly as its strike.
    if (t < 0.3 || velocity < 10) return false;
    if (a === 'anvil' || b === 'anvil' || (/bob/.test(a + b) && velocity < 23)) return false;
    const sounding =
      /^(mill|key\d|tag\d|drum|bowl-lip|bob\d|button|travel-base|funnel|coil-rim|bend-rim|exit-lip|jump-lip)$/;
    return (
      sounding.test(a) ||
      sounding.test(b) ||
      (a === 'jade' && b === 'scale') ||
      (a === 'tide' && b === 'pan') ||
      (a === 'tile21' && b === 'tide') ||
      (a === 'poppy' && b === 'tile0')
    );
  })
  .filter(
    ([t, a, b], i, all) =>
      !all.slice(0, i).some(([past, c, d]) => past > t - 0.196 && ((c === a && d === b) || (c === b && d === a))),
  );
function impact(bus: Mixer, a: string, b: string, velocity: number, pan: number, delay: number) {
  const pair = a + ' ' + b,
    key = pair.match(/key(\d)/);
  // The bell has a longer tail than the other contacts.
  const trim = pair.includes('button') ? 0.82 : 1;
  const gain = trim * Math.min(1.12, Math.pow(velocity / (key ? 42 : pair.includes('bob') ? 85 : 72), 0.89));
  // The left-to-right position stays tied to the source. Preserve the tiny
  // time differences of hits that arrive in one display refresh.
  const mix = {
    strike: (h: Strike) => bus.strike({ ...h, level: h.level * gain, delay: delay + (h.delay ?? 0), pan }),
    burst: (h: Burst) => bus.burst({ ...h, level: h.level * gain, delay: delay + (h.delay ?? 0), pan }),
  };
  if (key || pair.includes('bob') || pair.includes('button')) {
    const bell = pair.includes('button');
    // Inharmonic modes of struck metal, including the short contact click.
    const bar = key ? Number(key[1]) : 0;
    const hz = bell ? 1437 : key ? 517 * (13.2 / (13.2 - bar * 0.74)) ** 1.63 : 2483;
    const duration = bell ? 2.32 : key ? 0.88 - 0.032 * bar : 0.151;
    const hardness = bell ? 0.047 : key ? 0.061 : 0.036;
    for (const [ratio, strength, decay] of [
      [1, 1, 1],
      [2.707, 0.32, 0.52],
      [4.19, 0.13, 0.24],
    ]) {
      mix.strike({
        level: hardness * strength * (bell && ratio > 1 ? 0.64 : 1),
        hz: hz * ratio,
        attack: 0.0015,
        length: duration * decay,
        echo: 0.075,
      });
    }
    mix.burst({ level: bell ? 0.083 : 0.135, hz: 3290, attack: 0.001, length: 0.068, echo: 0.066 });
    mix.strike({ level: 0.03, hz: bell ? 449 : key ? 315 : 526, length: 0.078, attack: 0.002, wave: 'triangle' });
    if (bell) {
      mix.strike({ level: 0.034, hz: 1441.2, attack: 0.007, length: 1.81, echo: 0.21 });
      mix.strike({ level: 0.012, hz: 3305, attack: 0.002, length: 1.07 });
      mix.burst({ level: 0.112, hz: 983, to: 1800, length: 0.28, delay: 0.063 });
    }
  } else if (pair.includes('pan') || pair.includes('travel-base')) {
    // Pressed tin, then the short scrape of the string over the pulleys.
    const stop = pair.includes('travel-base');
    mix.burst({ level: 0.14, hz: stop ? 518 : 1220, attack: 0.0017, length: 0.14, echo: 0.084 });
    mix.strike({ level: 0.055, hz: stop ? 164 : 309, to: stop ? 125 : 288, length: 0.185, echo: 0.096 });
    mix.strike({ level: 0.04, hz: stop ? 574 : 816, length: 0.22, delay: 0.002 });
    if (!stop) {
      mix.burst({ level: 0.069, hz: 1793, to: 650, q: 2.36, attack: 0.055, length: 0.321, delay: 0.018, echo: 0.13 });
      mix.strike({ level: 0.012, hz: 1236, to: 1760, attack: 0.011, length: 0.17, delay: 0.064 });
    }
  } else if (pair.includes('funnel') || pair.includes('bowl-lip')) {
    mix.burst({ level: 0.164, hz: 2130, attack: 0.0018, length: 0.09, echo: 0.104 });
    mix.strike({ level: 0.069, hz: 1057, to: 1010, length: 0.374, echo: 0.117 });
    mix.strike({ level: 0.043, hz: 2349, length: 0.31, echo: 0.081 });
  } else if (pair.includes('drum')) {
    // The painted steel lid flexes at the rim. Two close partials give
    // the short ring a little movement without bending its pitch.
    mix.burst({ level: 0.117, hz: 3930, q: 1.08, attack: 0.0007, length: 0.036, echo: 0.06 });
    for (const [hz, level, length] of [
      [584, 0.018, 0.147],
      [960, 0.025, 0.342],
      [992, 0.016, 0.221],
      [1732, 0.019, 0.329],
      [2643, 0.025, 0.39],
      [2655, 0.012, 0.263],
      [3421, 0.016, 0.211],
      [4633, 0.009, 0.145],
      [6910, 0.005, 0.09],
    ]) {
      mix.strike({ hz, level, length, attack: 0.0012, echo: 0.088 });
    }
  } else if (pair.includes('tile')) {
    const n = Number(pair.match(/tile(\d+)/)?.[1] ?? 0);
    mix.burst({ level: 0.17, hz: 1830 + 170 * (n % 5), length: 0.076, attack: 0.002, echo: 0.064 });
    mix.strike({ level: 0.032, hz: 790 + 155 * (n % 4), length: 0.059, attack: 0.0017 });
    mix.strike({ level: 0.024, hz: 392 + 83 * Math.sin(n * 11.2), length: 0.108, attack: 0.003, echo: 0.113 });
    mix.burst({ level: 0.11, hz: 2057, to: 981, length: 0.118, delay: 0.024 + 0.014 * Math.sin(n * 29) });
    mix.burst({ level: 0.115, hz: 633 + 21 * (n % 3), length: 0.102, delay: 0.011, echo: 0.109 });
    mix.strike({ level: 0.031, hz: 1231 + 34 * (n % 5), length: 0.032, delay: 0.017 });
  } else if (pair.includes('tag') || pair.includes('mill')) {
    const fuzz = Number(pair.match(/tag(\d)/)?.[1] ?? 0);
    mix.burst({ level: 0.09, hz: 3186 + 78 * fuzz, to: 1520, length: 0.22, attack: 0.012, echo: 0.074 });
    mix.burst({ level: 0.082, hz: 906, length: 0.096, attack: 0.002, delay: 0.015 });
    mix.burst({ level: 0.057, hz: 4587, to: 3377, length: 0.161, delay: 0.048 + 0.006 * fuzz, attack: 0.023 });
    mix.strike({
      level: 0.011,
      hz: 1032 + 37 * fuzz,
      to: 969,
      length: 0.095,
      attack: 0.003,
      delay: 0.013,
      echo: 0.117,
    });
  } else {
    mix.burst({ level: 0.175, hz: 1575, length: 0.087, attack: 0.002 });
    mix.strike({ level: 0.08, hz: 527, to: 483, length: 0.26, echo: 0.11 });
    mix.strike({ level: 0.037, hz: 2831, length: 0.17, echo: 0.09 });
  }
}
// A soft scatter of sparks above the ringing mailbox bell.
// Place them on the same clock as the shells, also in slow motion.
const bursts = shells.map(([offset, x, , , , , count], i) => ({
  at: c.button + offset,
  pan: Math.max(-0.72, Math.min(0.72, x / 28)),
  size: count / 85,
  tone: 450 + ((i * 59) % 217),
}));
export function compose(mix: Mixer): Score<SoundFrame> {
  const rough = mix.noise({ hz: 510, q: 4.25, filter: 'bandpass' });
  const fine = mix.noise({ hz: 1380, q: 3.5, filter: 'bandpass' });
  const room = mix.noise({ hz: 412, filter: 'lowpass', q: 0.4 });
  room.level(0.016 / effectsGain);
  const body = mix.noise({ hz: 243, q: 2.8, filter: 'bandpass' });
  const modes = [399, 556, 289, 367, 721];
  return ({ time: t, speed: v, surface, rail, pan, distance: d, bracket }, past, dt) => {
    const ring = modes[surface];
    const phase = d / R;
    const flutter = 0.79 + 0.184 * Math.cos(phase) + 0.07 * Math.sin(phase * 3.1) + 0.03 * Math.cos(d * 4.55);
    const grain = 1 + 0.17 * Math.sin(d * 2.17 + 0.8 * Math.sin(phase)) + 0.12 * Math.sin(d * 4.873);
    rough.level(0.094 * v * flutter * grain, 0.013);
    rough.tone(ring * (0.72 + v * 0.44), 0.02);
    fine.level(0.022 * v * flutter, 0.014);
    fine.tone(ring * 2.4 + 260 * v, 0.021);
    body.level(v * (surface === 4 ? 0.082 : 0.064) * (1 + 0.21 * Math.sin(phase)), 0.039);
    body.tone(163 + ring * 0.2 + 0.08 * ring * Math.sin(phase), 0.025);
    rough.pan(pan, 0.06);
    fine.pan(pan, 0.06);
    body.pan(pan, 0.071);
    if (t <= past.time || t - past.time > 0.2) return;
    if (Math.floor(t) !== Math.floor(past.time)) {
      const tick = Math.floor(t) % 2;
      mix.burst({ level: 0.02, hz: 1540 + 600 * tick, attack: 0.002, length: 0.046, echo: 0.141, pan: 0.53 });
      mix.strike({ level: 0.0028, hz: 697 + 205 * tick, attack: 0.004, length: 0.073, echo: 0.122, pan: 0.51 });
    }
    for (const [s, a, b, velocity] of events)
      if (s > past.time && s <= t) {
        impact(mix, a, b, velocity, pan, (Math.min(0.03, dt) * (s - past.time)) / (t - past.time));
      }
    if (t >= c.button)
      for (const b of bursts) {
        if (b.at <= past.time || b.at > t) continue;
        const delay = (Math.min(0.03, dt) * (b.at - past.time)) / (t - past.time);
        mix.burst({
          level: 0.015 * b.size,
          hz: 3190 + b.tone,
          to: 7300,
          q: 0.64,
          attack: 0.013,
          length: 0.46,
          echo: 0.094,
          pan: b.pan,
          delay,
        });
        for (let i = 0; i < 5; i++) {
          const f = 0.5 + 0.5 * Math.sin(b.tone + i * 7.89);
          mix.burst({
            level: 0.006 + 0.022 * f * f,
            hz: 3750 + 3720 * f,
            q: 1.35,
            attack: 0.0007,
            length: 0.028 + 0.035 * f,
            echo: 0.069,
            pan: b.pan + 0.23 * (2 * f - 1),
            delay: delay + 0.013 + 0.037 * i + 0.031 * f,
          });
        }
      }
    // As in Commerce Globe, texture is a function of travel, not frames.
    // The two rolling contacts and the cantilevers give separate impulses.
    if (v > 0.07 && d > past.distance && d - past.distance < 20 && t < c.scale - 0.105) {
      const gap = surface === 4 ? 1.53 : 1.31;
      const old = Math.floor(past.distance / gap),
        now = Math.floor(d / gap);
      for (let j = old + 1; j <= now; j++) {
        // The grain delays each impulse slightly. Avoid a periodic buzz.
        const texture = 0.5 + 0.5 * Math.sin(j * 73.141 + 6.05 * Math.sin(j * 6.8));
        const strength = v * (0.23 + 0.49 * texture + 0.17 * Math.cos(j * 1.22) + 0.046 * Math.sin(j * 3.77));
        const delay = (Math.min(0.026, dt) * (j * gap - past.distance)) / (d - past.distance) + 0.005 * texture;
        mix.burst({
          level: strength * 0.086,
          hz: ring * (1.27 + 0.51 * Math.sin(j * 3.78)),
          q: 1.11,
          attack: 0.004,
          length: 0.102,
          pan,
          delay,
        });
        if (texture > 0.53)
          mix.strike({
            level: strength * 0.007,
            hz: ring * (1.04 + 0.16 * Math.sin(j * 9)),
            length: 0.069,
            pan,
            delay,
          });
      }
    }
    if (bracket !== past.bracket && bracket >= 0 && past.bracket >= 0) {
      mix.burst({ level: 0.145 * v, hz: 863, length: 0.09, attack: 0.001, echo: 0.11, pan });
      mix.strike({ level: 0.018 * v, hz: 265, to: 224, length: 0.107, pan });
    }
    if (t >= c.scale + 0.35 && t <= c.button + 0.02)
      for (const axle of [-6.35, 6.35]) {
        // Sleepers are spaced 9 cm apart. Count crossings, including the rear axle.
        if (Math.floor((rail + axle + 78) / 9) > Math.floor((past.rail + axle + 78) / 9)) {
          mix.burst({ level: 0.124 * v, hz: 751, length: 0.071, attack: 0.002, pan });
          mix.strike({ level: 0.028 * v, hz: 221, length: 0.07, attack: 0.002, pan });
        }
      }
  };
}
export function soundState(tracks: Tracks) {
  const first = new Vector3(),
    second = new Vector3();
  const table: Record<string, Float32Array> = {};
  for (const id of ['poppy', 'tide', 'honey', 'jade']) {
    let travelled = 0;
    const row = (table[id] = new Float32Array(end * samples + 1));
    tracks[id].sample(0, second);
    for (let i = 1; i < row.length; i++) {
      tracks[id].sample(i / samples, first);
      travelled += first.distanceTo(second);
      row[i] = travelled;
      second.copy(first);
    }
  }
  return (t: number): SoundFrame => {
    const id =
      t < c.first
        ? 'poppy'
        : t < c.blue
          ? ''
          : t < c.pan + 0.058
            ? 'tide'
            : t < c.strike
              ? 'honey'
              : t < c.scale + 0.175
                ? 'jade'
                : 'coach';
    const speed = id ? tracks[id].sample(t, first).distanceTo(tracks[id].sample(t - 0.01, second)) / 0.91 : 0;
    const x = id ? first.x : -64 + (67 * (t - c.first)) / (c.blue - c.first);
    const pan = t >= c.bowl && t < c.scale - 0.095 ? (x + 35) * 0.016 : x * 0.002;
    const bracket =
      t >= c.coil && t < c.exit - 0.02
        ? Math.floor(8 * (0.5 + Math.atan2(x - coil.x, coil.z - first.z) / (2 * Math.PI)))
        : -1;
    const distance = table[id]?.[Math.round(t * samples)] ?? 0;
    const airborne =
      (t > c.drum - 0.13 && t < c.bowl) ||
      (t > c.pan - 0.096 && t < c.pan) ||
      (t > c.scale - 0.048 && t < c.scale + 0.055);
    return {
      time: t,
      rail: t < c.scale + 0.175 ? -53.3 : x,
      pan,
      bracket,
      distance,
      speed: airborne ? 0 : Math.min(1, speed),
      surface: t < c.coil ? 1 : t < c.gate ? 3 : t < c.bowl ? 0 : t < c.scale + 0.094 ? 4 : 2,
    };
  };
}
export function foley(button: HTMLButtonElement, tracks: Tracks, quiet: () => boolean) {
  const sound = createSound(button, compose, { volume, room: 0.37, quiet });
  const state = soundState(tracks);
  return (running: boolean, t: number) => sound.update(running, () => state(t));
}
