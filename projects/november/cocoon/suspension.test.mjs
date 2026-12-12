// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bundles, period, phaseAt, stressAt, suspend } from './suspension.ts';

test('all nine webs hold, tear in stages and release the weight', () => {
  const timings = new Set();
  for (let i = 0; i < 9; i++) {
    const web = suspend(i * 1.71);
    assert.equal(web.tears.length, bundles);
    assert.ok(web.first > 0 && web.first < web.release && web.release < 1.5);
    assert.ok(new Set(web.tears).size >= 4);
    assert.deepEqual(web.pose(-1), { x: 0, y: 0, angle: 0 });
    assert.ok(Math.abs(web.pose(web.first).y) < .08);
    assert.ok(web.pose(web.release + 1).y < -3);
    assert.deepEqual(web.pose(1.7), suspend(i * 1.71).pose(1.7));
    timings.add(web.release);
  }
  assert.ok(timings.size > 4);
});

test('a tap advances only the current release and rejoins the 26 second loop', () => {
  for (const at of [3, 7.9, 8, 12, 16, 17.4]) {
    const phase = seconds => phaseAt((at + seconds) % period, seconds, at);
    assert.ok(phase(1) >= stressAt);
    assert.ok(phase(3) >= stressAt + 2);
    assert.equal(phase(period - at), 0);
    assert.ok(Math.abs(phase(period + 1) - (at + 1)) < 1e-10);
    assert.equal(phaseAt(at, Infinity, 0), at);
  }
});
