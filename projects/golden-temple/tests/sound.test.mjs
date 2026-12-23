// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {L} from '../src/layout.js';
import {toShore} from '../src/sound.ts';

test('the pond is loudest over the water and fades with distance from its shore', () => {
  const {outline} = L.pond, at = (x, z) => toShore(outline, x, z);
  assert.equal(at(10, 20), 0);
  assert.ok(at(10, 5) > 0 && at(10, 5) < 4);
  assert.ok(at(...[0, 2].map(i => L.hall.center[i])) > at(10, 5));
  // The far side of the closing edge counts too.
  assert.ok(Math.abs(at(-34, 9) - 8.2) < 1.5);
});
