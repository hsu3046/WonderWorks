// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  spawn,
  advance,
  copingX,
  rampFoot,
  immersion,
  parkHeight,
  railTop,
  halfWidth,
  halfDepth,
  onDeck,
  seaLevel,
  splashDuration,
} from './physics.ts';
import { plazaRails } from './rails.ts';
import * as T from 'three';
import { skidMarks, splashEffect } from './effects.ts';
import { ankleHeight, stance, thighLength, shinLength } from './stance.ts';
import { deckBottom, mount, soleHeight } from './footing.ts';

const { start: tip, end: exit } = plazaRails[1].segments[0];
const coast = { steer: 0, push: false, brake: false };
function simulate(b, seconds, hz = 60, controls = coast) {
  for (let i = 0; i < Math.round(seconds * hz); i++) advance(b, controls, 1 / hz);
}
function level(x, z, heading) {
  return { ...spawn(), x, z, heading, facing: heading, viewYaw: heading, speed: 6, y: 0, pitch: 0, bank: 0 };
}
test('the same ride and ollie are independent of redraw frequency', () => {
  const states = [30, 60, 120, 144].map((hz) => {
    const b = spawn();
    simulate(b, 1, hz);
    b.buffer = 0.14;
    simulate(b, 2, hz);
    return b;
  });
  for (const b of states) {
    for (const key of ['x', 'y', 'z', 'heading', 'speed', 'roll'])
      assert.ok(Math.abs(b[key] - states[0][key]) < 1e-7);
  }
});
test('the drop builds speed, braking stops, and an airborne rider is ballistic', () => {
  const b = spawn();
  simulate(b, 2);
  assert.ok(b.speed > 8 && b.y < 1);
  const stop = level(5, 0, 0);
  simulate(stop, 1, 60, { ...coast, brake: true });
  assert.equal(stop.speed, 0);
  const jump = spawn();
  jump.buffer = 0.14;
  advance(jump, coast, 1 / 120);
  const vy = jump.vy,
    y = jump.y;
  simulate(jump, 0.4);
  assert.ok(Math.abs(jump.vy - (vy - 14 * 0.4)) < 1e-7);
  // Semi-implicit Euler uses the end-of-step velocity on every substep.
  const expectedY = y + 0.4 * vy - (14 * 0.4 * (0.4 + 1 / 120)) / 2;
  assert.ok(Math.abs(jump.y - expectedY) < 1e-7);
  assert.ok(jump.y > parkHeight(jump.x, jump.z) + 1.3);
  simulate(jump, 2);
  assert.ok(jump.grounded);
});
test('the central roller is rideable and the back lane is clear', () => {
  const b = level(0, 4, Math.PI);
  b.speed = 11;
  let crest = 0;
  for (let i = 0; i < 60 && b.z > 0; i++) {
    advance(b, { ...coast, push: true }, 1 / 60);
    crest = Math.max(crest, b.y);
  }
  assert.ok(b.z <= 0 && crest > 1.2 && b.vz < 0);
  simulate(b, 0.65);
  assert.ok(b.z < -3 && b.y < 0.2);
  const lane = level(-11, -10, Math.PI / 2);
  simulate(lane, 1.6);
  assert.ok(lane.x > -4 && Math.abs(lane.z + 10) < 1e-7);
});
test('railings still deflect the board and riding stays above the deck', () => {
  const rail = level(7.5, tip.z - .9, 0);
  simulate(rail, 0.35);
  assert.ok(rail.z < tip.z - .3 && rail.vz < 0);
  const b = spawn();
  for (let i = 0; i < 60 * 32; i++) {
    advance(b, { ...coast, steer: Math.sin(i * 0.01), push: true }, 1 / 60);
    if (onDeck(b.x, b.z)) assert.ok(b.y >= parkHeight(b.x, b.z) - 1e-6);
  }
});
test('automatic rail hop loads the knees, pops the nose and settles the deck onto the bar', () => {
  const b = level(tip.x - 3, tip.z, Math.PI / 2), place = mount(), move = stance();
  const dt = 1 / 120;
  let loaded = false, popped = false;
  for (let i = 0; i < 120; i++) {
    advance(b, coast, dt);
    const { deck } = place(b, dt);
    const pose = move(b, coast, deck, dt);
    if (b.grounded && !b.grinding && pose.crouch > 0.09) loaded = true;
    if (b.runIn && deck.quaternion.x < -0.16 && pose.tuck > 0.4) popped = true;
    if (b.grinding) {
      assert.ok(loaded && popped);
      assert.ok(Math.abs(deck.position.y + deckBottom) < 0.005);
      assert.equal(b.grind, 'boardslide');
      return;
    }
  }
  assert.fail('automatic hop did not land');
});

