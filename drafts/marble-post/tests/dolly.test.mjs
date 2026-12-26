// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Dolly } from '../src/dolly.ts';

function zoom(radius = 40) {
  const z = new Dolly(3.78, 1660);
  z.reset(radius);
  return z;
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b);
test('Zoom reaches the same time samples at 30, 60, 90, 120 and 240 Hz without overshoot', () => {
  for (const ratio of [0.84, 1.19]) {
    let reference;
    for (const fps of [30, 60, 90, 120, 240]) {
      const z = zoom();
      z.request(40 * ratio);
      const samples = [];
      let radius = 40;
      for (let frame = 1; frame <= fps; ++frame) {
        const next = z.advance(1 / fps);
        assert.ok((next - radius) * (ratio - 1) >= 0);
        assert.ok(Math.abs(next / radius - 1) < 0.068);
        if (frame % (fps / 10) === 0) samples.push(next);
        radius = next;
      }
      reference ??= samples;
      samples.forEach((s, i) => near(s, reference[i]));
      near(z.distance, 40 * ratio);
      assert.ok(!z.moving);
    }
  }
});
test('Input batches accumulate, reversal releases momentum and the limit does not store a debt', () => {
  const z = zoom();
  for (let i = 0; i < 5; ++i) z.request(z.distance * 0.96);
  near(z.advance(0, true), 40 * 0.96 ** 5);
  z.request(21);
  const close = z.advance(0.06);
  z.request(close * 1.03);
  assert.ok(z.advance(1 / 120) > close);
  near(z.advance(1), close * 1.03);
  for (const [input, stop] of [
    [9000, 1660],
    [0.4, 3.78],
  ]) {
    for (let i = 0; i < 6; ++i) z.request(input);
    near(z.advance(1), stop);
    z.request(40);
    near(z.advance(1), 40);
  }
});
test('Cuts cancel queued zoom, and reduced motion completes immediately', () => {
  const z = zoom();
  z.request(70);
  z.advance(0.05);
  z.reset(184);
  for (const r of [0, -2, NaN, Infinity]) z.request(r);
  near(z.advance(0.1), 184);
  z.request(80);
  near(z.advance(0, true), 80);
  assert.ok(!z.moving);
});
