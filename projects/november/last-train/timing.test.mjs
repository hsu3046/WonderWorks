// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duration, fadeStart, fadeEnd, tapeBurst } from './timing.ts';

test('the first three tape hits stay aligned with the crash zoom', () => {
  for (const [time, intensity] of [[51.05, .75], [51.30, 1], [51.50, .86]]) {
    assert.equal(tapeBurst(time - fadeStart), intensity);
  }
});

test('the extended burst settles before the clean wrap', () => {
  assert.equal(duration, 53.5);
  assert.equal(fadeEnd, 53.1);
  for (const time of [51.94, 52.52, 53]) assert.ok(tapeBurst(time - fadeStart) >= .8);
  for (let frame = 0; frame <= duration * 60; frame++) {
    const time = frame / 60;
    const intensity = tapeBurst(time - fadeStart);
    assert.ok(intensity >= 0 && intensity <= 1);
    if (time <= fadeStart || time >= fadeEnd) assert.equal(intensity, 0);
  }
});