test('landing along the rail starts a grind and rolls off the end', () => {
  const b = level(exit.x - 2.5, tip.z, Math.PI / 2);
  Object.assign(b, { grounded: false, jumped: true, y: 1.03, vx: 4.5, vy: -2.5 });
  simulate(b, 0.12, 100);
  assert.equal(b.y, railTop);
  assert.equal(b.grinding, true);
  simulate(b, 1);
  assert.ok(!b.grinding && b.grounded && b.x > 9.5);
});

test('nearby ollies ease onto the rail from both sides while wider jumps pass by', () => {
  for (const offset of [-0.75, -0.52, 0.52, 0.75]) {
    const b = level(tip.x - 4.5, tip.z + offset, Math.PI / 2);
    b.buffer = 0.14;
    let caught = false;
    for (let i = 0; i < 180; i++) {
      const z = b.z;
      advance(b, coast, 1 / 120);
      assert.ok(Math.abs(b.z - z) < 0.04);
      caught ||= b.grinding;
    }
    assert.equal(caught, Math.abs(offset) < 0.55);
  }
});

test('tap ollies reach the near tip without snapping, while wider misses stay clear', () => {
  for (const touch of [false, true]) for (const pace of [1, 0.35]) {
    for (const offset of [-0.94, -0.74, 0, 0.74, 0.94]) {
      const b = level(tip.x - 4.8, tip.z + offset, Math.PI / 2);
      const press = touch ? { duration: 40 } : {};
      b.pendingJump = press;
      b.buffer = 0.14;
      for (let i = 0; i < 360; i++) {
        if (!touch && i === 5) press.duration = 40;
        const { x, z } = b;
        advance(b, coast, 1 / 120, [], pace);
        assert.ok(Math.hypot(b.x - x, b.z - z) < 0.08 * pace, 'continuous approach');
        if (b.grounded) break;
      }
      assert.equal(b.pops, 1);
      assert.ok(b.grounded);
      assert.equal(b.grinding, Math.abs(offset) < 0.82);
      if (b.grinding) {
        assert.equal(b.y, railTop);
        assert.equal(b.z, tip.z);
        assert.equal(b.grind, 'fifty');
        // Wait for the run-out after the longer bar, including the airborne dismount.
        for (let i = 0; i < 150 && (b.grinding || !b.grounded); i++) advance(b, coast, 1 / 60);
        assert.ok(b.x > exit.x);
        assert.ok(!b.grinding && b.grounded && b.score > 0);
      }
    }
  }
});

test('catch an angled approach or the leading tip, but release the trailing tip', () => {
  for (const [x, angle, expected] of [[7, 60, true], [7, 70, true], [7, 76, false], [7, 80, false], [tip.x - .25, 0, true], [exit.x + .2, 0, false]]) {
    const heading = Math.PI / 2 + angle * Math.PI / 180;
    const b = level(x, tip.z, heading);
    Object.assign(b, { grounded: false, jumped: true, y: railTop + 0.01, vy: -3,
      vx: 5 * Math.sin(heading), vz: 5 * Math.cos(heading) });
    advance(b, coast, 1 / 120);
    assert.equal(b.grinding, expected);
  }
});

test('coasting up the first quarter-pipe turns continuously through the descent', () => {
  const rider = { ...level(15, 0, Math.PI / 2), speed: 2, y: parkHeight(15, 0) };
  simulate(rider, 0.25);
  assert.ok(rider.x > 15.3 && rider.vx > 0);
  let carving = false;
  for (let i = 0; i < 330; i++) {
    const heading = rider.heading;
    advance(rider, coast, 1 / 120);
    carving ||= rider.carve !== 0;
    assert.ok(Math.abs(rider.heading - heading) < 0.04);
  }
  assert.ok(carving && rider.vx < 0 && rider.x < 13);
});

test('all four deck edges allow free flight until water contact, then a full reset', () => {
  for (const [x, z, heading] of [
    [halfWidth - 0.2, 0, Math.PI / 2],
    [-halfWidth + 0.2, 0, -Math.PI / 2],
    [0, halfDepth - 0.2, 0],
    [0, -halfDepth + 0.2, Math.PI],
  ]) {
    const b = level(x, z, heading);
    simulate(b, 0.15);
    assert.ok(!onDeck(b.x, b.z) && !b.grounded && b.y < 0 && b.y > seaLevel);
    assert.equal(b.splash, 0);
    simulate(b, 0.25);
    assert.equal(b.y, seaLevel);
    assert.ok(b.splash > 0);
    simulate(b, splashDuration);
    assert.ok(b.x < -16 && b.y > 5 && b.grounded);
    assert.equal(b.splash, 0);
  }
});

