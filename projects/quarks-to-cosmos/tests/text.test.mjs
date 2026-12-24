// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import test from 'node:test';
import {LABELS, LEDGE, LEND, LMAX, LMIN, LTOP, STAGES} from '../src/text.js';
import {REFS, fmt, pick, sizeText} from '../src/refs.js';

const root = new URL('../', import.meta.url), read = file => readFileSync(new URL(file, root), 'utf8');
const LY = 9.4607305e15;

test('stops run from the largest to the smallest view', () => {
  assert.equal(new Set(STAGES.map(s => s.id)).size, STAGES.length);
  STAGES.forEach((s, i) => {
    assert.ok(s.L >= LMIN && s.L <= LTOP && s.L <= s.from, s.id);
    if (i) assert.ok(s.L < STAGES[i - 1].L && s.from <= STAGES[i - 1].L, s.id + ' starts after the stop before it');
  });
  assert.equal(STAGES.find(s => s.id === 'earth').L, LMAX);
  assert.ok(LMIN < LEND && LEND < LMAX && LMAX < LEDGE && LEDGE < LTOP);
});

test('every name fades in before it fades out', () => {
  for (const [scene, , text, from, to] of LABELS) assert.ok(text.trim() && from > to, scene + ' ' + text);
  assert.equal(LABELS.filter(l => l[2] === 'gate').length, 1, 'main.js finds the gate by this name');
});

test('the page and its scenes are in English', () => {
  const files = ['index.html', ...readdirSync(new URL('src/', root)).filter(f => /\.(js|css)$/.test(f)).map(f => 'src/' + f)];
  for (const file of files) assert.doesNotMatch(read(file), /\p{Script=Hangul}/u, file);
  assert.match(read('index.html'), /<html lang="en">/);
});

test('the stops the page names first match the scene text', () => {
  const html = read('index.html'), used = [...read('src/main.js').matchAll(/\$\('(\w+)'\)/g)].map(m => m[1]);
  for (const id of new Set(used)) assert.ok(html.includes(`id="${id}"`), id);
});

test('lengths use the unit people use for that size', () => {
  const cases = [
    [1.9e7, '19,000 km'], [3.844e8, '384,400 km'], [2.58e13, '25.8 billion km'], [1.4e9, '1.4 million km'],
    [LY, '1 light-year'], [4.2 * LY, '4.2 light-years'], [2.5e6 * LY, '2.5 million light-years'], [9.3e10 * LY, '93 billion light-years'],
    [500, '500 m'], [.0856, '8.56 cm'], [7.75e-4, '775 µm'], [4.8e-8, '48 nm'], [8.4e-16, '0.84 fm'],
  ];
  for (const [metres, text] of cases) assert.equal(sizeText(metres), text);
  assert.deepEqual(fmt(.99995e6 * 1e3), ['1 million', 'km'], 'rounding moves to the next unit');
});

test('a familiar object fits beside most views', () => {
  assert.ok(REFS.every(r => r[0] > 0 && r[1] && r[2] > 0));
  const shown = pick(10 ** 7.28 / 800, 180);
  assert.equal(shown[1], 'Moon');
  assert.equal(pick(1e-19, 180), null, 'nothing familiar is that small');
});
