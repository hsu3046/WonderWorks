// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Edits of the six original Higgsfield recordings. Music edits use bar boundaries
// just before the beat. The samples below are offsets into the delivered WAVs in seconds.
import { cue as c, domino, pendulum } from './cues.ts';
import { filmLength, filmTime } from './clock.ts';
import { end, contact, samples, type Tracks } from './track.ts';
import { Vector3 } from 'three';
import type { Clip, Take, Voice } from './sampler.ts';

export function letterPeak(tracks: Tracks) {
  const p = new Vector3();
  let peak = c.button,
    y = 0;
  for (let i = 0; i <= samples * 0.35; i++) {
    const t = c.button + i / samples;
    const height = tracks.letter.sample(t, p).y;
    if (height > y) {
      peak = t;
      y = height;
    }
  }
  return peak;
}

export function arrange(rate: number, peak: number): Take {
  const at = (t: number) => (rate ? t / rate : filmTime(t));
  const duration = rate ? end / rate : filmLength;
  const voices: Voice[] = [];
  // At the automatic setting the complete 46 s recording plays at
  // unity rate. For other speeds insert or omit whole musical phrases.
  // The last pluck always marks the high point of the delivered card.
  const bar = 240 / ((176 * 49742) / 44100);
  // The original 32-bar cue has a four-bar reprise as the train launches.
  // Its measured closing attack is 20 ms into bar 37. Keep the phrasing
  // and the small attacks at each edit when stretching the running time.
  const last = 36 * bar + 0.02;
  const cuts: [number, number][] = [];
  let join = 0;
  if (rate === 1) {
    cuts.push([0, 4]);
    join = 20;
  }
  if (rate === 0.5) cuts.push([0, 2]);
  if (rate === 0.25) cuts.push([0, 24], [8, 24]);
  if (rate === 0.1) cuts.push([0, 32], [8, 32], [0, 32], [8, 32], [0, 20], [8, 24]);
  const extra = cuts.reduce((total, [a, b]) => total + b - a, -join);
  const tempo = rate ? (last + extra * bar) / at(peak) : 1;
  let time = 0;
  function song(from: number, until: number, final = false) {
    const length = Math.min(duration - time, (until - from) / tempo);
    voices.push({
      clip: 'express',
      at: time,
      from,
      length,
      rate: tempo,
      gain: 0.254,
      pan: 0,
      attack: 0.012,
      release: final ? 0.22 : 0.01,
    });
    time += length;
  }
  for (const [a, b] of cuts) song(a * bar, b * bar);
  song(join * bar, filmLength, true);

  // Short pieces are cut just before the transient. Trigger the onset,
  // not the start of the recorded room tone, at the simulated impact.
  function strike(clip: Clip, t: number, onset: number, len: number, gain: number, pitch: number, pan: number) {
    const lead = Math.min(0.006, onset);
    voices.push({
      clip,
      at: at(t) - lead / pitch,
      from: onset - lead,
      length: (len + lead) / pitch,
      rate: pitch,
      gain,
      pan,
      attack: 0.002,
      release: Math.min(0.046, len * 0.24),
    });
  }
  domino.forEach((t, i) => {
    const pitch = 1 + 0.106 * Math.sin(i * 11.14) - 0.047 * Math.cos(i * 3.5);
    strike(
      'domino',
      t,
      2.622,
      0.162,
      i === 0 || i === domino.length - 1 ? 0.29 : 0.225,
      pitch,
      -0.26 + (0.49 * i) / (domino.length - 1),
    );
  });
  const steel = [0.881, 1.243, 2.333];
  pendulum.forEach((t, i) =>
    strike('steel', t, steel[i % 3], 0.246, rate === 1 ? 0.131 : 0.22, 1.025 - 0.036 * i, 0.14 - i * 0.07),
  );
  strike('steel', c.pan, 1.243, 0.294, 0.22, 0.64, 0.23);
  strike('steel', c.gate, 2.333, 0.24, 0.17, 0.69, 0.15);
  // The heavier red lid has a lower, shorter attack than the enamel funnel.
  strike('steel', c.drum, 2.333, 0.169, 0.317, 0.794, -0.125);
  strike('steel', c.rim, 0.881, 0.29, 0.174, 0.74, -0.21);
  strike('steel', c.scale, 1.243, 0.311, 0.234, 0.55, -0.16);
  strike('letter', c.vane, 0.574, 0.256, 1.96, 0.89, -0.2);
  for (let i = 0; i < 5; i++) {
    const t = contact('tag' + i, 'coach');
    strike('letter', t, [0.574, 0.963, 1.291][i % 3], 0.211, 1.91, 0.89 + 0.05 * i, -0.11 + 0.06 * i);
  }
  strike('letter', c.button, 2.025, 0.47, 0.38, 1, 0.24);

  // Alternate two lengths of rolling noise and crossfade their ends.
  // Avoid rolling beds over the airborne jump or the open spout.
  function roll(clip: 'rolling' | 'train', a: number, b: number, gain: number, pan: number, speed: number) {
    const start = at(a),
      stop = at(b);
    let t = start,
      i = 0;
    while (t < stop - 0.055) {
      const [from, span] =
        clip === 'train'
          ? i % 2
            ? [0.53, 2.08]
            : [0.19, 2.32]
          : i % 3 === 1
            ? [2.69, 1.17]
            : i % 3 === 2
              ? [0.558, 1.27]
              : [0.291, 1.648];
      const pitch = speed * (1 - 0.125 * Math.cos(i * 1.74));
      const length = Math.min(stop - t, span / pitch);
      const fade = Math.min(0.141, length * 0.35);
      voices.push({
        clip,
        at: t,
        from,
        length,
        rate: pitch,
        gain: gain * (1 - 0.14 * Math.sin(1.9 * i)),
        pan,
        attack: fade,
        release: fade,
      });
      if (t + length >= stop - 0.001) break;
      t += length - fade;
      i++;
    }
  }
  roll('rolling', 0.073, c.first, 0.341, -0.18, 1.24);
  roll('rolling', c.coil, c.exit, 0.223, 0.16, 1.21);
  roll('rolling', c.gate + 0.087, c.strike, 0.347, -0.07, 1.32);
  roll('rolling', c.green + 0.085, c.bend, 0.233, -0.11, 0.95);
  roll('rolling', c.bend, c.drum - 0.128, 0.274, -0.16, 1.04);
  roll('rolling', c.bowl, c.scale - 0.12, 0.122, -0.086, 1.38);
  roll('train', c.scale + 0.44, c.button, 0.977, 0.061, 1.084);
  const levels: [number, number][] = [[0, 1]];
  function dip(a: number, b: number, level: number) {
    const x = at(a),
      y = at(b);
    levels.push([x - 0.161, 1], [x - 0.013, level], [y, level], [y + 0.225, 1]);
  }
  dip(c.blue, c.coil, 0.68);
  dip(c.pan, c.gate, 0.77);
  dip(c.strike, c.green + 0.038, 0.58);
  dip(c.drum, c.rim, 0.7);
  dip(c.scale, c.scale + 0.14, 0.73);
  levels.push([duration, 1]);
  return { voices: voices.sort((a, b) => a.at - b.at), levels, duration };
}
