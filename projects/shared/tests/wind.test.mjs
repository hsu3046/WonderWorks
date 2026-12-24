// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Wind} from '../runtime/wind.ts';

test('the air needs time to pick up speed and then holds it', () => {
  const wind = new Wind(2, 0);
  wind.speed = 10;
  wind.update(.1);
  assert.ok(wind.now > 2 && wind.now < 4);
  for (let i = 0; i < 200; i++) wind.update(.1);
  assert.ok(Math.abs(wind.now - 10) < .01);
});
test('a change of direction takes the short way round', () => {
  const wind = new Wind(5, .2);
  wind.heading = Math.PI * 2 - .2;
  wind.update(.5);
  assert.ok(wind.uniforms.uWind.value.x > .97, 'swung through the far side');
});
test('gusts stay within the limits that the scenes expect', () => {
  const wind = new Wind(6, 1);
  let low = 9, high = 0;
  for (let i = 0; i < 400; i++) {
    wind.update(.25);
    const g = wind.gust(i % 20, i % 7);
    low = Math.min(low, g);
    high = Math.max(high, g);
  }
  assert.ok(low >= .19 && high <= 1.91, low + ' to ' + high);
  assert.ok(high - low > .5, 'the wind never changes');
});
test('settling skips the wait', () => {
  const wind = new Wind(1, 0);
  wind.speed = 8;
  wind.settle();
  assert.equal(wind.now, 8);
});
