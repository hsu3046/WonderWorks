// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');

test('every icon asked for is drawn, since a wrong name shows an empty space without an error', () => {
  const drawn = new Set([...page.matchAll(/<symbol id="icon-([\w-]+)"/g)].map(found => found[1]));
  const asked = [...page.matchAll(/href="#icon-([\w-]+)"/g), ...main.matchAll(/label\('[\w-]+', '[^']*', '([\w-]+)'\)/g)].map(found => found[1]);
  assert.ok(asked.includes('card-open') && asked.includes('card-closed') && asked.includes('check'));
  assert.deepEqual(asked.filter(name => !drawn.has(name)), []);
});
test('buttons do not use font arrows and stars, which differ between devices', () => {
  // The brand's ✳ belongs to the wordmark shared with other works.
  const letters = /[\u2190-\u21ff\u2700-\u2732\u2734-\u27bf\u2900-\u297f\u00d7]/u;
  for (const [name, text] of [['index.html', page], ['main.ts', main]]) assert.doesNotMatch(text, letters, name);
});
