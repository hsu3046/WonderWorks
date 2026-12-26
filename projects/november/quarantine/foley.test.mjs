// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { corridorEcho, foley } from './foley.ts';

const energy = (data, from = 0, to = data.length) => data.subarray(from, to).reduce((sum, v) => sum + v * v, 0) / (to - from),
  db = (ratio) => 10 * Math.log10(ratio);
/** How much of the energy is in the difference of neighbouring samples: more for a brighter sound. */
const brightness = (data, from, to) => {
  let sum = 0;
  for (let i = from + 1; i < to; i++) sum += (data[i] - data[i - 1]) ** 2;
  return sum / (to - from) / energy(data, from, to);
};

test('every take is audible, stays in range and ends in silence', () => {
  for (const [name, takes] of Object.entries(foley()))
    for (const data of takes) {
      const peak = data.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
      assert.ok(peak > 0.5 && peak <= 1, `${name} peaks at ${peak}`);
      assert.ok(data.every(Number.isFinite), name);
      assert.ok(Math.abs(data.at(-1)) < 0.01, `${name} clicks at its end`);
    }
});
test('no two takes of a sound are the same', () => {
  for (const [name, takes] of Object.entries(foley())) {
    assert.ok(takes.length > 1, name);
    for (let i = 1; i < takes.length; i++) assert.notDeepEqual(takes[i].slice(0, 400), takes[i - 1].slice(0, 400), name);
  }
});
test('a shot starts with its loudest and brightest moment', () => {
  for (const shot of foley().shot) {
    assert.ok(db(energy(shot, 0, 960) / energy(shot, 9600, 10560)) > 18);
    assert.ok(brightness(shot, 0, 480) > 4 * brightness(shot, 9600, 14400));
  }
});
test('the corridor answers on both sides for more than a second and grows duller', () => {
  const rate = 48000,
    sides = corridorEcho(rate),
    slice = (data, at) => [data, Math.round(at * rate), Math.round((at + 0.1) * rate)];
  assert.notDeepEqual(sides[0].slice(9600, 9700), sides[1].slice(9600, 9700));
  for (const data of sides) {
    assert.ok(data.every(Number.isFinite));
    const fall = db(energy(...slice(data, 0.1)) / energy(...slice(data, 1.1)));
    assert.ok(fall > 25 && fall < 60, `${fall} dB in a second`);
    assert.ok(brightness(...slice(data, 0.1)) > 2 * brightness(...slice(data, 1.1)));
    assert.ok(Math.abs(data.at(-1)) < 1e-5);
  }
});
