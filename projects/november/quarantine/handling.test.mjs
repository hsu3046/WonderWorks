// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gait, handling, scatter } from './handling.ts';

const degrees = (radians) => (radians * 180) / Math.PI,
  rest = { walking: 0, running: 0, sights: 0 };

test('a kick throws the aim up at once and gives it back before long', () => {
  const hand = handling(), way = [];
  assert.equal(hand.shoot(0, 0.5), 0, 'a single shot comes all the way back');
  for (let i = 0; i < 60; i++) { hand.step(1 / 60); way.push(degrees(hand.up)); }
  const top = Math.max(...way);
  assert.ok(top > 1.9 && top < 2.2, `${top}`);
  assert.ok(way.indexOf(top) < 6, 'within a tenth of a second');
  assert.ok(way.every((up) => up > -1e-9), 'without a swing below the aim');
  assert.ok(way[59] < 0.01);
});
test('the kick is the same at any frame rate', () => {
  const at = (rate) => { const hand = handling(); hand.shoot(0, 0.9); for (let i = 0; i < rate / 10; i++) hand.step(1 / rate); return [hand.up, hand.side]; };
  for (const i of [0, 1]) assert.ok(Math.abs(at(30)[i] - at(120)[i]) < 1e-9);
});
test('a quick series climbs and scatters, and a pause cools it', () => {
  const hand = handling(), before = hand.spread(rest);
  let stay = 0;
  for (let i = 0; i < 6; i++) { stay += hand.shoot(0, 0.5); for (let k = 0; k < 13; k++) hand.step(1 / 60); }
  assert.ok(degrees(stay) > 0.6 && degrees(stay) < 2.4, `${degrees(stay)}`);
  assert.ok(hand.spread(rest) > before * 1.7);
  for (let k = 0; k < 90; k++) hand.step(1 / 60);
  assert.ok(hand.spread(rest) < before * 1.05);
});
test('standing still and the sights hold the shots together', () => {
  const hand = handling(),
    wide = (stance) => degrees(hand.spread({ ...rest, ...stance }));
  assert.ok(wide({ running: 1, walking: 1 }) > wide({ walking: 1 }) && wide({ walking: 1 }) > 2 * wide({}));
  assert.ok(wide({ sights: 1, walking: 1 }) < 0.5 * wide({}));
  // A head is 0.105 m wide on each side. Along the sights the whole cone is inside at 24 m.
  assert.ok(Math.tan(hand.spread({ ...rest, sights: 1 })) * 24 < 0.105);
});
test('no shot leaves the cone', () => {
  for (let far = 0; far <= 1; far += 0.25) for (let round = 0; round < 1; round += 0.1) assert.ok(Math.hypot(...scatter(0.02, far, round)) <= 0.02 + 1e-12);
});
test('steps land and lift, quicker at the fast pace, and stop with the player', () => {
  const landings = (speed) => {
    const walk = gait(3.5, 6.4);
    let count = 0, was = 0, falling = false;
    for (let i = 0; i < 60; i++) walk(1 / 60, speed);
    for (let i = 0; i < 240; i++) { const { lift } = walk(1 / 60, speed); if (falling && lift > was) count++; falling = lift < was; was = lift; assert.ok(lift >= 0 && lift <= 1); }
    return count / 4;
  };
  assert.ok(Math.abs(landings(3.5) - 2.5) < 0.3 && Math.abs(landings(6.4) - 3.2) < 0.3);
  const walk = gait(3.5, 6.4);
  for (let i = 0; i < 60; i++) walk(1 / 60, 3.5);
  for (let i = 0; i < 60; i++) walk(1 / 60, 0);
  assert.equal(walk(1 / 60, 0).walking, 0);
});
