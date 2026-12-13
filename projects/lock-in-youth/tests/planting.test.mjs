// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { plantingSpace, gardenLimit, glazingZ, ritualLimit } from '../src/planting.ts';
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

test('rotated ritual beds and branches clear both curtain returns and the pavilion', () => {
  for (const [x, z] of [
    [-2.76, -2.71],
    [2.86, -2.96],
    [2.99, 1.13],
  ]) {
    const { tip, bedX, bedZ } = plantingSpace(x, z, ritualLimit);
    for (let d = -2; d <= 2; d += 0.05) {
      const p = tip(new Vector3(d, 2.6, d));
      assert.ok(x + p.x - 0.095 > ritualLimit.minX && x + p.x + 0.095 < ritualLimit.maxX);
      assert.ok(z + p.z - 0.095 > ritualLimit.minZ);
      assert.equal(p.y, 2.6);
      for (const span of [0.037, 0.24, 0.4]) {
        assert.ok(x + bedX(d, span) - span > ritualLimit.minX);
        assert.ok(x + bedX(d, span) + span < ritualLimit.maxX);
        assert.ok(z + bedZ(d, span) - span > ritualLimit.minZ);
      }
    }
  }
});
