// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Euler, Quaternion, Vector3 } from 'three';
import { measure, partNames, ragdoll } from './ragdoll.ts';

// A grown person made of boxes and tubes, 1.75 m tall.
const box = (x, low, high, back, front) =>
  [-x, x].flatMap((a) => [low, high].flatMap((b) => [back, front].map((c) => new Vector3(a, b, c))));
const tube = (length, r) =>
  Array.from({ length: 24 }, (_, i) =>
    new Vector3(r * Math.cos(i * 0.785), [-0.02, -length / 2, -length][i % 3], r * Math.sin(i * 0.785)));
const anchors = [[0, 0, 0], [0, 0.15, 0], [0, 0.187, -0.017], [0, 0.27, -0.02],
  ...[1, -1].flatMap((s) => [[0.2 * s, 0.196, -0.04], [0, -0.28, 0], [0.11 * s, -0.018, 0], [0, -0.375, 0], [0, -0.4, 0]]),
].map((at) => new Vector3(...at));
const leg = () => [tube(0.28, 0.05), tube(0.42, 0.042), tube(0.375, 0.075), tube(0.4, 0.055), box(0.045, -0.09, 0.02, -0.07, 0.19)];
const build = measure(anchors, [
  box(0.17, -0.1, 0.14, -0.12, 0.11), box(0.15, -0.02, 0.18, -0.11, 0.12),
  box(0.19, 0, 0.27, -0.12, 0.13), box(0.08, 0.05, 0.29, -0.07, 0.12), ...leg(), ...leg(),
]);
const floor = { n: new Vector3(0, 1, 0), d: 0 };

function drop(seed, { head = seed % 2 === 0, walls = [floor], others = [], blocks } = {}) {
  let state = seed * 7919 + 1;
  const chance = () => (state = (state * 48271) % 2147483647) / 2147483647;
  chance();
  const turn = (x, y, z) => new Quaternion().setFromEuler(new Euler(x, y, z)),
    stride = (chance() - 0.5) * 0.7;
  const turns = [turn(0, 0, 0.03), turn(0.1, 0, 0), turn(0.12, 0, 0), turn(-0.1, (chance() - 0.5) * 0.4, 0),
    ...[1, -1].flatMap((s) => [turn(-0.6 - chance() * 0.5, 0, 0.25 * s), turn(-0.7, -0.5 * s, -0.2 * s),
      turn(-0.1 + stride * s, 0, 0.03 * s), turn(0.25 + chance() * 0.3, 0, 0), turn(-0.1, 0, 0)])];
  const shot = {
    head,
    at: new Vector3((chance() - 0.5) * 0.3, head ? 1.6 : 1.1 + chance() * 0.3, 0.1),
    way: new Vector3((chance() - 0.5) * 0.3, 0, -1).multiplyScalar(head ? 5 + 14 * chance() : 60),
  };
  const body = ragdoll(build, new Vector3(0, 0.9, 0), turns, new Vector3(0, 0, 0.8), shot, walls, head ? 0.08 : 0.18, chance() * 2 - 1, blocks);
  let time = 0, fastest = 0, thuds = 0, thud = 0;
  while (!body.still && time < 5) {
    if (body.step(1 / 60, others)) {
      thuds++;
      thud = time;
    }
    time += 1 / 60;
    for (const { v } of body.parts) fastest = Math.max(fastest, v.length());
  }
  return { body, time, fastest, thuds, thud };
}
/** How far the skin of a body reaches along a direction that points into a wall. */
const deepest = (body, { n, d }) =>
  Math.max(...body.parts.flatMap(({ x, q, points }) => points.map((p) => d - n.dot(p.clone().applyQuaternion(q).add(x)))));

const falls = Array.from({ length: 60 }, (_, i) => drop(i + 1));

