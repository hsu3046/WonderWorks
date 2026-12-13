// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { bays, entry, reflectThroughGlass } from '../src/glazing.ts';

test('grazing and straight street views share a continuous reflection across the three bays', () => {
  const camera = new PerspectiveCamera();
  for (const eye of [
    new Vector3(9.51, 1.63, 14.93),
    new Vector3(-5.12, 1.61, 9),
    new Vector3(-7.3, 1.6, 1.22),
    new Vector3(-0.8, 1.6, 1.4),
  ]) {
    assert.ok(reflectThroughGlass(camera, eye));
    assert.ok(Math.abs(camera.position.z + eye.z - 2 * entry.z) < 1e-10);
    for (const [a, b] of bays)
      for (const x of [a, (a + b) / 2, b])
        for (const y of [0, entry.height * 0.5, entry.height]) {
          const uv = new Vector3(x, y, entry.z).project(camera);
          assert.ok(Math.abs((1 - uv.x) / 2 - (x - entry.left) / (entry.right - entry.left)) < 1e-8);
          assert.ok(Math.abs((uv.y + 1) / 2 - y / entry.height) < 1e-8);
          assert.ok(Math.abs(uv.z + 1) < 1e-8);
        }
  }
});
test('an indoor viewpoint or one on the glass does not create a degenerate reflection', () => {
  const camera = new PerspectiveCamera();
  for (const z of [-26, entry.z]) assert.equal(reflectThroughGlass(camera, new Vector3(-5, 1.62, z)), false);
  assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
});
