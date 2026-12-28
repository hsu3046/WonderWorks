// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultState, foils, modes, papers } from '../src/state.ts';
import { metalLight, panorama, rainbowLight, studioLight, wave } from '../src/studio.ts';
import { weddingTemplates } from '../src/templates.ts';
import { rest } from '../src/turn.ts';

const degrees = 180 / Math.PI;
// A mirror turned by an angle shows what is twice as far round; perspective adds a spread across the card.
const across = (yaw, lean) => {
  const seen = [];
  for (let x = -13; x <= 13; x += 2) for (let y = -16; y <= 16; y += 2) seen.push(studioLight(2 * yaw + x, -2 * lean + y));
  return seen;
};
const share = (seen, test) => seen.filter(test).length / seen.length;

test('foil facing you at rest gleams in part and stays darker than the paper elsewhere', () => {
  const seen = across(rest.yaw * degrees, rest.lean * degrees);
  assert.ok(share(seen, light => light < .7) > .5, 'most of the foil must stand out from the paper');
  assert.ok(share(seen, light => light > 1) > .05, 'some of it must catch a lamp');
});

test('no angle turns the whole card into one bright or one dull sheet', () => {
  for (let yaw = -55; yaw <= 55; yaw += 2.5) for (const lean of [-20, -8, 0, 8, 20]) {
    const seen = across(yaw, lean);
    assert.ok(share(seen, light => light > 1) < .7, `too bright at ${yaw}, ${lean}`);
    assert.ok(Math.max(...seen) - Math.min(...seen) > .4, `flat at ${yaw}, ${lean}`);
  }
});

test('the studio has no seam behind the card and no broken values', () => {
  for (const light of [metalLight, rainbowLight]) for (let above = -90; above <= 90; above += 5) {
    for (let around = -180; around < 180; around += 5) assert.ok(light(around, above).every(part => Number.isFinite(part) && part > 0 && part < 4));
  }
  for (let above = -90; above <= 90; above += 5) assert.ok(Math.abs(studioLight(-180, above) - studioLight(180, above)) < 1e-9);
});

test('metal keeps nearly neutral light while holographic foil spreads into colours', () => {
  const spread = parts => (Math.max(...parts) - Math.min(...parts)) / Math.max(...parts), strongest = new Set();
  for (let around = -60; around <= 60; around += 2) {
    assert.ok(spread(metalLight(around, 0)) < .15);
    const parts = rainbowLight(around, 0); strongest.add(parts.indexOf(Math.max(...parts)));
    assert.ok(spread(parts) > .2 && spread(parts) < .6, 'soft colours, neither grey nor neon');
  }
  assert.equal(strongest.size, 3);
});

test('the map is laid out the way Three.js looks directions up', () => {
  const width = 64, height = 32, seen = new Map();
  panorama(width, height, (around, above) => [around, above, 0], (index, colour) => seen.set(index, colour));
  assert.equal(seen.size, width * height);
  for (const [x, y, z] of [[0, 0, 1], [1, 0, .01], [-1, .4, .3], [.2, -.7, -1], [-.3, .9, .5]]) {
    const u = Math.atan2(z, x) / (2 * Math.PI) + .5, v = Math.asin(y / Math.hypot(x, y, z)) / Math.PI + .5;
    const [around, above] = seen.get(Math.min(height - 1, Math.floor(v * height)) * width + Math.min(width - 1, Math.floor(u * width)));
    const turn = Math.abs(((around - Math.atan2(x, z) * degrees + 540) % 360) - 180);
    assert.ok(turn <= 180 / width + 1e-9 && Math.abs(above - (v - .5) * 180) <= 90 / height + 1e-9);
  }
});

test('the ripples in the foil repeat without a seam', () => {
  for (let i = 0; i < 256; i += 7) {
    assert.ok(Math.abs(wave(0, i, 256) - wave(256, i, 256)) < 1e-6 && Math.abs(wave(i, 0, 256) - wave(i, 256, 256)) < 1e-6);
    for (let j = 0; j < 256; j += 7) assert.ok(wave(i, j, 256) >= 0 && wave(i, j, 256) <= 255);
  }
});

test('a new card is Garden vows, and every template starts with half the foil', () => {
  const { template, foil, paper, mode, amount } = defaultState();
  assert.deepEqual({ id: template, foil, paper, mode, amount }, { id: 'wedding-garden', foil: 2, paper: 0, mode: 1, amount: 50 });
  assert.deepEqual(weddingTemplates.map(template => template.amount), [50, 50, 50]);
});
test('the starting card and every template use settings that exist', () => {
  for (const { foil, paper, mode, amount } of [defaultState(), ...weddingTemplates]) {
    assert.ok(foils[foil] && papers[paper] && modes[mode] && amount > 0 && amount <= 100);
  }
});
