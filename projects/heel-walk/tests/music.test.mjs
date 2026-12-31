// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {BEAT} from '../src/gait.ts';
import {behind, fitting, lean, SONG} from '../src/music.ts';

const off = (value, unit) => Math.abs(value - Math.round(value / unit) * unit);
test('the song repeats in whole bars', () => assert.ok(off(SONG, 4 * BEAT) < 1e-9));
test('wherever the song is asked to start, it fits the walk', () => {
  for (const speed of [1, .5, .25]) for (let i = 0; i < 200; i++) {
    const heard = i * .911, t = i * 1.373 % 9.5, place = fitting(heard, t, speed);
    assert.ok(off(place * speed - t, speed === 1 ? 4 * BEAT : BEAT) < 1e-9, `${speed}× at ${t} s`);
    assert.ok(Math.abs(behind(place, t, speed)) < 1e-9);
    assert.ok(Math.abs(place - heard) <= 2 * BEAT / Math.min(1, speed * 2) + 1e-9, `the song jumps by ${place - heard} s`);
  }
});
test('a walk that lags catches up, and nobody can see it hurry', () => {
  for (const speed of [1, .5, .25]) for (const start of [-.05, .05]) {
    // The clock of the page runs one percent slow and drops a frame now and then.
    let t = start, song = 0;
    for (let i = 0; i < 1200; i++) {
      const dt = i % 97 ? 1 / 60 : 1 / 15; song += dt;
      const seen = Math.min(.05, dt * .99), add = lean(behind(song, t, speed), seen, speed);
      assert.ok(Math.abs(add) <= seen * speed / 12 + 1e-12);
      t += seen * speed + add;
      if (i > 400) assert.ok(Math.abs(behind(song, t, speed)) < .03, `${speed}×: ${behind(song, t, speed)} s off the beat`);
    }
  }
});
