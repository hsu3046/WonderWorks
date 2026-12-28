// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { inReach, pursue, separateCrowd, turns } from './crowd.ts';
import { AROUND, barrier, blocks, footprint, freeSpot, nookOf, overturn, pieces, shapes, stepAround } from './furniture.ts';
import { doors, END, GATE, halfOf, hidden, keepInside, keepPlayer, placeOf, ROOM, rooms, spaces, WALL, ways, WINDOW_SIDE } from './ward.ts';

const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const walk = { x0: WINDOW_SIDE.player, z: 22.3 };
const corridor = blocks.filter(({ place }) => place < 0);
/** Where the player ends up who wants to stand there. */
const stand = (x, z) => {
  const p = { x, z };
  for (let i = 0; i < 3; i++) {
    keepPlayer(p);
    stepAround(p, AROUND.player);
  }
  return p;
};
const inside = (p, margin = 0) => blocks.some(({ x0, x1, z0, z1, place }) =>
  place === placeOf(p) && Math.abs(p.z) < END && p.x > x0 - margin && p.x < x1 + margin && p.z > z0 - margin && p.z < z1 + margin);

test('everything has a shape, and what stands in the corridor keeps to its own side', () => {
  for (const { kind } of pieces) assert.ok(shapes[kind], kind);
  assert.ok(corridor.length > 9 && blocks.length > corridor.length + 5);
  for (const { x0, x1 } of corridor) assert.ok((x1 === WALL && x0 > 0.9) || (x0 < -WALL && x1 < -0.9), `${x0} to ${x1}`);
});

test('nothing stands in a doorway, in a gate or in the way of its wings', () => {
  for (const { x1, z0, z1 } of corridor) {
    assert.ok(Math.max(-z0, z1) < END - 1.2, `${z0} to ${z1} is too close to a gate`);
    if (x1 !== WALL) continue;
    for (const door of doors) assert.ok(z1 + 0.05 < door - halfOf(door) || z0 - 0.05 > door + halfOf(door), `${z0} to ${z1} is in the door at ${door}`);
  }
  assert.ok(GATE.half > 1);
});

test('the player always gets past, with room for two people', () => {
  for (let z = -walk.z; z <= walk.z; z += 0.05) {
    let from = walk.x0,
      to = 2.13;
    for (const { x0, x1, z0, z1 } of corridor)
      if (z > z0 - AROUND.player && z < z1 + AROUND.player) {
        if (x1 === WALL) to = Math.min(to, x0 - AROUND.player);
        else from = Math.max(from, x1 + AROUND.player);
      }
    assert.ok(to - from > 1.5, `only ${(to - from).toFixed(2)} m at ${z.toFixed(2)}`);
  }
});

test('stepping aside ends beside a piece and changes nothing anywhere else', () => {
  for (let x = -2; x <= 7; x += 0.1)
    for (let z = -22; z <= 20; z += 0.1) {
      const p = { x, z };
      keepPlayer(p);
      const was = { ...p },
        moved = stepAround(p, 0.3);
      if (!moved) assert.deepEqual(p, was);
      assert.ok(!inside(p, 0.299), `${x}, ${z}`);
    }
  // A room behind the wall is another place.
  for (const { z0, z1 } of corridor) assert.equal(stepAround({ x: 3.2, z: (z0 + z1) / 2 }, 0.3), false);
});

test('in every room the player gets from the doorway to the furniture', () => {
  for (const [i, room] of spaces.entries()) {
    if (room.way) continue;
    const own = blocks.filter(({ place }) => place === i);
    assert.ok(own.length, `nothing stands in room ${i}`);
    // The floor in front of everything is as wide as two people.
    for (const { x0 } of own) assert.ok(x0 - room.x0 > 1.9, `${x0}`);
  }
});

