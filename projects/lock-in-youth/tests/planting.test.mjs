// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { plantingSpace, gardenLimit, glazingZ } from '../src/planting.ts';
import { salonRing, engravingCenter } from '../src/plan.ts';

test('crowns and ground cover keep a setback from the courtyard glazing', () => {
  for (const [x, z] of [
    [4.98, -17.12],
    [-1.82, -17.08],
  ]) {
    const { tip, bedZ } = plantingSpace(x, z, gardenLimit);
    for (let i = -30; i <= 10; i++) {
      const p = tip(new Vector3(0.5, 2, i / 10));
      assert.ok(z + p.z - 0.095 > glazingZ + 0.19);
      assert.equal(p.x, 0.5);
      assert.equal(p.y, 2);
      for (const reach of [0.29, 0.5]) assert.ok(z + bedZ(i / 10, reach) - reach > glazingZ + 0.19);
    }
  }
});

test('trees beside the engraving bar grow around the circular testing room', () => {
  for (const [dx, dz] of [
    [-1.574, 0.527],
    [1.869, 0.454],
  ]) {
    const x = engravingCenter.x + dx,
      z = engravingCenter.z + dz;
    const { tip } = plantingSpace(x, z, salonRing);
    const toward = new Vector3(salonRing.x - x, 0, salonRing.z - z);
    for (const reach of [0, 0.25, 0.5, 1, 1.6]) {
      const p = tip(toward.clone().setLength(reach));
      assert.ok(toward.distanceTo(p) - 0.095 > salonRing.radius);
    }
  }
});
