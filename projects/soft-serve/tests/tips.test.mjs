// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { controls } from '../../shared/control-labels.js';

test('every tip under the machine has Korean and Japanese words', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const advice = main.match(/function advice\([\s\S]*?\n  }\n/)[0];
  const tips = [...advice.matchAll(/'([A-Z][^']{8,})'/g)].map(found => found[1]);
  assert.ok(tips.length >= 9, `${tips.length} tips found`);
  const translated = new Set(controls.map(([english]) => english));
  assert.deepEqual(tips.filter(text => !translated.has(text)), []);
});
