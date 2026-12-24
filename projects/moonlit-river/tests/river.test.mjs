// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {CELL, COLUMNS, LENGTH, ROWS, WIDTH, across, behind, fall, ground, half, middle, sandbar, surface} from '../src/land.ts';
import work from '../work.ts';

const steps = (low, high, by) => Array.from({length: Math.floor((high - low) / by) + 1}, (_, i) => low + i * by);

test('the grid covers the valley with square cells', () => {
  assert.ok(Math.abs(COLUMNS * CELL - LENGTH) < 1e-6);
  assert.ok(Math.abs(ROWS * CELL - WIDTH) < 1e-6);
});
test('the river runs downhill along its whole length', () => {
  // A quiet reach may be level, or a finger's width higher where the water backs up.
  for (const x of steps(-37, 36, 1)) assert.ok(fall(x + 1) < fall(x) + .02, 'climbs at ' + x);
  assert.ok(fall(-37) - fall(37) > 1);
});
test('the channel is deep enough to carry water and its banks keep it in', () => {
  for (const x of steps(-36, 36, 1)) {
    assert.ok(ground(x, middle(x)) < surface(x) - .25, 'too shallow at ' + x);
    assert.ok(ground(x, middle(x) + half(x) + 4) > surface(x) + .5, 'open to the forest at ' + x);
    assert.ok(ground(x, middle(x) - half(x) - behind(x) - 5) > surface(x) + .5, 'open to the near bank at ' + x);
    assert.ok(Math.abs(middle(x)) + half(x) < WIDTH / 2, 'leaves the grid at ' + x);
  }
});
test('the sandbar stands above the water on the near side', () => {
  let dry = 0;
  for (const x of steps(2, 20, 1)) for (const z of steps(-14, -5, .5)) if (sandbar(x, z) > .5) {
    assert.ok(across(x, z) < 0);
    if (ground(x, z) > surface(x)) dry++;
  }
  assert.ok(dry > 60, 'only ' + dry + ' dry places');
});
test('the ground has no cliffs that the mesh would show as steps', () => {
  for (const x of steps(-34, 34, .5)) for (const z of steps(-17, 16, .25))
    assert.ok(Math.abs(ground(x, z + .25) - ground(x, z)) < .62, 'cliff at ' + x + ', ' + z);
});
test('every slider and button the page needs is there, with a name', async () => {
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8'), main = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8');
  for (const [, id] of main.matchAll(/\{id: '(\w+)'/g)) {
    assert.match(page, new RegExp(`<output for="${id}">`));
    assert.match(page, new RegExp(`<input id="${id}" type="range"`));
  }
  for (const id of ['sound', 'pause', 'reset', 'settings-toggle']) assert.match(page, new RegExp(`<button id="${id}" type="button"`));
});
test('the work names its inspiration', () => {
  assert.equal(work.attribution.name, '@sunset_evm');
  assert.equal(new URL(work.attribution.url).protocol, 'https:');
});
