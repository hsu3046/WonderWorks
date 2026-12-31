// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { inReach, limitPlayerStep, pursue, separateCrowd, spacing } from './crowd.ts';
import { doors, keepInside, WINDOW_SIDE } from './ward.ts';

test('a second of contact nudges a zombie only 8 cm at walking and sprint speeds', () => {
  for (const fps of [10, 30, 60, 144]) for (const speed of [3.1, 5.2]) {
    const player = { x: 0, z: 0 }, enemy = { x: 0, z: 0.82 };
    for (let i = 0; i < fps; i++) {
      const was = { ...player };
      player.z += speed / fps;
      limitPlayerStep(player, was, [enemy], 1 / fps);
      pursue(enemy, player, 1, 0, 1 / fps);
      separateCrowd([enemy], [player]);
    }
    assert.ok(Math.abs(enemy.z - 0.9) < 1e-6);
    assert.ok(Math.abs(player.z - 0.08) < 1e-6);
    assert.ok(inReach(enemy, player));
  }
});

test('contact preserves the approach, sidestep and retreat without squeezing past a pinned enemy', () => {
  const was = { x: 0, z: 0 }, enemy = { x: 0, z: 0.92 };
  const next = { x: 0.1, z: 0.24 };
  limitPlayerStep(next, was, [enemy], 0.05);
  assert.ok(Math.abs(next.z - 0.104) < 1e-6);
  assert.equal(next.x, 0.1);
  enemy.z = 0.8;
  for (const z of [-0.2, 0, 0.2]) {
    const step = { x: 0.04, z };
    limitPlayerStep(step, was, [enemy], 0.05);
    assert.equal(step.x, 0.04);
    assert.ok(Math.abs(step.z - Math.min(z, 0)) < 1e-8);
  }
});

function check(bodies, players, tolerance) {
  for (const [i, a] of bodies.entries()) {
    assert.equal(keepInside({ ...a }), false, `${a.x} ${a.z}`);
    for (const b of bodies.slice(i + 1)) {
      const gap = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(gap >= spacing - tolerance, 'neighbours too close: ' + gap);
    }
    for (const p of players) assert.ok(Math.hypot(a.x - p.x, a.z - p.z) >= 0.82 - tolerance);
  }
}

test('simultaneous spawns separate even at identical coordinates', () => {
  const bodies = Array.from({ length: 18 }, () => ({ x: 0, z: 19 }));
  separateCrowd(bodies, [], undefined, 64);
  check(bodies, [], 0.01);
});

test('a crowd in front of a doorway or a gate does not squeeze through the wall', () => {
  for (const [x, z] of [[2, 3], [2.8, 2.4], [0.9, 23.6], [0, 24.4]]) {
    const bodies = Array.from({ length: 12 }, (_, i) => ({ x: x + (i % 3) * 0.05, z: z + (i % 4) * 0.05 }));
    separateCrowd(bodies, [], undefined, 64);
    for (const p of bodies) assert.equal(keepInside({ ...p }), false, `${p.x} ${p.z}`);
  }
});

test('a full wave cannot stack up against a player or the corridor walls', () => {
  for (const player of [
    { x: 0, z: 0 },
    { x: 2.22, z: -22.3 },
    { x: WINDOW_SIDE.player, z: -22.3 },
  ]) {
    const bodies = Array.from({ length: 18 }, (_, i) => ({
      x: ((i % 5) - 2) * 0.78,
      z: player.z + 2 + Math.floor(i / 5) * 0.9,
    }));
    for (let frame = 0; frame < 320; frame++) {
      for (const a of bodies) {
        const d = Math.hypot(a.x - player.x, a.z - player.z);
        if (d <= 0.84) continue;
        a.x += ((player.x - a.x) / d) * 0.075;
        a.z += ((player.z - a.z) / d) * 0.095;
      }
      separateCrowd(bodies, [player]);
      // Right beside a doorway some are pressed into it, a little closer to each other.
      check(bodies, [player], player.x ? 0.085 : 0.055);
    }
  }
});

test('a front row can reach the player at the window without stacking or pushing arms into the sill', () => {
  const player = { x: WINDOW_SIDE.player, z: -22.3 };
  const bodies = Array.from({ length: 18 }, (_, i) => ({
    x: (i % 3 - 1) * 1.25, z: -20 + 1.3 * Math.floor(i / 3),
  }));
  let contact = 0, longest = 0;
  for (let frame = 0; frame < 200; frame++) {
    for (const a of bodies) pursue(a, player, 2.4, 0, 1 / 30);
    separateCrowd(bodies, [player]);
    check(bodies, [player], 0.065);
    for (const a of bodies) assert.ok(a.x >= WINDOW_SIDE.walking);
    const front = bodies.filter((a) => inReach(a, player));
    assert.ok(front.length < 4);
    contact = front.length ? contact + 1 : 0;
    longest = Math.max(longest, contact);
  }
  assert.ok(longest >= 30);
});

test('a visible shoulder behind the door frame cannot hit through the wall', () => {
  const z = doors[5], attacker = { x: 2.92, z: z + 0.95 };
  assert.ok(!inReach(attacker, { x: 2.22, z: z + 0.9 }));
  assert.ok(inReach({ x: 2.92, z }, { x: 2.22, z }));
  assert.ok(!inReach({ x: 0, z: 1 }, { x: 0, z: 0 }));
});
