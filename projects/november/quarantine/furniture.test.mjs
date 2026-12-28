// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { inReach, pursue, separateCrowd } from './crowd.ts';
import { AROUND, blocks, footprint, pieces, shapes, stepAround } from './furniture.ts';
import { DOOR, doors, END, GATE, hidden, WALL, WINDOW_SIDE } from './ward.ts';

const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const walk = { x0: WINDOW_SIDE.player, x1: 2.22, z: 22.3 };
/** Where the player can be: what `main.ts` leaves of the corridor. */
const stand = (x, z) => {
  const p = { x: Math.min(walk.x1, Math.max(walk.x0, x)), z: Math.min(walk.z, Math.max(-walk.z, z)) };
  stepAround(p, AROUND.player);
  return p;
};

test('everything has a shape, and what stands in the corridor keeps to its own side', () => {
  for (const { kind } of pieces) assert.ok(shapes[kind], kind);
  assert.ok(blocks.length > 9);
  for (const { x0, x1 } of blocks) assert.ok((x1 === WALL && x0 > 0.9) || (x0 < -WALL && x1 < -0.9), `${x0} to ${x1}`);
});

test('nothing stands in a doorway, in a gate or in the way of its wings', () => {
  for (const { x1, z0, z1 } of blocks) {
    assert.ok(Math.max(-z0, z1) < END - 1.2, `${z0} to ${z1} is too close to a gate`);
    if (x1 !== WALL) continue;
    for (const door of doors) assert.ok(z1 + 0.05 < door - DOOR.half || z0 - 0.05 > door + DOOR.half, `${z0} to ${z1} is in the door at ${door}`);
  }
  assert.ok(GATE.half > 1);
});

test('the player always gets past, with room for two people', () => {
  for (let z = -walk.z; z <= walk.z; z += 0.05) {
    let from = walk.x0,
      to = 2.13;
    for (const { x0, x1, z0, z1 } of blocks)
      if (z > z0 - AROUND.player && z < z1 + AROUND.player) {
        if (x1 === WALL) to = Math.min(to, x0 - AROUND.player);
        else from = Math.max(from, x1 + AROUND.player);
      }
    assert.ok(to - from > 1.5, `only ${(to - from).toFixed(2)} m at ${z.toFixed(2)}`);
  }
});

test('stepping aside ends beside a piece and changes nothing anywhere else', () => {
  for (let x = -2; x <= 2.4; x += 0.1)
    for (let z = -22; z <= 22; z += 0.1) {
      const p = { x, z },
        moved = stepAround(p, 0.3);
      if (!moved) assert.deepEqual(p, { x, z });
      else assert.ok(!blocks.some(({ x0, x1, z0, z1 }) => p.x > x0 - 0.299 && p.x < x1 + 0.299 && p.z > z0 - 0.299 && p.z < z1 + 0.299), `${x}, ${z}`);
    }
  // A room behind the wall is another place.
  for (const { z0, z1 } of blocks) assert.equal(stepAround({ x: 3.4, z: (z0 + z1) / 2 }, 0.3), false);
});

test('whoever comes in from anywhere reaches the player anywhere without walking through a piece', () => {
  const rng = random(77),
    slow = [];
  for (let run = 0; run < 700; run++) {
    // A third of the players hide in the corners beside the furniture.
    const near = blocks[Math.floor(rng() * blocks.length)],
      player =
        run % 3
          ? stand(-2.3 + 4.6 * rng(), -22 + 44 * rng())
          : stand(near.x1 === WALL ? 2.3 : -2.3, rng() < 0.5 ? near.z0 - 0.3 : near.z1 + 0.3),
      from = rng() < 0.4 ? { end: rng() < 0.5 ? -1 : 1 } : { door: doors[Math.floor(rng() * doors.length)] },
      p = { ...hidden(player, from, rng) },
      lane = -1.4 + 3.2 * rng(),
      far = Math.hypot(p.x - player.x, p.z - player.z),
      dt = 1 / 30;
    let seconds = 0;
    for (; seconds < 90 && !inReach(p, player); seconds += dt) {
      pursue(p, player, 1, lane, dt);
      separateCrowd([p], [player]);
      if (p.x < WALL && Math.abs(p.z) < END)
        assert.ok(!blocks.some(({ x0, x1, z0, z1 }) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1), `inside a piece at ${p.x}, ${p.z}`);
    }
    if (seconds > 7 + far * 1.35) slow.push({ from, player, p, lane, far, seconds });
  }
  assert.deepEqual(slow, []);
});

test('a crowd squeezes past the narrowest places', () => {
  for (const { x0, x1, z0, z1 } of blocks) {
    const right = x1 === WALL,
      player = stand(right ? 1.9 : -1.9, z0 - 2.2),
      crowd = Array.from({ length: 6 }, (_, i) => ({ x: right ? 1.6 - (i % 2) * 1.2 : -1.3 + (i % 2) * 1.2, z: Math.min(22, z1 + 1.5 + Math.floor(i / 2) * 1.25) }));
    let seconds = 0;
    for (; seconds < 25 && !crowd.some((p) => inReach(p, player)); seconds += 1 / 30) {
      for (const [i, p] of crowd.entries()) pursue(p, player, 1, (i % 3) - 1, 1 / 30);
      separateCrowd(crowd, [player]);
    }
    assert.ok(seconds < 14, `${seconds.toFixed(1)} s past ${x0.toFixed(1)}, ${z0.toFixed(1)}`);
  }
});

test('what stands in a room leaves the floor free on which people start and walk', () => {
  for (const piece of pieces) {
    if (piece.x < WALL || !shapes[piece.kind].body) continue;
    const { x0, z0, z1 } = footprint(piece),
      door = doors.reduce((best, one) => (Math.abs(one - piece.z) < Math.abs(best - piece.z) ? one : best));
    if (Math.abs(piece.z) > END) continue;
    assert.ok(x0 > 4.55 || z1 < door - 1 || z0 > door + 1, `${piece.kind} at ${piece.x.toFixed(2)}, ${piece.z.toFixed(2)}`);
  }
});