test('there is a left and a right of every limb', () => {
  assert.equal(partNames.length, 14);
  for (const name of partNames.filter((bone) => bone.endsWith('L'))) assert.ok(partNames.includes(name.slice(0, -1) + 'R'));
});
test('every body comes down, lies flat and stays in one piece', () => {
  for (const { body, time, fastest, thuds, thud } of falls) {
    assert.ok(fastest < 14, `${fastest} m/s`);
    assert.ok(time > 0.9 && time < 3.4, `rests after ${time} s`);
    assert.equal(thuds, 1);
    assert.ok(thud > 0.25 && thud < 1.2, `heard after ${thud} s`);
    for (const { x, q } of body.parts) {
      assert.ok(Number.isFinite(x.x + x.y + x.z + q.x + q.w));
      assert.ok(x.y < 0.62 && Math.hypot(x.x, x.z) < 3);
    }
    assert.ok(body.parts[0].x.y < 0.4, `hips ${body.parts[0].x.y} m high`);
    assert.ok(deepest(body, floor) < 0.02, `${deepest(body, floor)} m in the floor`);
    // The ends of a joint: the head stays on the chest and the feet on the shins.
    for (const [part, on] of [[3, 2], [8, 7], [13, 12]]) {
      const a = body.parts[on], b = body.parts[part];
      const socket = b.anchor.clone().sub(a.centre).applyQuaternion(a.q).add(a.x),
        end = b.centre.clone().negate().applyQuaternion(b.q).add(b.x);
      assert.ok(socket.distanceTo(end) < 0.03, `${partNames[part]} is ${socket.distanceTo(end)} m off`);
    }
  }
});
test('knees and elbows never bend the wrong way', () => {
  const turn = new Quaternion();
  for (const { body } of falls) for (const i of [5, 7, 10, 12]) {
    body.turn(i, turn);
    const bend = 2 * Math.atan2(turn.x, turn.w) * (i === 5 || i === 10 ? -1 : 1);
    assert.ok(Math.atan2(Math.sin(bend), Math.cos(bend)) > -0.35, `${partNames[i]} ${bend}`);
  }
});
test('no two falls are alike', () => {
  const places = new Set(falls.map(({ body }) => body.parts[3].x.toArray().map((v) => v.toFixed(1)).join()));
  assert.ok(places.size > 25, `${places.size} places for the head`);
});
test('a wall stops a body, and another body lies under it', () => {
  const wall = { n: new Vector3(0, 0, 1), d: -0.6 };
  for (let seed = 1; seed <= 12; seed++) assert.ok(deepest(drop(seed, { walls: [floor, wall] }).body, wall) < 0.05);
  // Somebody already lies across the place where the back comes down.
  const others = [-0.4, -0.2, 0, 0.2, 0.4].map((x) => ({ x, y: 0.12, z: -0.05, r: 0.13 }));
  const overlap = ({ body }) => Math.max(0, ...body.parts.flatMap(({ x, q, balls }) => balls.flatMap(({ at, r }) => {
    const middle = at.clone().applyQuaternion(q).add(x);
    return others.map((other) => r + other.r - middle.distanceTo(other));
  })));
  let through = 0;
  for (let seed = 2; seed <= 32; seed += 2) {
    through += overlap(drop(seed)) / 16;
    assert.ok(overlap(drop(seed, { others })) < 0.03, `fall ${seed} sinks ${overlap(drop(seed, { others }))} m into the other`);
  }
  assert.ok(through > 0.08, 'without the other body they would lie in the same place');
});
test('a body is stopped by a piece of wall and falls through the doorway beside it', () => {
  const u = new Vector3(1, 0, 0), v = new Vector3(0, 0, 1),
    piece = (u0, u1) => ({ u, v, u0, u1, v0: -0.8, v1: -0.6 }),
    points = ({ body }) => body.parts.flatMap(({ x, q, points }) => points.map((p) => p.clone().applyQuaternion(q).add(x))),
    inside = (p, { u0, u1, v0, v1 }) => Math.min(p.x - u0, u1 - p.x, p.z - v0, v1 - p.z);
  let through = 0;
  for (let seed = 1; seed <= 12; seed++) {
    for (const blocks of [[piece(-3, 3)], [piece(-3, -0.7), piece(0.7, 3)]]) {
      const all = points(drop(seed, { blocks }));
      for (const block of blocks) for (const p of all) assert.ok(inside(p, block) < 0.06, `${inside(p, block)} m in the wall`);
      if (blocks.length === 1) assert.ok(all.every((p) => p.z > -0.66), 'nothing reaches the other side');
      else if (all.some((p) => p.z < -0.9)) through++;
    }
  }
  assert.ok(through > 1, `${through} lie across the doorway`);
});
