// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { firstHit, takeHit } from './aim.ts';
import { BACK, BACKHAND, BOX, CLICK, EACH, FORTH, impulse, pattern, PELLETS, POCKET, REACH, READY, shells, shove, spill, TUBE } from './shells.ts';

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
    pass(gun, REACH + CLICK / 2, dt);
    assert.ok(!gun.fire(), 'the hand is still at the port');
    assert.equal(pass(gun, 0.8, dt).filter((one) => one === 'insert').length, 1);
    assert.ok(!gun.changing && gun.fire());
  }
});
test('filling the tube ends on time at any frame rate', () => {
  const rng = dice(4);
  for (const rate of [144, 60, 50, 48, 45, 40, 30, 24, 20, 15, 8])
    for (let run = 0; run < 60; run++) {
      // Pictures come late now and then, and nobody presses R in time with them.
      const late = run % 3 ? 0 : 0.08,
        frame = () => (rng() < late ? 2 : 1) / rate,
        gun = shells(),
        want = 1 + (run % TUBE);
      gun.find();
      for (let i = 0; i < want; i++) {
        gun.fire();
        pass(gun, 1);
      }
      gun.take();
      gun.take();
      gun.change();
      const eager = run % 2 && want > 1 && want < TUBE,
        most = REACH + (want - 1) * EACH + CLICK + BACKHAND;
      let time = rng() / rate,
        clicks = 0;
      gun.step(time);
      if (eager) assert.ok(!gun.fire());
      for (; gun.changing && time < 9; ) {
        const dt = frame();
        time += dt;
        clicks += gun.step(dt).filter((one) => one === 'insert').length;
      }
      assert.equal(clicks, eager ? 1 : want, `${rate} pictures a second, run ${run}`);
      assert.ok(time < (eager ? REACH + CLICK + BACKHAND : most) + 2.1 / rate, `${time.toFixed(2)} s at ${rate}, run ${run}`);
      assert.ok(gun.fire());
    }
});
test('a pull right after a shell clicks in does not wait for another one', () => {
  const gun = shells();
  gun.find();
  gun.fire();
  pass(gun, 1);
  gun.fire();
  pass(gun, 1);
  gun.take();
  gun.change();
  gun.step(REACH + CLICK + 0.02);
  assert.ok(!gun.fire());
  gun.step(BACKHAND);
  assert.ok(!gun.changing && gun.loaded === TUBE - 1 && gun.fire());
});
test('a full reload takes 1.65 seconds and pressing R mid-pump starts it as soon as possible', () => {
  const gun = shells();
  gun.find();
  gun.take();
  gun.take();
  for (let i = 0; i < TUBE; i++) {
    assert.ok(gun.fire());
    if (i < TUBE - 1) gun.step(.41);
  }
  assert.ok(gun.change() && !gun.change());
  const first = gun.step(READY - .01);
  assert.deepEqual(first, ['back', 'forth']);
  assert.ok(!gun.changing);
  gun.step(.02);
  assert.ok(gun.changing);
  assert.deepEqual(gun.step(1.63), Array(TUBE).fill('insert'));
  assert.ok(gun.changing);
  gun.step(.02);
  assert.ok(!gun.changing && gun.loaded === TUBE);
  assert.equal(pattern(dice(3), 0).length, 18);
});

test('putting the shotgun away cancels a pending reload', () => {
  const gun = shells();
  gun.find();
  gun.take();
  gun.fire();
  assert.ok(gun.change());
  gun.stop();
  gun.draw();
  gun.step(2);
  assert.deepEqual([gun.loaded, gun.spare, gun.changing], [TUBE - 1, BOX, false]);
});