test('whoever comes in from anywhere reaches the player anywhere without walking through a piece', () => {
  const rng = random(77),
    slow = [];
  for (let run = 0; run < 700; run++) {
    // A third of the players hide in the corners beside the furniture.
    const near = blocks[Math.floor(rng() * blocks.length)],
      player =
        run % 3
          ? stand(run % 2 ? -2.3 + 4.6 * rng() : 3 + 4.4 * rng(), -22 + 42 * rng())
          : stand(near.place < 0 ? (near.right ? 2.3 : -2.3) : 6.6, rng() < 0.5 ? near.z0 - 0.35 : near.z1 + 0.35),
      from = rng() < 0.4 ? { end: rng() < 0.5 ? -1 : 1 } : { door: ways[Math.floor(rng() * ways.length)] },
      p = { ...hidden(player, from, rng) },
      lane = -1.4 + 3.2 * rng(),
      far = Math.hypot(p.x - player.x, p.z - player.z),
      dt = 1 / 30;
    let seconds = 0;
    for (; seconds < 90 && !inReach(p, player); seconds += dt) {
      pursue(p, player, 1, lane, dt);
      separateCrowd([p], [player]);
      assert.ok(!inside(p), `inside a piece at ${p.x}, ${p.z}`);
    }
    if (seconds > 12 + far * 1.35) slow.push({ from, player, p, lane, far, seconds });
  }
  assert.equal(slow.length, 0, JSON.stringify(slow.slice(0, 4)));
});

