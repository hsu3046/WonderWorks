// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { separateCrowd, spacing, reserveLanding } from './crowd.ts';

function check(bodies, players, tolerance) {
  for (const [i, a] of bodies.entries()) {
    assert.ok(Math.abs(a.x) <= 2.13 && Math.abs(a.z) <= 23.43);
    for (const b of bodies.slice(i + 1)) {
      const gap = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(gap >= spacing - tolerance, 'neighbours too close: ' + gap);
    }
    for (const p of players) assert.ok(Math.hypot(a.x - p.x, a.z - p.z) >= 0.67 - tolerance);
  }
}

test('simultaneous spawns separate even at identical coordinates', () => {
  const bodies = Array.from({ length: 18 }, () => ({ x: 0, z: 19 }));
  separateCrowd(bodies, [], 64);
  check(bodies, [], 0.01);
});

test('a full wave cannot stack up against a player or the corridor walls', () => {
  for (const player of [
    { x: 0, z: 0 },
    { x: 2.22, z: -22.9 },
  ]) {
    const bodies = Array.from({ length: 18 }, (_, i) => ({
      x: ((i % 5) - 2) * 0.78,
      z: player.z + 2 + Math.floor(i / 5) * 0.9,
    }));
    for (let frame = 0; frame < 320; frame++) {
      for (const a of bodies) {
        const d = Math.hypot(a.x - player.x, a.z - player.z);
        if (d <= 0.68) continue;
        a.x += ((player.x - a.x) / d) * 0.075;
        a.z += ((player.z - a.z) / d) * 0.095;
      }
      separateCrowd(bodies, [player]);
      check(bodies, [player], 0.055);
    }
  }
});

test('falls at the same spot use different free patches of floor', () => {
  const floor = [];
  const a = reserveLanding({ x: 0, z: 0 }, 0, 2, floor);
  const b = reserveLanding({ x: 0, z: 0 }, 0, 4, floor);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.64);
  assert.equal(floor.length, 2);
});
