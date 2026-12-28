// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BACK, clear, CLOSE, doors, END, gateFor, halfOf, hidden, keepInside, keepPlayer, placeOf, ROOM, rooms, route, sill, solid, spaces, visible, ways, waysFor, WINDOW_SIDE } from './ward.ts';

let seed = 7;
const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
/** Everywhere the player can be: half of them in the corridor and half in a room or a passage. */
const eyes = Array.from({ length: 90 }, (_, i) => {
  const p = { x: rng() * 4.4 - 2.2, z: rng() * 44.6 - 22.3 };
  if (i % 2) {
    const { x0, x1, z0, z1 } = spaces[i % spaces.length];
    Object.assign(p, { x: x0 + rng() * (x1 - x0), z: z0 + rng() * (z1 - z0) });
  }
  keepPlayer(p);
  return p;
});
const blocked = ({ x, z }, margin = 0) =>
  solid.some((w) => x > w.x0 - margin && x < w.x1 + margin && z > w.z0 - margin && z < w.z1 + margin);
/** Whether a straight line crosses a wall. */
const crosses = (a, b) => Array.from({ length: 401 }, (_, i) => i / 400)
  .some((t) => blocked({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }));
const starts = (eye) => [
  ...[-1, 1].filter((end) => Math.abs(end * 23.9 - eye.z) > CLOSE).map((end) => ({ end })),
  ...waysFor(eye).map((door) => ({ door })),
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
test('even a run of unlucky rolls starts out of sight behind the nearest allowed swing doors', () => {
  for (const door of ways) for (const x of [-2.22, 2.22]) for (const side of [-1, 1]) for (const roll of [0, 0.999]) {
    const eye = { x, z: door + side * 3.01 };
    if (Math.abs(eye.z) > 22.3) continue;
    const p = hidden(eye, { door }, () => roll);
    assert.ok(!visible(eye, p) && !keepInside({ ...p }));
    assert.ok(Math.hypot(p.x - eye.x, p.z - eye.z) >= CLOSE);
  }
});
test('nobody starts in a room, and every room has a doorway of its own', () => {
  for (const eye of eyes) for (const from of starts(eye)) {
    const p = hidden(eye, from, rng);
    assert.ok(!spaces.some(({ x0, x1, z0, z1 }) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1));
    if (from.door !== undefined) assert.ok(p.x > ROOM && p.x < BACK && ways.includes(from.door));
  }
  assert.equal(rooms.flatMap((room) => room.doors).length + ways.length, doors.length);
  assert.ok(rooms.length >= 5 && rooms.some((room) => room.doors.length === 2));
  for (const { doors: own, z0, z1 } of spaces) for (const door of own) assert.ok(door - halfOf(door) > z0 && door + halfOf(door) < z1);
});
test('everybody finds the way to the player without walking through a wall', () => {
  for (const eye of eyes) for (const from of starts(eye)) {
    const p = hidden(eye, from, rng);
    let steps = 0;
    for (let goal; (goal = route(p, eye)); steps++) {
      assert.ok(steps < 4000, `lost at ${p.x} ${p.z} on the way to ${eye.x} ${eye.z}`);
      const far = Math.hypot(goal.x - p.x, goal.z - p.z);
      assert.ok(far > 1e-6, `stuck at ${p.x} ${p.z} on the way to ${eye.x} ${eye.z}`);
      p.x += ((goal.x - p.x) / far) * 0.02;
      p.z += ((goal.z - p.z) / far) * 0.02;
      assert.ok(!blocked(p, 0.15), `in a wall at ${p.x} ${p.z}`);
      assert.equal(keepInside({ ...p }), false, `off the floor at ${p.x} ${p.z}`);
    }
    assert.equal(placeOf(p, 2.13) < 0, placeOf(eye) < 0);
    if (placeOf(eye) >= 0) assert.equal(placeOf(p, 2.13), placeOf(eye));
  }
});
test('the player walks into every room and stops in front of the swing doors', () => {
  const walk = (from, to) => {
    const p = { ...from };
    for (let i = 0; i < 400; i++) {
      const was = { ...p };
      p.x += (to.x - from.x) / 400;
      p.z += (to.z - from.z) / 400;
      keepPlayer(p, was);
      assert.ok(!blocked(p, 0.2));
    }
    return p;
  };
  for (const { doors: own, way, z0, z1 } of spaces) for (const door of own) {
    const inside = walk({ x: 0, z: door }, { x: 12, z: door });
    assert.ok(Math.abs(inside.x - (way ? ROOM - 0.8 : ROOM - 0.3)) < 1e-9);
    // Beside the doorway there is a wall, on both sides of it.
    for (const side of [z0 + 0.35, z1 - 0.35]) if (Math.abs(side - door) > halfOf(door) && Math.abs(side) < 22.3) {
      assert.ok(walk({ x: 0, z: side }, { x: 6, z: side }).x < 2.3);
      assert.ok(walk({ x: 4, z: side }, { x: -2, z: side }).x > 2.9);
    }
  }
});
test('no push carries anybody through a wall', () => {
  for (const { z0, z1 } of spaces) {
    const was = { x: 4.5, z: z1 - 0.3 };
    for (const far of [0.2, 0.5, 0.75, 1.1]) {
      const p = { x: 4.5, z: was.z + far };
      assert.ok(keepInside(p, was));
      assert.ok(p.z > z0 && p.z < z1, `${far}`);
    }
  }
  const p = { x: 2.13 + 0.7, z: doors[3] + 1.6 }, was = { x: 2.13, z: doors[3] + 1.6 };
  assert.ok(keepInside(p, was) && p.x <= 2.13);
  assert.ok(clear(was, p));
});
test('whoever is pushed into a wall comes back out on the same side', () => {
  for (const [p, goal] of [
    [{ x: 2.4, z: doors[3] + 1.1 }, { x: 2.13, z: doors[3] + 1.1 }],
    [{ x: 2.95, z: doors[4] + 1.5 }, { x: 3, z: doors[4] + 1.5 }],
    [{ x: 2.6, z: doors[4] + 0.5 }, { x: 2.6, z: doors[4] + 0.35 }],
    [{ x: 2.6, z: doors[3] + 0.8 }, { x: 2.6, z: doors[3] + 0.6 }],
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
  assert.ok(!visible({ x: 0, z: door - 8 }, { x: 3.3, z: door - 0.9 }));
  // From one room nobody is seen in the next.
  assert.ok(!visible({ x: 4, z: doors[4] }, { x: 4, z: doors[5] }));
  assert.ok(visible({ x: 0, z: 0 }, { x: 0, z: 26 }) && !visible({ x: 0, z: 0 }, { x: 4, z: 26 }));
  for (const eye of eyes) if (eye.x < 2.3) assert.ok(visible(eye, { x: 2.1, z: 0 }));
});
test('a wave comes from ahead, but never from right beside the player nor from the far end of the ward', () => {
  assert.equal(gateFor({ x: 0, z: -7.4, angle: 0 }), -1);
  assert.equal(gateFor({ x: 0, z: 0, angle: Math.PI }), 1);
  assert.equal(gateFor({ x: 0, z: -20, angle: 0 }), 1);
  assert.equal(gateFor({ x: 0, z: 10, angle: 0 }), 1);
  for (const eye of eyes) {
    // Enough for the largest group, wherever the player is.
    assert.ok(waysFor(eye, 3).length >= 3);
    for (const door of waysFor(eye, 4)) assert.ok(Math.abs(door - eye.z) > 3 && Math.hypot(ROOM - eye.x, door - eye.z) > 6.5);
  }
});
