// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Challenge, clock } from './challenge.ts';
import { advance, spawn } from './physics.ts';
import { land, flips, keys, press } from './tricks.ts';

const hands = { steer: 0, brake: false, push: false };

test('120 active seconds, frozen during a pause and closed to scoring after time', () => {
  const run = new Challenge(), rider = spawn();
  assert.equal(clock(run.remaining), '2:00');
  run.update(rider, 0);
  assert.equal(run.remaining, 120);
  for (let frame = 0; frame < 119 * 60; frame++) run.update(rider, 1 / 60);
  assert.equal(clock(run.remaining), '0:01');
  assert.ok(!run.ended);
  run.update(rider, 1);
  assert.equal(clock(run.remaining), '0:00');
  assert.ok(run.ended && !run.cleared);
  rider.rings = 1;
  assert.equal(run.update(rider, 1), 0);
});

test('all mission pairs clear the round, bonuses apply once and the third stays available', () => {
  for (const missed of ['rings', 'score', 'landedFlips']) {
    const b = { ...spawn(), rings: 1, score: 1200, landedFlips: 2 };
    const restore = b[missed];
    b[missed] = 0;
    const run = new Challenge();
    assert.equal(run.update(b, 1), 200);
    assert.ok(run.cleared && !run.ended);
    assert.equal(run.update(b, 1), 0);
    if (missed === 'score') b.score += restore;
    else b[missed] = restore;
    assert.equal(run.update(b, 118), 100);
    assert.ok(run.ended && run.cleared);
    assert.equal(b.score, 1500);
    assert.equal(run.completed, 3);
  }
});

test('a real Sky Ring landing pays in free play and adds a one-time challenge bonus', () => {
  const b = spawn();
  for (let n = 0; n < 1200 && !b.rings; n++) advance(b, { ...hands, push: true }, 1 / 120);
  assert.equal(b.score, 500);
  assert.equal(b.rings, 1);
  const run = new Challenge();
  assert.equal(run.update(b, 5), 100);
  assert.equal(b.score, 600);
  assert.equal(run.update(b, 1), 0);
});

test('failed landings do not bank flips and two successful kickflips complete the mission', () => {
  const b = { ...spawn(), x: -11, z: -11, y: 0, heading: Math.PI / 2, speed: 6 };
  const bail = { ...b, done: [flips.kickflip.name], spin: Math.PI / 2 };
  assert.equal(land(bail, true), 'bail');
  assert.equal(bail.landedFlips, 0);
  const run = new Challenge();
  for (let i = 1; i <= 2; i++) {
    press(b, keys.kick);
    for (let n = 0; n < 180; n++) advance(b, hands, 1 / 120);
    assert.equal(b.landedFlips, i);
    assert.equal(run.update(b, 1.5), i === 2 ? 100 : 0);
  }
});

test('three separate splashes end a run, and respawns retain progress', () => {
  const b = { ...spawn(), landedFlips: 1, rings: 1 };
  const run = new Challenge();
  for (let n = 1; n <= 3; n++) {
    Object.assign(b, { x: 0, z: 18.95, heading: 0, speed: 7, y: 0 });
    for (let tick = 0; tick < 170 && !run.ended; tick++) {
      advance(b, hands, 1 / 120);
      run.update(b, 1 / 120);
    }
    assert.equal(run.lives, 3 - n);
    assert.equal(b.rings, 1);
    assert.equal(b.landedFlips, 1);
    assert.equal(b.score, 100);
  }
  assert.ok(run.ended && !run.cleared && run.remaining > 0);
  assert.equal(new Challenge().lives, 3);
});
