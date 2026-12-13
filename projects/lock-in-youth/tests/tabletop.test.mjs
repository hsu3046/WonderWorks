// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { displayPose, lockView, salonRing, testingView } from '../src/plan.ts';
import { castPlate, insert, pairAngle, supplies } from '../src/tabletop.ts';

let state = 2026;
const plate = castPlate(() => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
const { position, normal } = plate.attributes;

test('the cast insert is closed, consistently wound and contained in the marble recess', () => {
  const open = new Set();
  const ids = plate.index.array;
  const size = position.count;
  for (let i = 0; i < ids.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = ids[i + j],
        b = ids[i + ((j + 1) % 3)];
      if (!open.delete(b * size + a)) open.add(a * size + b);
    }
  }
  assert.equal(open.size, 0);
  plate.computeBoundingBox();
  assert.ok(plate.boundingBox.min.y + insert.level > 1.082);
  assert.ok(plate.boundingBox.max.y + insert.level < 1.108);
  assert.ok(Math.abs(plate.boundingBox.min.y + insert.depth) < 1e-7);
  for (let i = 0; i < size; i++)
    assert.ok(Math.hypot(position.getX(i), position.getZ(i)) < 0.85 * Math.cos(Math.PI / 192));
});

test('the mould has real relief while the plinth, bins and pad holders rest flat', () => {
  let peaks = 0,
    recesses = 0,
    seats = 0;
  for (let i = 0; i < position.count; i++) {
    if (normal.getY(i) <= 0) continue;
    const x = Math.abs(position.getX(i)),
      y = position.getY(i),
      z = position.getZ(i);
    const dz = Math.abs(z - supplies.z);
    if (
      Math.hypot(x, z) <= 0.115 ||
      (Math.abs(x - supplies.bin) < 0.051 && dz < 0.051) ||
      (Math.abs(x - supplies.tray) < 0.043 && dz < 0.061)
    ) {
      assert.equal(y, 0);
      assert.equal(normal.getY(i), 1);
      seats++;
    }
    if (y > 0.0015) peaks++;
    if (y < -0.0015) recesses++;
  }
  assert.ok(seats > 0 && peaks > 1000 && recesses > 1000);
});

test('no silver cap projects onto either counter bin in the two product views', () => {
  for (const shot of [testingView, lockView]) {
    const d = salonRing.x - shot.x;
    const left = (supplies.bin - 0.053) / (d - supplies.z + 0.053);
    const right = (supplies.bin + 0.053) / (d - supplies.z - 0.053);
    for (let i = 0; i < 16; i++)
      for (const offset of [-0.039, 0.039]) {
        const { x, z } = displayPose(pairAngle(i) + offset);
        const r = 0.025;
        assert.ok(
          (Math.abs(x) + r) / (d - z - r) < left || (Math.abs(x) - r) / (d - z + r) > right,
          shot.name + ' pair ' + i,
        );
      }
  }
});