test('riding up a tall ramp or jumping off the pier does not reset at the old boundary', () => {
  const b = level(16, 0, Math.PI / 2);
  b.speed = 13;
  b.y = parkHeight(b.x, b.z);
  simulate(b, 0.5, 60, { ...coast, push: true });
  assert.ok(b.x > 18 && b.vx > 0 && b.y >= parkHeight(b.x, b.z));
  const jump = level(0, 18.5, 0);
  jump.buffer = 0.14;
  simulate(jump, 0.5);
  assert.ok(jump.z > halfDepth && jump.y > 0 && jump.splash === 0);
  simulate(jump, 0.8);
  assert.ok(jump.splash > 0);
});

test('rear tracks break in the air, on a rail and after reset, then fade', () => {
  const scene = new T.Scene();
  const tracks = skidMarks(scene);
  const mesh = scene.children[0];
  const r = level(0, 5, 0);
  const sample = (z, t) =>
    tracks.update(r, [new T.Vector3(-0.19, 0, z), new T.Vector3(0.19, 0, z)], false, t);
  sample(5, 0);
  sample(5.2, 0.04);
  assert.equal(mesh.geometry.drawRange.count, 24);
  assert.ok(mesh.visible);
  r.grounded = false;
  sample(5.3, 0.08);
  r.grounded = true;
  sample(5.5, 0.12);
  r.grinding = true;
  sample(5.7, 0.16);
  r.grinding = false;
  sample(5.9, 0.2);
  assert.equal(mesh.geometry.drawRange.count, 24);
  tracks.clear();
  sample(6, 0.24);
  assert.equal(mesh.geometry.drawRange.count, 0);
  sample(6.2, 0.28);
  assert.ok(mesh.visible);
  sample(6.2, 8);
  assert.ok(!mesh.visible);
});

test('skid updates touch a single segment, then only its fading colour', () => {
  const scene = new T.Scene();
  const tracks = skidMarks(scene);
  const { position, color } = scene.children[0].geometry.attributes;
  const rider = level(0, 5, 0);
  const sample = (z, t) => tracks.update(
    rider, [new T.Vector3(-0.19, 0, z), new T.Vector3(0.19, 0, z)], false, t,
  );
  sample(5, 0);
  sample(5.2, 0.04);
  sample(5.4, 0.08);
  assert.deepEqual(position.updateRanges, [{ start: 36, count: 36 }]);
  assert.deepEqual(color.updateRanges, [{ start: 48, count: 48 }]);
  const before = [position.version, color.version];
  rider.speed = 0;
  sample(5.4, 1);
  assert.deepEqual([position.version, color.version], before);
  sample(5.4, 3);
  assert.equal(position.version, before[0]);
  assert.equal(color.version, before[1] + 1);
  assert.ok(color.getW(1) > 0 && color.getW(1) < color.getW(13));
});

test('hips, knees and ankles stay connected throughout pushing, turning and landing', () => {
  const pose = stance(),
    place = mount(),
    rider = level(0, -5, Math.PI / 2);
  let planted = false,
    airborne = false,
    landed = false;
  for (let i = 0; i < 120 * 8; i++) {
    const input = { push: i < 150, steer: Math.sin(i / 100), brake: false };
    if (i === 170) rider.buffer = 0.14;
    advance(rider, input, 1 / 120);
    const { deck } = place(rider, 1 / 120);
    const { legs } = pose(rider, input, deck, 1 / 120);
    for (const { hip, knee, foot } of legs) {
      assert.ok(Math.abs(knee.distanceTo(hip) - thighLength) < 1e-6);
      assert.ok(Math.abs(knee.distanceTo(foot) - shinLength) < 1e-6);
    }
    const [rear, front] = legs;
    const standing = soleHeight + ankleHeight;
    // The front foot never leaves the deck, and the rear one clears its edge before it drops.
    assert.ok(front.foot.distanceTo(deck.position) < 0.5);
    if (rider.grounded) {
      assert.ok(Math.abs(front.foot.y - standing) < 1e-6);
      if (rear.foot.y < standing - 0.006) assert.ok(rear.foot.x > 0.2, `${rear.foot.x}`);
      if (rear.foot.y < ankleHeight + 0.012) planted = true;
    }
    if (rider.jumped) airborne = true;
    if (airborne && rider.grounded) landed = true;
  }
  assert.ok(planted && airborne && landed);
});

