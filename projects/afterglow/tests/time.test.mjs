// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {frameAt, frameTime, timecode, lastFrame} from '../src/time.ts';

test('Each of the 960 frames can be addressed even at millisecond precision', () => {
  assert.equal(lastFrame, 959);
  for (let i = 0; i <= lastFrame; i++) {
    assert.equal(frameAt(Math.round(frameTime(i) * 1000) / 1000), i);
  }
  assert.equal(frameAt(14), 336);
});
test('Frame stepping and time labels stay within the film', () => {
  assert.equal(frameTime(-1), 0);
  assert.equal(frameAt(40), lastFrame);
  assert.ok(frameTime(960) < 40);
  assert.equal(timecode(-1), '00:00');
  assert.equal(timecode(39.99), '00:39');
  assert.equal(timecode(40), '00:40');
});
