// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Object3D, Vector3 } from 'three';
import { bodyHits, headShape, takeHit, cover, dragGain, FIELD, field, firstHit, friction, movementScale, PACE, SPRINT, stride, ZOOM } from './aim.ts';

const eye = { x: 0, z: 0, angle: 0, pitch: 0, height: 1.5 },
  at = (x, z, top = 1.75) => ({ x, z, top });

test('a shot meets the nearest body in its way and nobody beyond the wall', () => {
  const crowd = [[1, at(0, -9)], [2, at(0.2, -4)], [3, at(2, -4)], [4, at(0, 3)]];
  assert.deepEqual(firstHit(eye, crowd, 24), { id: 2, head: false });
  assert.equal(firstHit(eye, crowd, 3), undefined);
  assert.equal(firstHit({ ...eye, angle: Math.PI }, crowd, 24)?.id, 4);
  assert.equal(firstHit({ ...eye, pitch: 0.4 }, crowd, 24), undefined, 'over their heads');
});
test('a shot tells a head from the body below and beside it', () => {
  const head = { x: 0.05, y: 1.6, z: -3.9, r: 0.12 },
    somebody = [[7, { ...at(0, -4), skull: head }]],
    towards = (x, y) => ({ ...eye, angle: Math.atan2(-x, 3.9), pitch: Math.atan2(y - eye.height, Math.hypot(x, 3.9)) });
  assert.deepEqual(firstHit(towards(0.05, 1.6), somebody, 24), { id: 7, head: true });
  assert.deepEqual(firstHit(towards(0.05, 1.25), somebody, 24), { id: 7, head: false }, 'the chest');
  assert.deepEqual(firstHit(towards(0.35, 1.6), somebody, 24), { id: 7, head: false }, 'over the shoulder');
  assert.equal(firstHit(towards(0.05, 2), somebody, 24), undefined, 'above the hair');
  assert.equal(firstHit({ ...towards(0.05, 1.6), angle: Math.PI }, somebody, 24), undefined, 'behind the player');
});
test('a shot meets a head that leans out over the feet', () => {
  const near = [[1, { ...at(0, -0.8, 1.8), skull: { x: 0, y: 1.7, z: -0.5, r: 0.12 } }]];
  assert.deepEqual(firstHit({ ...eye, pitch: Math.atan2(0.2, 0.5) }, near, 24), { id: 1, head: true });
});
test('the reticle covers a body only where the player sees one', () => {
  assert.equal(cover(eye, [at(0, -10)]), 1);
  assert.equal(cover(eye, [at(0.4, -10)]), 0);
  assert.equal(cover({ ...eye, pitch: -0.3 }, [at(0, -10)]), 0, 'the floor in front');
  assert.equal(cover(eye, [at(0, 10)]), 0, 'behind the player');
});
test('friction slows a slow turn, never stops or reverses it, and leaves a quick one alone', () => {
  assert.equal(friction(0, 0.1), 1);
  assert.ok(friction(1, 0.1) < 0.6 && friction(1, 0.1) > 0.5);
  assert.equal(friction(1, 2), 1);
  for (let covered = 0; covered <= 1; covered += 0.1)
    for (let speed = 0; speed < 3; speed += 0.1) assert.ok(friction(covered, speed) > 0.5 && friction(covered, speed) <= 1);
});
test('a slow drag keeps the picture under the finger and a quick one turns further', () => {
  assert.ok(dragGain(40) < 0.002 && dragGain(1500) > 0.0045);
});
test('a walk starts softly, stops within a hand’s breadth more and never overshoots', () => {
  let speed = 0, way = 0;
  for (let i = 0; i < 60; i++) { speed = stride(speed, PACE, 1 / 60); assert.ok(speed <= PACE); }
  assert.ok(speed > PACE - 0.01);
  for (let i = 0; i < 60; i++) { speed = stride(speed, 0, 1 / 60); assert.ok(speed >= 0); way += speed / 60; }
  assert.equal(speed, 0);
  assert.ok(way < 0.16, `${way} m`);
  assert.equal(stride(2, PACE, 0), 2, 'a paused game does not move');
});
test('walking and running have the same cap with two keys or a diagonal thumb drag', () => {
  assert.equal(PACE, 3.1);
  assert.equal(SPRINT, 5.2);
  for (const fast of [false, true]) {
    const cap = fast ? SPRINT : PACE;
    for (const [x, z] of [[0, -1], [1, 1], [-1, 0.9], [2, -2], [0.5, 0.3], [0, 0]]) {
      const speed = Math.hypot(x, z) * movementScale(x, z, fast, 0);
      assert.ok(Math.abs(speed - Math.min(1, Math.hypot(x, z)) * cap) < 1e-10);
    }
  }
  assert.ok(Math.abs(movementScale(1, 0, false, 1) - PACE * 0.6) < 1e-10);
});
test('the sights bring everything nearer by the same factor in the whole picture', () => {
  const size = (degrees) => 1 / Math.tan((degrees * Math.PI) / 360);
  assert.ok(Math.abs(field(0) - FIELD) < 1e-9, 'nothing changes at the hip');
  assert.ok(Math.abs(size(field(1)) / size(FIELD) - ZOOM) < 1e-9);
  for (let raised = 0.1; raised <= 1; raised += 0.1) assert.ok(field(raised) < field(raised - 0.1), 'without a jump back');
});

