// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gait, handling, scatter } from './handling.ts';
import { PACE, SPRINT } from './aim.ts';
import { GAME_OVER, KIT, LANDING, SEGMENTS, vitals } from './vitals.ts';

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
test('footfalls alternate at ground contact and stay quiet at rest and while paused', () => {
  for (const fps of [30, 60, 120]) {
    for (const speed of [PACE, SPRINT]) {
      const walk = gait(PACE, SPRINT), feet = [];
      for (let i = 0; i < 4 * fps; i++) {
        const { landed, lift } = walk(1 / fps, speed);
        if (landed) {
          assert.ok(lift < 0.25);
          assert.notEqual(landed, feet.at(-1));
          feet.push(landed);
        }
        assert.equal(walk(0, speed).landed, 0);
      }
      assert.ok(Math.abs(feet.length - (speed === PACE ? 10 : 12.8)) <= 1);
      for (let i = 0; i < fps; i++) assert.equal(walk(1 / fps, 0).landed, 0);
    }
  }
});
test('steps land and lift, quicker at the fast pace, and stop with the player', () => {
  const landings = (speed) => {
    const walk = gait(PACE, SPRINT);
    let count = 0, was = 0, falling = false;
    for (let i = 0; i < 60; i++) walk(1 / 60, speed);
    for (let i = 0; i < 240; i++) { const { lift } = walk(1 / 60, speed); if (falling && lift > was) count++; falling = lift < was; was = lift; assert.ok(lift >= 0 && lift <= 1); }
    return count / 4;
  };
  assert.ok(Math.abs(landings(PACE) - 2.5) < 0.3 && Math.abs(landings(SPRINT) - 3.2) < 0.3);
  const walk = gait(PACE, SPRINT);
  for (let i = 0; i < 60; i++) walk(1 / 60, PACE);
  for (let i = 0; i < 60; i++) walk(1 / 60, 0);
  assert.equal(walk(1 / 60, 0).walking, 0);
});

test('the fifth hit is fatal, even a whole crowd can only take one segment at a time', () => {
  for (const fps of [30, 60, 144]) for (const count of [1, 2, 18]) {
    const player = vitals(), hits = [];
    for (let frame = 1; frame <= fps * 10; frame++) {
      if (player.step(1 / fps, count)) hits.push(frame / fps);
      assert.equal(player.left, 5 - hits.length);
      assert.equal(player.percent, 100 - 20 * hits.length);
    }
    assert.equal(hits.length, 5);
    assert.ok(hits[0] >= 0.2);
    for (let i = 1; i < hits.length; i++) assert.ok(hits[i] - hits[i - 1] >= (count === 1 ? 1.7 : 1) - 1e-8);
    assert.equal(player.step(2, count), false);
    assert.equal(vitals().left, SEGMENTS);
  }
});

test('a near miss, a pause and a retreat do not take any health', () => {
  const player = vitals();
  for (let i = 0; i < 5; i++) {
    assert.equal(player.step(0.15, 3), false);
    assert.equal(player.step(0, 3), false);
    assert.equal(player.step(0.05, 0), false);
  }
  assert.equal(player.left, 5);
  assert.equal(player.step(0.2, 1, -1), true);
  player.step(0.04, 0);
  const hit = player.effect(false);
  assert.ok(hit.roll < 0 && hit.pitch > 0 && hit.pulse > 0.8);
  assert.equal(hit.side, -1);
  player.step(0, 2);
  assert.deepEqual(player.effect(false), hit);
  player.step(0.7, 0);
  const after = player.effect(false);
  assert.ok(!after.roll && !after.pitch && !after.pulse);
  assert.equal(player.left, 4);
});

test('a blow kicks and rebounds on three axes, then returns to aim at every frame rate', () => {
  for (const fps of [24, 30, 60, 120]) {
    for (const side of [-1, 1]) {
      const player = vitals(), frames = [];
      player.step(0.2, 1, side);
      for (let i = 0; i < Math.ceil(0.5 * fps); i++) {
        player.step(1 / fps, 0);
        frames.push(player.effect(false));
      }
      assert.ok(frames.some(f => f.pitch > 0.09 && side * f.yaw > 0.06));
      assert.ok(frames.some(f => side * f.roll > 0.1 && f.drop > 0.04));
      assert.ok(frames.some(f => f.pitch < -0.04 && side * f.yaw < 0));
      const end = frames.at(-1);
      assert.ok(!end.yaw && !end.pitch && !end.roll && !end.drop);
    }
  }
});

