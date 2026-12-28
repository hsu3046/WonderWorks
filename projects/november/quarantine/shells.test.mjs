// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { firstHit } from './aim.ts';
import { ARMS, BOX, boxes, harm, pattern, PELLETS, POCKET, READY, shells, shove, TUBE } from './shells.ts';

const dice = (seed) => () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const pass = (gun, seconds, dt = 1 / 60) => {
  const heard = [];
  for (let t = 0; t < seconds; t += dt) heard.push(...gun.step(dt));
  return heard;
};

test('it has to be found, comes full, and is pumped after every shot', () => {
  const gun = shells();
  assert.ok(!gun.owned && !gun.fire() && !gun.change());
  assert.ok(gun.find() && !gun.find());
  assert.deepEqual([gun.loaded, gun.spare], [TUBE, 0]);
  assert.ok(gun.fire() && !gun.fire());
  assert.deepEqual(pass(gun, READY), ['back', 'forth']);
  assert.ok(gun.fire());
  for (let i = 2; i < TUBE; i++) {
    pass(gun, READY + 0.02);
    assert.ok(gun.fire());
  }
  pass(gun, 1);
  assert.ok(!gun.fire() && gun.left === 0);
});
test('shells go in one by one, and a pull on the trigger ends that after the one in the hand', () => {
  for (const dt of [1 / 144, 1 / 60, 1 / 15]) {
    const gun = shells();
    gun.find();
    for (let i = 0; i < TUBE; i++) {
      gun.fire();
      pass(gun, 1, dt);
    }
    gun.take();
    gun.take();
    assert.equal(gun.spare, 2 * BOX);
    assert.ok(gun.change() && !gun.change());
    assert.equal(pass(gun, 6, dt).filter((one) => one === 'insert').length, TUBE);
    assert.deepEqual([gun.loaded, gun.spare, gun.changing], [TUBE, 2 * BOX - TUBE, false]);
    gun.fire();
    pass(gun, 1, dt);
    gun.fire();
    pass(gun, 1, dt);
    gun.change();
    pass(gun, 0.4, dt);
    assert.ok(!gun.fire(), 'the hand is still at the port');
    assert.equal(pass(gun, 0.8, dt).filter((one) => one === 'insert').length, 1);
    assert.ok(!gun.changing && gun.fire());
  }
});
test('nobody carries more than the pocket holds, and nothing is lost when it is put away', () => {
  const gun = shells();
  gun.find();
  let boxes = 0;
  while (gun.take()) boxes++;
  assert.equal(gun.spare, POCKET);
  assert.equal(boxes, Math.ceil(POCKET / BOX));
  gun.fire();
  pass(gun, 1);
  gun.change();
  pass(gun, 0.35);
  gun.stop();
  assert.ok(!gun.changing && gun.ready);
  assert.equal(gun.left, TUBE + POCKET - 1);
  gun.reset();
  assert.ok(!gun.owned && gun.left === 0);
});
test('one shell drops a row at arm’s length, wounds across a room and does little far away', () => {
  const rng = dice(9),
    eye = { x: 0, z: 0, angle: 0, pitch: -0.03, height: 1.44 },
    /** Mean worth for each of three people side by side, this many metres ahead. */
    row = (away) => {
      const sum = [0, 0, 0];
      for (let run = 0; run < 400; run++)
        for (const [left, up] of pattern(rng, 0)) {
          const hit = firstHit({ ...eye, angle: left, pitch: eye.pitch + up }, [-1, 0, 1].map((i) => [i + 1, { x: i * 0.95, z: -away, top: 1.78 }]), 24);
          if (hit) sum[hit.id] += harm(away, false) / 400;
        }
      return sum;
    };
  const [side, middle] = row(2);
  assert.ok(middle > 4, `${middle}`);
  const five = row(4.5);
  assert.ok(five[1] > 2 && five[0] > 0.6 && five[2] > 0.6, `${five}`);
  const far = row(14);
  assert.ok(far[1] < 1.2, `${far}`);
  assert.ok(side >= 0 && shove(middle) > 0.9 && shove(9) < 1.2);
  assert.equal(pattern(rng, 1).length, PELLETS);
});
test('shells come after the shotgun, more of them for the larger crowds, and never without end', () => {
  assert.equal(boxes(ARMS), 0);
  assert.equal(boxes(ARMS + 1), 2);
  for (let wave = ARMS + 1; wave < 60; wave++) assert.ok(boxes(wave + 1) >= boxes(wave) && boxes(wave) <= 4);
});
