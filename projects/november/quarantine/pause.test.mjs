// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { controls } from '../../shared/control-labels.js';
import { KEYS, TOUCHES } from './pause.ts';

test('every key and gesture on the start screen has Korean and Japanese words', () => {
  const translated = new Set(controls.map(([english]) => english));
  // The names on the keys stay as they are.
  const caps = /^(Shift|Esc|[A-Z0-9]( [A-Z0-9])*)$/;
  const missing = [...KEYS, ...TOUCHES].flat().filter((word) => !caps.test(word) && !translated.has(word));
  assert.deepEqual(missing, []);
});