test('entry keeps horizontal momentum, slows underwater and clears after resurfacing', () => {
  const b = level(0, halfDepth - 0.2, 0);
  while (!b.splash && b.z < halfDepth + 4) advance(b, coast, 1 / 120);
  assert.ok(b.entryZ > 4 && b.entrySpeed > 3);
  assert.deepEqual(immersion(b), { age: 0, drift: 0, depth: 0 });
  const start = b.z;
  simulate(b, 0.2);
  const first = immersion(b);
  simulate(b, 0.2);
  const next = immersion(b);
  assert.equal(b.z, start);
  assert.ok(first.depth > 0 && first.depth < next.depth && next.depth < 2 * first.depth);
  assert.ok(first.drift > 0 && first.drift < next.drift && next.drift < 2 * first.drift);
  simulate(b, 0.3);
  assert.ok(immersion(b).depth > 1.9);
  simulate(b, 0.12);
  assert.equal(b.splash, 0);
  assert.equal(b.entrySpeed, 0);
  assert.equal(b.entryZ, 0);
});

test('splash follows impact direction, has finite geometry and is hidden on restart', () => {
  const scene = new T.Scene();
  const update = splashEffect(scene);
  const [sheet, spray] = scene.children;
  const b = { ...spawn(), entrySpeed: 5, entryX: -6, entryZ: 3, splash: splashDuration - 0.18 };
  update(b);
  assert.ok(sheet.visible && spray.visible);
  assert.ok(sheet.position.x < b.x && sheet.position.z > b.z);
  assert.ok(sheet.geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(spray.instanceMatrix.array.every(Number.isFinite));
  b.splash = 0.15;
  update(b);
  assert.ok(!sheet.visible && spray.visible);
  update(spawn());
  assert.ok(!sheet.visible && !spray.visible);
});

const trunk = { x: 0, z: -14, height: 5, width: 0.2, leanX: 0, leanZ: 0 };
test('a head-on palm hit at top speed rebounds before the deck crosses the trunk', () => {
  const b = { ...level(0, -15.9, 0), speed: 13.5 };
  advance(b, coast, 0.125, [trunk]);
  assert.ok(b.z < trunk.z - 0.75 && b.vz < 0 && b.impact > 0);
  assert.ok(b.grounded && !b.splash);
});

test('a grazing hit preserves forward travel and a clear pass has no deflection', () => {
  const graze = level(0.5, -15, 0);
  const clear = level(0.9, -15, 0);
  for (const b of [graze, clear]) {
    for (let i = 0; i < 3; i++) advance(b, coast, 0.1, [trunk]);
    assert.ok(b.z > trunk.z && b.vz > 0);
  }
  assert.ok(graze.vx > 0 && graze.x > 0.5);
  assert.equal(clear.x, 0.9);
  assert.equal(clear.impact, 0);
});

test('a jump hits the leaning section while a rider above the trunk clears it', () => {
  const bent = { ...trunk, leanX: 1.3 };
  const jump = { ...level(1, -15, 0), grounded: false, y: 1.35, vz: 9 };
  const high = { ...jump, y: 6 };
  for (const b of [jump, high]) advance(b, coast, 0.125, [bent]);
  assert.ok(jump.impact > 0 && jump.z < trunk.z && !jump.grounded);
  assert.ok(high.z > trunk.z && high.impact === 0);
});


test('the half-pipe returns through the centre repeatedly without steering or a reset', () => {
  for (const push of [false, true]) for (const z of [-5, -3, 0, 2, 4, 5]) {
    const b = { ...level(6, z, Math.PI / 2), speed: 13.5 };
    let side = 1, passes = 0;
    for (let i = 0; i < 120 * 32 && passes < 4; i++) {
      assert.equal(advance(b, { ...coast, push }, 1 / 120), false);
      assert.ok(!b.splash && Math.abs(b.x) < copingX, JSON.stringify({ push, z, x: b.x }));
      if (side * b.x > rampFoot && b.y > (push ? 5 : 1)) {
        passes++;
        side *= -1;
      }
    }
    assert.equal(passes, 4, JSON.stringify({ push, z, x: b.x, at: b.z }));
  }
});

test('oblique rides and late ollies come down on the park side of the coping', () => {
  for (const jump of [false, true]) for (const z of [-4, -2, 0, 2, 4]) for (const side of [-1, 1])
    for (const x of [10, 12, 14, 16, 17, 17.75, 18, 18.2]) for (const angle of [-.13, 0, .13]) {
      const b = level(side * x, z, side * Math.PI / 2 + angle);
      Object.assign(b, { speed: 13.5, y: parkHeight(b.x, z), buffer: jump ? .1 : 0 });
      for (let i = 0; i < 350; i++) {
        advance(b, { ...coast, push: true }, 1 / 120);
        if (b.splash || Math.abs(b.x) >= copingX)
          assert.fail(JSON.stringify({ jump, z, side, x, angle, at: [b.x,b.y,b.z] }));
      }
    }
});