test('changing weapons does not save the pump', () => {
  const gun = shells();
  gun.find();
  gun.fire();
  gun.step(0.1);
  gun.stop();
  assert.deepEqual(gun.step(3), []);
  gun.draw();
  assert.ok(!gun.ready && !gun.fire() && Math.abs(gun.wait - READY + 0.1) < 1e-9);
  assert.deepEqual([gun.step(BACK), gun.step(FORTH - BACK)], [['back'], ['forth']]);
  gun.step(gun.wait + 0.001);
  assert.ok(gun.fire());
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
/** How many of these people one shell brings down on average, for somebody who does not aim quite well. */
const felled = (people, sights, runs = 400) => {
  const rng = dice(9),
    off = (sights ? 0.6 : 1.8) * (Math.PI / 90);
  let down = 0;
  for (let run = 0; run < runs; run++) {
    const targets = people.map((p, i) => [i, { ...p, top: 1.78 }]),
      angle = (rng() - 0.5) * off,
      pitch = -0.05 + (rng() - 0.5) * off;
    for (const [left, up] of pattern(rng, sights)) {
      const standing = targets.filter(([, target]) => target.hp > 0),
        hit = firstHit({ x: 0, z: 0, height: 1.44, angle: angle + left, pitch: pitch + up }, standing, 24);
      if (hit) takeHit(targets[hit.id][1], hit.head);
    }
    down += targets.filter(([, target]) => !target.hp).length;
  }
  return down / runs;
};
test('one shell always stops a single one close by, and along the sights also one farther off', () => {
  for (const hp of [2, 3])
    for (const z of [-1.5, -3, -5, -6]) assert.ok(felled([{ x: 0, z, hp }], 0) > 0.98, `hip ${hp} at ${z}`);
  for (const z of [-7, -10]) assert.ok(felled([{ x: 0, z, hp: 3 }], 1) > 0.98, `sights at ${z}`);
  // Distance weakens shove, but a pellet still does full damage.
  assert.ok(impulse(18, false) < impulse(3, false));
  assert.ok(felled([{ x: 0, z: -18, hp: 3 }], 1) > felled([{ x: 0, z: -18, hp: 3 }], 0));
});
test('a shell stops more small than large bodies in the same crowd', () => {
  for (const z of [-3, -4, -5]) {
    const crowd = [[-0.59, 0], [0.59, 0], [-1.18, 1.02], [0, 1.02], [1.18, 1.02]].map(([x, back]) => ({ x, z: z - back, hp: 2 })),
      down = felled(crowd, 0);
    const large = felled(crowd.map(target => ({ ...target, hp: 3 })), 0);
    assert.ok(down > large && large > 2.3, `${down} small, ${large} large at ${z}`);
    assert.ok(large <= Math.floor(PELLETS / 3));
  }
  assert.ok(shove(4) > 0.9 && shove(9) < 1.2);
  assert.equal(pattern(dice(3), 1).length, PELLETS);
});
test('those who fall leave shells behind now and then, and seldom for somebody who has plenty', () => {
  assert.ok(spill(0) <= 0.2 && spill(0) > spill(8) && spill(8) > spill(TUBE + POCKET) - 1e-9 && spill(99) > 0);
});

test('each pellet removes a full point and a single pellet in the head is lethal', () => {
  for (const sights of [0, 1]) {
    const pellets = pattern(dice(6), sights);
    assert.deepEqual(pellets[0], [0, 0]);
    const head = { x: 0, y: 1.44, z: -20, r: 0.12 };
    const target = { x: 0, z: -20, top: 1.3, hp: 3, skull: head };
    const [angle, pitch] = pellets[0];
    const hit = firstHit({ x: 0, z: 0, height: 1.44, angle, pitch }, [[1, target]], 24);
    assert.equal(hit.head, true);
    assert.ok(takeHit(target, hit.head));
  }
  for (const hp of [2, 3]) {
    const zombie = { hp };
    for (let i = 1; i <= hp; i++) {
      assert.equal(takeHit(zombie, false), i === hp);
      assert.equal(zombie.hp, hp - i);
    }
  }
});
