// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {CELL, CELLS, EAST, HILL, Land, NORTH, SOUTH, WEST, smooth, unpack} from '../src/land.ts';
import work from '../work.ts';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const file = await readFile(new URL('../public/assets/land.bin', import.meta.url));
const land = new Land(unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)));
/** The ordinary height of the fog, in metres. */
const LEVEL = Number((await read('src/fog.ts')).match(/^ {2}level = (\d+);/m)[1]);

test('the map covers the glen with square cells', () => {
  assert.equal(land.heights.length, CELLS * CELLS);
  assert.equal(EAST - WEST, CELLS * CELL);
  assert.equal(SOUTH - NORTH, CELLS * CELL);
  assert.throws(() => unpack(new ArrayBuffer(8)), /heights/);
});
test('the drawn land passes through the heights in the file', () => {
  for (const [i, j] of [[3, 3], [512, 800], [700, 640], [1000, 90]])
    assert.ok(Math.abs(land.map(WEST + (i + .5) * CELL, NORTH + (j + .5) * CELL) - land.heights[j * CELLS + i]) < 1e-3);
});
test('the visitor stands above the fog and the glen below holds it', () => {
  assert.ok(land.ground(HILL.x, HILL.z + 12) > LEVEL + 8, 'the hilltop drowns');
  let under = 0;
  for (const height of land.heights) if (height < LEVEL - 3) under++;
  const share = under / land.heights.length;
  assert.ok(share > .08 && share < .6, 'fog would cover ' + share);
});
test('real mountains stand round the glen', () => {
  const heights = [...land.heights];
  assert.ok(heights.every(Number.isFinite));
  assert.ok(Math.max(...heights.filter((_, i) => i % 97 === 0)) > 250, 'the mountains are gone');
});
test('every viewpoint is above the ground and looks at a place on the map', async () => {
  const view = await read('src/view.ts'), number = String.raw`(-?[\d.]+)`;
  const places = [...view.matchAll(new RegExp(`name: '([^']+)', at: \\[${number}, ${number}, ${number}\\], to: \\[${number}, ${number}, ${number}\\]`, 'g'))];
  assert.equal(places.length, 4);
  for (const [, name, ...rest] of places) {
    const [x, y, z, a, , c] = rest.map(Number);
    assert.ok(y > land.ground(x, z) + 1.5, name + ' is under the ground');
    assert.ok(a > WEST && a < EAST && c > NORTH && c < SOUTH, name + ' looks off the map');
  }
});
test('hummocks fade out before the coarse rings of ground begin', () => {
  for (const far of [120, 300, 700]) assert.equal(land.ground(HILL.x, HILL.z - far), land.map(HILL.x, HILL.z - far));
  assert.equal(smooth(0, 1, .5), .5);
});
test('every slider and button the page needs is there, with a name', async () => {
  const page = await read('index.html'), main = await read('src/main.ts'), ids = [...main.matchAll(/\{id: '(\w+)'/g)].map(([, id]) => id);
  assert.equal(ids.length, 5);
  for (const id of ids) {
    assert.match(page, new RegExp(`<label for="${id}">`));
    assert.match(page, new RegExp(`<output for="${id}">`));
    assert.match(page, new RegExp(`<input id="${id}" type="range"`));
  }
  for (const id of ['sound', 'pause', 'reset', 'settings-toggle']) assert.match(page, new RegExp(`<button id="${id}" type="button"`));
});
test('the work names its inspiration', () => {
  assert.equal(work.attribution.name, '@sunset_evm');
  assert.equal(new URL(work.attribution.url).protocol, 'https:');
});