test('the last bar warns even with reduced motion, which removes the flash and shake', () => {
  const player = vitals();
  for (let i = 0; i < 4; i++) assert.equal(player.step(1, 2, 0, 1), true);
  player.step(0.05, 0);
  const calm = player.effect(true);
  assert.ok(!calm.pulse && !calm.roll && !calm.pitch && !calm.yaw && !calm.drop);
  assert.equal(calm.critical, 1);
  assert.equal(calm.back, 1);
  assert.equal(vitals().effect(false).critical, 0);
});

function finalHit(side) {
  const player = vitals();
  for (let i = 0; i < SEGMENTS; i++) {
    assert.equal(player.effect(false).fall, null);
    assert.ok(player.step(1, 2, side));
  }
  return player;
}

test('the gun drops first, then the head hits the floor with the thud and bounces once', () => {
  for (const side of [-1, 1]) {
    const player = finalHit(side), fall = () => player.effect(false).fall;
    assert.equal(fall().drop, 0);
    assert.equal(fall().fade, 0);
    player.step(LANDING / 2, 0);
    assert.equal(fall().drop, 0.25);
    player.step(LANDING / 3, 0);
    assert.ok(fall().lower === 1 && fall().drop < 1);
    player.step(LANDING / 6, 0);
    assert.ok(Math.abs(fall().drop - 1) < 1e-9 && Math.abs(fall().bounce) < 1e-9);
    assert.ok(fall().tilt * side > 1 && fall().fade > 0 && fall().fade < 0.3);
    player.step(0.085, 0);
    const bounce = fall();
    assert.ok(bounce.bounce > 0.04 && bounce.bounce < 0.05);
    player.step(0, 2);
    assert.deepEqual(fall(), bounce);
    player.step(0.1, 0);
    assert.equal(fall().bounce, 0);
  }
});

test('the picture goes fully dark before results even at low frame rates and with reduced motion', () => {
  for (const fps of [24, 30, 60, 120]) for (const calm of [true, false]) {
    const player = finalHit(1);
    let previous = 0, black = false;
    for (let frame = 1; frame <= fps * GAME_OVER; frame++) {
      assert.equal(player.step(1 / fps, 3), false);
      const fall = player.effect(calm).fall;
      if (calm) assert.ok(!fall.drop && !fall.tilt && !fall.nod && !fall.bounce && !fall.lower);
      assert.ok(fall.fade >= previous && fall.fade <= 1);
      assert.equal(fall.over, frame === fps * GAME_OVER);
      if (!fall.over && fall.fade === 1) black = true;
      previous = fall.fade;
    }
    assert.ok(black);
    assert.equal(vitals().effect(calm).fall, null);
  }
});

test('full health stacks kits, using one never wastes a kit and a restart clears them', () => {
  const player = vitals();
  assert.ok(!player.useKit());
  assert.ok(player.takeKit() && player.takeKit());
  assert.equal(player.kits, 2);
  assert.ok(!player.useKit());
  assert.equal(player.kits, 2);
  for (let i = 0; i < 3; i++) assert.ok(player.step(2, 1));
  assert.ok(player.useKit());
  assert.deepEqual([player.left, player.kits], [SEGMENTS - 3 + KIT, 1]);
  assert.ok(player.takeKit());
  assert.deepEqual([player.left, player.kits], [SEGMENTS, 1]);
  assert.ok(player.step(2, 1) && player.useKit());
  assert.deepEqual([player.left, player.kits], [SEGMENTS, 0]);
  assert.ok(player.takeKit());
  for (let i = 0; i < SEGMENTS; i++) player.step(2, 1);
  assert.ok(!player.takeKit() && !player.useKit());
  assert.deepEqual([player.left, player.kits], [0, 1]);
  assert.equal(vitals().kits, 0);
});

test('a first-aid kit helps whoever is hurt, and nobody else', () => {
  const player = vitals(),
    hurt = (count) => {
      for (let i = 0; i < count; i++) for (let t = 0; t < 2; t += 0.1) if (player.step(0.1, 1)) break;
    };
  assert.ok(!player.heal(), 'it is not used up at full health');
  hurt(1);
  assert.equal(player.left, SEGMENTS - 1);
  assert.ok(player.heal());
  assert.equal(player.left, SEGMENTS, 'never more than full');
  hurt(4);
  assert.ok(player.effect(false).critical);
  assert.ok(player.heal());
  assert.deepEqual([player.left, player.effect(false).critical], [1 + KIT, 0]);
  hurt(9);
  assert.ok(player.left === 0 && !player.heal(), 'it is too late');
});
