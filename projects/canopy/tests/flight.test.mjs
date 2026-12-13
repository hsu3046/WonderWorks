// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { duration, flight } from '../src/flight.ts';

test('camera and shoulders pass through the measured positions', () => {
  for (const [time, x, y, sx, sy] of [
    [0, 653, 351, 486, 378],
    [6, 421, 448, 535, 326],
    [12, 554, 184, 550, 395],
  ]) {
    const pose = flight(time);
    assert.deepEqual(
      [pose.x, pose.y, pose.sx, pose.sy].map((v) => v * 1024),
      [x, y, sx, sy],
    );
  }
});

test('loop joins with continuous position and velocity, including wrist delay', () => {
  assert.deepEqual(flight(duration), flight(0));
  const e = 0.0001;
  for (const key of Object.keys(flight(0))) {
    assert.ok(Math.abs(flight(-0.16)[key] - flight(duration - 0.16)[key]) < 1e-10);
    const left = (flight(0)[key] - flight(duration - e)[key]) / e;
    const right = (flight(e)[key] - flight(0)[key]) / e;
    assert.ok(Math.abs(left - right) < 0.0001, key);
  }
});

test('glides separate the two wingbeat sequences', () => {
  for (const time of [0, 1, 6, 7, 8, 9, 15, 16, 17]) assert.equal(Math.abs(flight(time).stroke), 0);
  for (const start of [2, 10]) {
    const samples = Array.from({ length: 60 }, (_, i) => flight(start + i / 30).stroke);
    assert.ok(Math.min(...samples) < -0.98 && Math.max(...samples) > 0.98);
  }
});