test('a crowd squeezes past the narrowest places', () => {
  for (const { x0, x1, z0, z1 } of corridor) {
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

test('a crowd reaches the player in any room without a jam in the doorway', () => {
  const rng = random(5),
    times = [];
  for (let run = 0; run < 260; run++) {
    const i = run % spaces.length,
      { doors: own, z0, z1 } = spaces[i],
      player = stand(3.2 + 3.4 * rng(), z0 + 0.3 + rng() * (z1 - z0 - 0.6)),
      crowd = Array.from({ length: 8 }, () => ({ x: -1.4 + 3 * rng(), z: Math.max(-22, own[0] - 4 + 8 * rng()), speed: 1 + 0.2 * rng(), lane: -1.4 + 3 * rng() }));
    let seconds = 0;
    for (let reached = false; !reached && seconds < 20; seconds += 1 / 30) {
      const { first, behind } = turns(crowd, player);
      for (const p of crowd) if (pursue(p, player, p.speed, p.lane, 1 / 30, behind.get(p)).attacking) reached = true;
      separateCrowd(crowd, [player], first);
      for (const p of crowd) assert.ok(!keepInside({ ...p }) && !inside(p), `run ${run} at ${p.x}, ${p.z}`);
    }
    times.push(seconds);
  }
  assert.ok(Math.max(...times) < 14, `${Math.max(...times).toFixed(1)} s in run ${times.indexOf(Math.max(...times))}`);
});

test('nobody is safe between two beds', () => {
  const rng = random(91);
  let nooks = 0;
  for (const [i, room] of spaces.entries()) {
    const own = blocks.filter(({ place }) => place === i).sort((a, b) => a.z0 - b.z0);
    for (const [k, { z1 }] of own.slice(0, -1).entries()) {
      const z = (z1 + own[k + 1].z0) / 2;
      if (own[k + 1].z0 - z1 > 1.6) continue;
      nooks++;
      assert.ok(nookOf(stand(6.8, z)), `${z}`);
      for (let run = 0; run < 40; run++) {
        const player = stand(5.8 + 1.4 * rng(), z + 0.3 * (rng() - 0.5));
        let crowd = Array.from({ length: 2 + (run % 5) }, () => ({ x: -1.2 + 2.6 * rng(), z: room.doors[0] - 3 + 6 * rng(), speed: 1 + 0.4 * rng(), lane: -1.4 + 3 * rng(), held: 0 })),
          idle = 0;
        // Everybody who has got hold of the player for a moment is shot, and the next one has to come in.
        for (let t = 0; t < 60 && crowd.length; t += 1 / 30) {
          const { first, behind } = turns(crowd, player);
          for (const p of crowd) pursue(p, player, p.speed, p.lane, 1 / 30, behind.get(p));
          separateCrowd(crowd, [player], first);
          for (const p of crowd) if (inReach(p, player)) p.held += 1 / 30;
          const waiting = crowd.some((p) => Math.hypot(p.x - player.x, p.z - player.z) < 2.4) && !crowd.some((p) => inReach(p, player));
          idle = waiting ? idle + 1 / 30 : 0;
          assert.ok(idle < 5, `nobody comes in at ${player.x.toFixed(2)}, ${player.z.toFixed(2)}, run ${run}`);
          crowd = crowd.filter(({ held }) => held < 0.5);
        }
        assert.equal(crowd.length, 0);
      }
    }
  }
  assert.ok(nooks > 3, `${nooks} narrow places`);
  assert.equal(nookOf({ x: 0, z: -5.6 }), undefined);
});

test('what lies in a room lies on the free floor, where the player can get at it', () => {
  let seed = 5;
  const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (const room of rooms)
    for (let i = 0; i < 200; i++) {
      const p = freeSpot(room, rng);
      assert.ok(p.x > 3.6 && p.x < ROOM - 0.5 && p.z > room.z0 + 0.5 && p.z < room.z1 - 0.5, JSON.stringify(p));
      assert.ok(!stepAround({ ...p }, 0.4), JSON.stringify(p));
      assert.ok(!keepPlayer({ ...p }), JSON.stringify(p));
    }
});

test('the fallen bed lies somewhere else every time, and leaves the doorways and one way past it free', () => {
  const start = { x: 0, z: -5.6 },
    seen = { left: 0, right: 0, places: new Set() };
  for (let seed = 1; seed <= 400; seed++) {
    const count = blocks.filter(({ piece }) => !piece).length;
    overturn(random(seed * 7919), start);
    assert.equal(blocks.length, count + 1);
    const { x0, x1, z0, z1, right } = blocks.find(({ piece }) => piece === barrier);
    seen[right ? 'right' : 'left']++;
    seen.places.add(Math.round(z0 / 2));
    assert.ok(z0 > start.z + 1.8 || z1 < start.z - 1.8, `beside the player: ${z0}`);
    if (right) for (const door of doors) assert.ok(z0 > door + halfOf(door) + 0.3 || z1 < door - halfOf(door) - 0.3, `in the doorway ${door}`);
    // Two abreast for the crowd, and more than enough for the player.
    const free = right ? x0 - AROUND.others - WINDOW_SIDE.walking : 2.13 - x1 - AROUND.others;
    assert.ok(free > 1.05 && free < 2.4, `${free}`);
    for (const other of corridor) if (other.right !== right) assert.ok(other.z0 > z1 + 0.85 || other.z1 < z0 - 0.85);
  }
  assert.ok(seen.left > 15 && seen.right > 15 && seen.places.size > 5, JSON.stringify([seen.left, seen.right, seen.places.size]));
});
test('a crowd gets past the bed to the player on the other side', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const rng = random(seed * 104729);
    overturn(rng, { x: 0, z: -5.6 });
    const { z0, z1 } = blocks.find(({ piece }) => piece === barrier);
    for (const side of [-1, 1]) {
      const player = stand(-1.2 + 2.4 * rng(), side > 0 ? z1 + 0.4 + 2 * rng() : z0 - 0.4 - 2 * rng()),
        crowd = Array.from({ length: 6 }, (_, i) => ({ x: -1.4 + 0.6 * i, z: (side > 0 ? z0 : z1) - side * (3 + 1.2 * (i % 3)) }));
      let touched = false;
      for (let t = 0; t < 14 && !touched; t += 1 / 20) {
        const { first, behind } = turns(crowd, player);
        for (const p of crowd) touched ||= pursue(p, player, 1.3, 0, 1 / 20, behind.get(p)).attacking;
        separateCrowd(crowd, [player], first);
        for (const p of crowd) assert.ok(!inside(p, AROUND.others - 0.05), JSON.stringify(p));
      }
      assert.ok(touched, `seed ${seed}, side ${side}, player ${JSON.stringify(player)}`);
    }
  }
});
