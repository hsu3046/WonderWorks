// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CLOSE, doors, gateFor, hidden, keepInside, roomsFor, sill, solid, visible, wayOut, WINDOW_SIDE } from './ward.ts';

let seed = 7;
const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const eyes = Array.from({ length: 60 }, () => ({ x: rng() * 4.4 - 2.2, z: rng() * 44.6 - 22.3 }));
const blocked = ({ x, z }, margin = 0) =>
  solid.some((w) => x > w.x0 - margin && x < w.x1 + margin && z > w.z0 - margin && z < w.z1 + margin);
/** Whether a straight line crosses a wall. */
const crosses = (a, b) => Array.from({ length: 401 }, (_, i) => i / 400)
  .some((t) => blocked({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }));
const starts = (eye) => [
  ...[-1, 1].filter((end) => Math.abs(end * 23.9 - eye.z) > CLOSE).map((end) => ({ end })),
  ...roomsFor(eye).map((door) => ({ door })),
];

test('nobody starts where the player can see it', () => {
  for (const eye of eyes) for (const from of starts(eye)) for (let i = 0; i < 6; i++) {
    const p = hidden(eye, from, rng);
    assert.ok(Math.hypot(p.x - eye.x, p.z - eye.z) >= CLOSE);
    assert.ok(!visible(eye, p), `${JSON.stringify(from)} seen from ${eye.x} ${eye.z}`);
    // Both shoulders and the middle are behind a wall.
    for (const s of [-0.25, 0, 0.25]) assert.ok(crosses(eye, { x: p.x + s, z: p.z }) && crosses(eye, { x: p.x, z: p.z + s }));
    assert.ok(!blocked(p, 0.2), 'and it does not stand in one');
  }
});
test('even a run of unlucky rolls leaves room to react beside the nearest allowed doorway', () => {
  const door = doors[5];
  for (const x of [-2.22, 2.22]) for (const side of [-1, 1]) {
    const eye = { x, z: door + side * (CLOSE + 0.01) };
    const p = hidden(eye, { door }, () => side > 0 ? 0.999 : 0);
    assert.ok(!visible(eye, p) && !keepInside({ ...p }));
    assert.ok(Math.hypot(p.x - eye.x, p.z - eye.z) >= CLOSE);
  }
});
test('everybody finds the way into the corridor without walking through a wall', () => {
  for (const eye of eyes.slice(0, 20)) for (const from of starts(eye)) {
    const p = hidden(eye, from, rng);
    let steps = 0;
    for (let goal; (goal = wayOut(p)); steps++) {
      assert.ok(steps < 700, `lost at ${p.x} ${p.z}`);
      const far = Math.hypot(goal.x - p.x, goal.z - p.z);
      p.x += ((goal.x - p.x) / far) * 0.02;
      p.z += ((goal.z - p.z) / far) * 0.02;
      assert.ok(!blocked(p, 0.15), `in a wall at ${p.x} ${p.z}`);
      assert.equal(keepInside({ ...p }), false, `off the floor at ${p.x} ${p.z}`);
    }
    assert.ok(Math.abs(p.x) <= 2.13 && Math.abs(p.z) <= 22.6);
  }
});
test('whoever is pushed into a wall comes back out on the same side', () => {
  for (const [p, goal] of [
    [{ x: 2.4, z: doors[3] + 1.5 }, { x: 2.13, z: doors[3] + 1.5 }],
    [{ x: 2.9, z: doors[3] + 1.5 }, { x: 3, z: doors[3] + 1.5 }],
    [{ x: 2.6, z: doors[3] + 0.5 }, { x: 2.6, z: doors[3] + 0.35 }],
    [{ x: 1.3, z: 23.9 }, { x: 1.15, z: 23.9 }],
    [{ x: 4, z: -24.3 }, { x: 4, z: -24.5 }],
  ]) {
    assert.equal(keepInside(p), true);
    assert.ok(Math.hypot(p.x - goal.x, p.z - goal.z) < 1e-9, JSON.stringify(p));
    assert.equal(keepInside(p), false);
  }
});
test('the windows stop the widest measured arm swing and a falling body before the lip of the sill', () => {
  const lip = sill.x + (sill.width * Math.cos(sill.tilt) + sill.thickness * Math.abs(Math.sin(sill.tilt))) / 2;
  for (let z = -22.5; z <= 22.5; z += 0.25) {
    const p = { x: -2.15, z };
    assert.ok(keepInside(p));
    assert.ok(p.x - 0.78 > lip && p.z === z);
    assert.ok(!keepInside(p));
  }
  assert.ok(WINDOW_SIDE.falling - 0.06 > lip);
  assert.ok(WINDOW_SIDE.walking - WINDOW_SIDE.player < 0.82);
  assert.equal(keepInside({ x: -4, z: 26 }), false, 'the hall behind a gate has no sill');
});
test('a line of sight ends at a wall and goes through a doorway', () => {
  const door = doors[5];
  assert.ok(visible({ x: 0, z: door }, { x: 4, z: door }));
  assert.ok(!visible({ x: 0, z: door - 8 }, { x: 3.3, z: door - 1.4 }));
  assert.ok(visible({ x: 0, z: 0 }, { x: 0, z: 26 }) && !visible({ x: 0, z: 0 }, { x: 4, z: 26 }));
  for (const eye of eyes) assert.ok(visible(eye, { x: 2.1, z: 0 }));
});
test('a wave comes from ahead, but never from right beside the player nor from the far end of the ward', () => {
  assert.equal(gateFor({ x: 0, z: -7.4, angle: 0 }), -1);
  assert.equal(gateFor({ x: 0, z: 0, angle: Math.PI }), 1);
  assert.equal(gateFor({ x: 0, z: -20, angle: 0 }), 1);
  assert.equal(gateFor({ x: 0, z: 10, angle: 0 }), 1);
  for (const eye of eyes) {
    assert.ok(roomsFor(eye).length >= 2);
    for (const door of roomsFor(eye)) assert.ok(Math.abs(door - eye.z) > CLOSE);
  }
});