test('a hound can be hit in the flank or head without an invisible human torso above it', () => {
  const dog = { ...at(0, -4, 0.97), canine: [
    { x: 0.24, y: 0.69, z: -4, r: 0.25 }, { x: -0.08, y: 0.69, z: -4, r: 0.205 },
    { x: -0.41, y: 0.69, z: -4, r: 0.21 },
  ], skull: { x: 0.48, y: 0.91, z: -4, r: 0.18 } };
  const shot = (x, y, reach = 10) => firstHit({
    ...eye, angle: Math.atan2(-x, 4), pitch: Math.atan2(y - eye.height, Math.hypot(x, 4)),
  }, [[2, dog]], reach);
  assert.equal(shot(0, 1.4), undefined);
  assert.equal(shot(0, 0.65, 3), undefined);
  assert.equal(shot(0.48, 0.91)?.head, true);
  assert.equal(shot(-0.43, 0.7)?.head, false);
  assert.equal(shot(0, 0.65)?.head, false);
  assert.equal(shot(0, 0.05), undefined);
});

test('a biting hound raises its hit area into view and keeps a clear head shot', async () => {
  const { hound } = await import('./hound.ts');
  const dog = hound(7, { x: 0, z: -0.85, speed: 1.1, lane: 0 }, () => {}, () => {});
  dog.pose(Math.PI / 13.6, 0, 0.85);
  const skull = dog.skull(), canine = dog.targets();
  const target = { ...at(0, -0.85, 1.18), skull, canine };
  assert.ok(skull.y > 1.28 && canine[0].y > 0.95);
  for (const point of [skull, canine[0]]) {
    const sight = { ...eye, angle: Math.atan2(-point.x, -point.z),
      pitch: Math.atan2(point.y - eye.height, Math.hypot(point.x, point.z)) };
    assert.equal(cover(sight, [target]), 1);
    assert.equal(firstHit(sight, [[1, target]], 2)?.head, point === skull);
  }
});

test('a posed head follows its jaw, crown, tilt and ground correction, without a second lift', () => {
  const hips = new Object3D(), head = new Object3D();
  hips.add(head);
  hips.position.set(0, 0.08, -4);
  head.position.set(0, 1.42, 0.3);
  const skull = headShape(head, new Vector3(0, 0.1, 0), new Vector3(0.1, 0.15, 0.125));
  const fire = (y, reach = 24) => firstHit({ ...eye, pitch: Math.atan2(y - eye.height, 3.7) },
    [[1, { ...at(0, -4, 1.46), skull: skull() }]], reach);
  assert.ok(Math.abs(skull().y - 1.6) < 1e-6);
  assert.ok(fire(1.47).head && fire(1.74).head);
  assert.equal(fire(1.78), undefined);
  assert.equal(fire(1.6, 3.5), undefined);
  assert.ok(fire(1.6, 3.65).head);
  head.rotation.z = Math.PI / 2;
  assert.equal(fire(1.74), undefined);
  assert.ok(fire(1.5).head);
});

test('body hits depend on size and a headshot ends either encounter immediately', () => {
  for (const [width, height, hp] of [[0.3, 1.7, 2], [0.37, 1.8, 3], [0.3, 1.88, 3]]) {
    const target = { hp: bodyHits(width, height) };
    assert.equal(target.hp, hp);
    assert.ok(takeHit(target, true));
    assert.equal(target.hp, 0);
  }
});
