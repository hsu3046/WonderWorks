// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// node --test tests/drive.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {departure, step, guide} from '../src/drive.ts';
import {HALF_X, HALF_Z, dice, flour, coffee, cloth, solids, outline, stars, start, ground} from '../src/layout.ts';

const DT = 1 / 120;
const run = (ride, seconds, input) => {
  const log = [];
  for (let i = 0; i < seconds * 120; i++) {
    step(ride, typeof input === 'function' ? input(ride, i * DT) : input, DT);
    log.push(...ride.events.splice(0));
  }
  return log;
};
const idle = {gas: false, back: false, turn: 0, boost: false};

test('by itself the car finds all twelve stars and reaches the music box', () => {
  const ride = departure();
  ride.auto = true;
  let time = 0, stuck = 0, longest = 0;
  while (!ride.arrived && time < 150) {
    const x = ride.x, z = ride.z;
    step(ride, idle, DT);
    stuck = Math.hypot(ride.x - x, ride.z - z) < .004 ? stuck + DT : 0;
    longest = Math.max(longest, time > 1 ? stuck : 0);
    time += DT;
  }
  const missing = ride.found.map((f, i) => f ? '' : i + 1).filter(Boolean);
  console.log('auto drive', time.toFixed(1), 's, missing', missing, 'longest stop', longest.toFixed(2), 'end', ride.x.toFixed(1), ride.z.toFixed(1), 'mark', ride.mark);
  assert.ok(ride.arrived);
  assert.deepEqual(missing, []);
  assert.ok(longest < .5);
});

test('holding the pedal never strands the car, wherever it starts and points', () => {
  const random = dice(7);
  let worst = 0, tries = 0;
  for (let n = 0; n < 160; n++) {
    const ride = departure();
    do { ride.x = (random() * 2 - 1) * 140; ride.z = (random() * 2 - 1) * 40; }
    while (solids.some(s => outline(s, ride.x, ride.z, {}).d < 3.4));
    ride.yaw = random() * 7;
    const turn = [0, 0, 1, -1][n % 4];
    let still = 0;
    for (let i = 0; i < 12 * 120; i++) {
      const x = ride.x, z = ride.z;
      // Real hands do not hold full lock for ever.
      step(ride, {gas: true, back: false, turn: i % 200 < 60 ? turn : 0, boost: false}, DT);
      if (i < 60) continue;
      still = Math.hypot(ride.x - x, ride.z - z) < .012 ? still + DT : 0;
      worst = Math.max(worst, still);
      assert.ok(Math.abs(ride.x) < HALF_X && Math.abs(ride.z) < HALF_Z, 'on the counter');
      assert.ok(Number.isFinite(ride.y) && ride.y >= 0 && ride.y < 8);
    }
    tries++;
  }
  console.log('longest standstill in', tries, 'blind drives:', worst.toFixed(2), 's');
  assert.ok(worst < 1.2);
});

test('it stops, reverses and straightens its wheels', () => {
  const ride = departure();
  run(ride, 2, {...idle, gas: true, turn: 1});
  assert.ok(ride.speed > 15 && ride.steer > .5);
  run(ride, 3, idle);
  assert.equal(ride.speed, 0);
  assert.ok(Math.abs(ride.steer) < .01);
  run(ride, 1, {...idle, back: true});
  assert.ok(ride.speed < -5);
});

test('the board is climbed by its ramp and left with a hop', () => {
  const ride = departure();
  Object.assign(ride, {x: 48, z: -27, yaw: 0});
  let top = 0, landed = false;
  for (let i = 0; i < 6 * 120; i++) {
    step(ride, {...idle, gas: true}, DT);
    top = Math.max(top, ride.y);
    landed ||= ride.events.some(e => e.kind === 'land');
    ride.events.length = 0;
    if (ride.x > 80 && ride.x < 86) ride.yaw = Math.PI / 2 * .9;
  }
  assert.ok(top > 1.8, 'top ' + top);
  assert.ok(landed);
});

test('stars and the start stand clear of everything', () => {
  for (const [x, z] of [...stars, [start.x, start.z]]) for (const s of solids) {
    if (s.kind === 'ramp' || s.matter === 'board') continue;
    assert.ok(outline(s, x, z, {}).d > 2, `${x},${z} beside ${s.matter} ${s.x},${s.z}`);
  }
});

test('the surfaces lie where the picture shows them', () => {
  assert.ok(flour(-61, -16) > 2.5);
  assert.equal(flour(20, 0), 0);
  assert.equal(coffee(17, -3), 1);
  assert.equal(coffee(-30, 0), 0);
  assert.ok(cloth(66, 7) > .1);
  assert.equal(ground(95, -26, 5, {}).matter, 'board');
  assert.equal(ground(95, -26, .5, {}).y, 0);
});
void guide;
