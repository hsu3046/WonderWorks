// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readTracks, contact } from '../src/track.ts';
import { filmTime, frameStep } from '../src/clock.ts';
import { cue, domino, pendulum } from '../src/cues.ts';
import { arrange, letterPeak } from '../src/soundtrack.ts';
import { clips } from '../src/sampler.ts';
const data = readFileSync(new URL('../public/motion.bin', import.meta.url));
const peak = letterPeak(readTracks(new Float32Array(data.buffer, data.byteOffset, data.length / 4)));
const speeds = [0, 1, 0.5, 0.25, 0.1];
test('The five recorded effect tracks are present and contain the complete edits', () => {
  for (const [clip, file] of Object.entries(clips)) {
    const data = readFileSync(new URL('../public/sound/' + file, import.meta.url));
    if (clip === 'express') {
      assert.ok(data.length > 900000 && data.toString('ascii', 0, 3) === 'ID3');
      continue;
    }
    assert.equal(data.toString('ascii', 8, 12), 'WAVE');
    const pcm = data.indexOf('data');
    assert.ok(pcm > 0);
    const duration = data.readUInt32LE(pcm + 4) / data.readUInt32LE(28);
    for (const rate of speeds) {
      const voices = arrange(rate, peak).voices.filter(v => v.clip === clip);
      assert.ok(voices.length > 0);
      for (const v of voices) assert.ok(v.from + v.length * v.rate <= duration + 0.00001, file + ' overrun');
    }
  }
});

test('Every domino, pendulum and hanging tag uses the actual attack on its contact at all speeds', () => {
  for (const speed of speeds) {
    const t = s => (speed ? s / speed : filmTime(s));
    const { voices, duration, levels } = arrange(speed, peak);
    const onsets = (name, sequence, starts) => {
      const events = voices.filter(v => v.clip === name);
      for (const [i, hit] of sequence.entries())
        assert.ok(
          events.some(v => Math.abs(v.at + (starts[i % starts.length] - v.from) / v.rate - t(hit)) < 1e-6),
          name + ' missed ' + i,
        );
    };
    onsets('domino', domino, [2.622]);
    onsets('steel', [cue.drum], [2.333]);
    onsets('steel', pendulum, [0.881, 1.243, 2.333]);
    onsets(
      'letter',
      Array.from({ length: 5 }, (_, i) => contact('coach', 'tag' + i)),
      [0.574, 0.963, 1.291],
    );
    onsets('letter', [cue.button], [2.025]);
    assert.equal(voices.filter(v => v.clip === 'domino').length, domino.length);
    assert.ok(levels.every(([t, v], i) => v > 0 && v <= 1 && (!i || t > levels[i - 1][0])));
    for (const v of voices) {
      assert.ok(v.length > v.attack + v.release && v.at + v.length <= duration + 1e-6 && v.from >= 0 && v.at >= 0);
      assert.ok(Number.isFinite(v.gain) && Math.abs(v.pan) <= 1);
      if (v.clip === 'rolling') assert.ok(v.at >= t(cue.bowl) || v.at + v.length <= t(cue.drum - 0.12));
    }
  }
});

test('Music stays in its natural register, ends on the card apex and never runs across the loop', () => {
  for (const speed of speeds) {
    const take = arrange(speed, peak);
    const lines = take.voices.filter(v => v.clip === 'express');
    const last = lines.at(-1);
    const accent = last.at + (43.5426 - last.from) / last.rate;
    assert.ok(Math.abs(accent - (speed ? peak / speed : filmTime(peak))) < 1 / 60);
    assert.ok(accent > last.at && accent < last.at + last.length);
    assert.equal(lines[0].at, 0);
    for (const [i, l] of lines.entries()) {
      assert.ok(l.rate > 0.94 && l.rate < 1.06 && l.from + l.length * l.rate <= 46.00001);
      if (i) assert.ok(Math.abs(lines[i - 1].at + lines[i - 1].length - l.at) < 1e-6);
    }
  }
});

test('An audible run recovers from missed zoom frames without replaying the last notes', () => {
  let elapsed = 1,
    audio = 1;
  for (const dt of [0.01, 0.21, 0.11, 0.25, ...Array(30).fill(1 / 60)]) {
    audio += dt;
    const step = frameStep(dt, elapsed, audio);
    assert.ok(step >= 0);
    elapsed += step;
    assert.ok(Math.abs(audio - elapsed) <= 0.0350001);
  }
  assert.ok(Math.abs(audio - elapsed) < 0.013);
  assert.equal(frameStep(1 / 60, 1, 1.021), 1 / 60);
  assert.equal(frameStep(0.01, 1, 0.86), 0);
  assert.equal(frameStep(0.21, 1), 0.09);
  assert.equal(frameStep(0.6, 1, 1.6), 0.09);
  assert.equal(frameStep(0, 1, 1.3), 0);
  assert.equal(frameStep(0.01, 1, 6), 0.01);
});
