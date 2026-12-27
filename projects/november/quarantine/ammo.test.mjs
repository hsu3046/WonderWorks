// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { luck, MAGAZINE, MOST, ready, rounds, SLIDE } from './ammo.ts';

const change = (gun, dt = 1 / 60) => {
  const moments = [];
  let time = 0;
  while (gun.changing) {
    moments.push(...gun.step(dt));
    time += dt;
    assert.ok(time < 3);
  }
  return { moments, time };
};

test('a fight starts with three magazines of seventeen', () => {
  const gun = rounds();
  assert.deepEqual([gun.loaded, gun.spare, gun.left], [17, 34, 51]);
});
test('the pistol stops with an open slide after the last round and fires again with a new magazine', () => {
  const gun = rounds();
  for (let i = 0; i < MAGAZINE; i++) assert.equal(gun.fire(), true);
  assert.ok(gun.open && !gun.fire() && gun.loaded === 0);
  assert.equal(gun.change(), true);
  assert.equal(gun.fire(), false, 'not while the magazine is out');
  const { moments, time } = change(gun);
  assert.deepEqual(moments, ['out', 'clatter', 'in', 'pull', 'slide']);
  assert.ok(Math.abs(time - ready(true)) < 0.03 && ready(true) > SLIDE);
  assert.ok(!gun.open && gun.loaded === 17 && gun.spare === 17 && gun.fire());
});
test('a change before the pistol is empty is quicker and loses no round', () => {
  const gun = rounds();
  assert.equal(gun.change(), false, 'a full pistol needs none');
  for (let i = 0; i < 5; i++) gun.fire();
  assert.equal(gun.change(), true);
  assert.equal(gun.change(), false, 'one at a time');
  const { moments, time } = change(gun, 1 / 30);
  assert.deepEqual(moments, ['out', 'clatter', 'in']);
  assert.ok(Math.abs(time - ready(false)) < 0.05);
  assert.deepEqual([gun.loaded, gun.spare], [17, 29]);
});
test('one long frame leaves nothing out', () => {
  const gun = rounds();
  while (gun.fire());
  gun.change();
  assert.deepEqual(gun.step(5), ['out', 'clatter', 'in', 'pull', 'slide']);
  assert.ok(!gun.changing && gun.loaded === 17);
});
test('the falling magazine follows the game clock, even across a pause or restart', () => {
  const gun = rounds();
  gun.fire();
  gun.change();
  assert.deepEqual(gun.step(0.4), ['out']);
  assert.deepEqual(gun.step(0), []);
  assert.deepEqual(gun.step(0.28), ['clatter']);
  assert.deepEqual(gun.step(0.1), []);
  gun.reset();
  gun.fire();
  gun.change();
  gun.step(0.3);
  gun.reset();
  assert.deepEqual(gun.step(1), []);
});
test('the last rounds go in even when they do not fill the magazine', () => {
  const gun = rounds();
  for (let i = 0; i < 3; i++) gun.fire();
  gun.change();
  change(gun);
  while (gun.left) if (!gun.fire()) {
    assert.equal(gun.change(), true);
    change(gun);
  }
  assert.equal(gun.change(), false, 'nothing is left to put in');
  assert.equal(gun.take(), true);
  assert.equal(gun.change(), true);
});
test('there is an end to what a player can carry', () => {
  const gun = rounds();
  while (gun.take());
  assert.equal(gun.spare, MOST);
  gun.reset();
  assert.equal(gun.left, 51);
});
test('the fewer rounds are left the sooner a magazine turns up', () => {
  assert.ok(luck(0) < 0.5, 'never a promise');
  for (let left = 0; left < 200; left++) assert.ok(luck(left + 1) <= luck(left) && luck(left) >= 0.04);
  // What a player lives on in the long run, for so many shots at everybody who falls.
  const reserve = (shots) => {
    let left = 51;
    for (let i = 0; i < 400; i++) left += luck(left) * MAGAZINE - shots;
    return left;
  };
  assert.ok(reserve(2) > 33 && reserve(2) < 43, `${reserve(2)} rounds for a good shot`);
  assert.ok(reserve(4) > 20 && reserve(4) < 32, `${reserve(4)} rounds for a poor one`);
});
