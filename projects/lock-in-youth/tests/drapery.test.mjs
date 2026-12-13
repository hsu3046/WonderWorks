// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { frontTrack, pavilionFloor, pleats, rearTrack, ritualTrack } from '../src/drapery.ts';

test('every prologue and ritual bar fold stays on the room side of the backing walls', () => {
  for (const [width, height, clearance] of [
    [7.22, 3.56, -2.66 + ritualTrack - (-6.36 + 0.093 / 2)],
    [2.02, 4, rearTrack - (-22.78 + 0.15 / 2)],
    [3.78, 3.82, -18.22 - 0.09 / 2 - frontTrack],
    [0.42, 3.82, -18.22 - 0.09 / 2 - frontTrack],
    [4.49, 3.97, 0.162 - 0.12 / 2],
  ]) {
    const geo = pleats(width, height, 0.156);
    geo.computeBoundingBox();
    assert.ok(geo.boundingBox.min.z > -clearance + 0.01);
    assert.ok(geo.boundingBox.max.z < clearance - 0.01);
    assert.ok(geo.boundingBox.max.z > 0.03, 'retain relief');
  }
});

test('fixed and moving pavilion panels meet the same raised floor along their entire hem', () => {
  for (const width of [1.17, 0.88, 0.71]) {
    const geo = pleats(width, 2.61, 0.156, pavilionFloor - 0.003);
    const { position, uv } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i) + 2.61 / 2;
      if (uv.getY(i) === 0) assert.ok(y <= pavilionFloor && y >= pavilionFloor - 0.005);
      if (uv.getY(i) === 1) assert.ok(Math.abs(y - 2.61) < 1e-6);
      if ([0, 1].includes(uv.getX(i))) assert.ok(Math.abs(position.getZ(i)) < 1e-6);
    }
  }
});
