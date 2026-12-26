// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { plan } from './waves.ts';

const changed = (wave, usual) => ['count', 'speed', 'hits', 'both', 'rooms'].filter((key) => wave[key] !== usual[key]);

test('each wave of a round raises one thing, and the last one brings a crowd that hurries', () => {
  for (const round of [0, 1, 2, 3]) {
    const [usual, more, ambush, faster, tougher, all] = [1, 2, 3, 4, 5, 6].map((i) => plan(round * 6 + i));
    assert.deepEqual(changed(more, usual), ['count']);
    assert.ok(more.count >= usual.count + 3);
    assert.deepEqual(changed(ambush, usual), ['rooms']);
    if (round < 3) assert.deepEqual(changed(faster, usual), ['speed']);
    assert.ok(faster.speed > usual.speed * 1.4);
    assert.deepEqual(changed(tougher, usual), ['hits']);
    assert.deepEqual(changed(all, usual), ['count', 'speed', 'both', 'rooms']);
  }
});
test('the first wave is the easiest and every round starts higher than the one before', () => {
  const first = plan(1);
  assert.deepEqual([first.count, first.hits, first.both], [4, 2, false]);
  for (let wave = 1; wave <= 40; wave++) {
    const now = plan(wave), later = plan(wave + 6);
    for (const key of ['count', 'speed', 'hits', 'rooms']) assert.ok(later[key] >= now[key], `${key} of wave ${wave + 6}`);
    assert.ok(now.count >= first.count && now.speed >= first.speed && now.hits >= first.hits);
  }
});
test('no wave overfills the corridor or outruns the player', () => {
  for (const wave of [17, 30, 95, 500]) {
    const { count, speed, hits } = plan(wave);
    assert.ok(count <= 18 && speed <= 2.4 && hits <= 6);
  }
});
test('the first round is the one that was agreed on', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((wave) => plan(wave).count), [4, 7, 4, 4, 4, 8]);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((wave) => plan(wave).hits), [2, 2, 2, 2, 3, 2]);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((wave) => plan(wave).rooms > 0), [false, false, true, false, false, true]);
});
test('the screen says how many shots a body takes and what a new round brings', () => {
  for (const wave of [7, 13, 19, 25]) {
    const now = plan(wave), before = plan(wave - 6);
    assert.ok(now.count > before.count && now.speed > before.speed);
    assert.equal(/tougher/.test(now.note), now.hits > before.hits);
  }
  for (const wave of [5, 11, 17]) assert.match(plan(wave).note, new RegExp('^' + plan(wave).hits + ' shots'));
});
