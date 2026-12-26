// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { separateCrowd, spacing } from './crowd.ts';
import { keepInside } from './ward.ts';

function check(bodies, players, tolerance) {
  for (const [i, a] of bodies.entries()) {
    assert.equal(keepInside({ ...a }), false, `${a.x} ${a.z}`);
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

test('a crowd in front of a doorway or a gate does not squeeze through the wall', () => {
  for (const [x, z] of [[2, 3], [2.8, 2.4], [0.9, 23.6], [0, 24.4]]) {
    const bodies = Array.from({ length: 12 }, (_, i) => ({ x: x + (i % 3) * 0.05, z: z + (i % 4) * 0.05 }));
    separateCrowd(bodies, [], 64);
    for (const p of bodies) assert.equal(keepInside({ ...p }), false, `${p.x} ${p.z}`);
  }
});

test('a full wave cannot stack up against a player or the corridor walls', () => {
  for (const player of [
    { x: 0, z: 0 },
    { x: 2.22, z: -22.3 },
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
      // Right beside a doorway some are pressed into it, a little closer to each other.
      check(bodies, [player], player.x ? 0.085 : 0.055);
    }
  }
});
