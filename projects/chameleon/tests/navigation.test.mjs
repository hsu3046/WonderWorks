// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {CatmullRomCurve3, Group, PerspectiveCamera, Vector3} from 'three';
import {BIOMES} from '../src/biomes.ts';
import {ViewPan} from '../src/navigation.ts';
import {HidePlanner, walkDestination} from '../src/perches.ts';

test('right drag follows the pointer in pixels even after orbit and zoom', () => {
  const pan = new ViewPan();
  for (const [width, height, d] of [
    [1280, 800, 6.8],
    [390, 844, 1.7],
    [1450, 760, 0.42],
  ]) {
    const camera = new PerspectiveCamera(38, width / height, 0.03, 90);
    camera.position.set(1, 0.35, 0.86).setLength(d);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const orientation = camera.quaternion.clone();
    pan.drag(123, -62, height, camera, d);
    camera.position.add(pan.offset);
    camera.updateMatrixWorld();
    const projected = new Vector3().project(camera);
    assert.ok(Math.abs((projected.x * width) / 2 - 123) < 1e-6);
    assert.ok(Math.abs((-projected.y * height) / 2 + 62) < 1e-6);
    assert.ok(orientation.equals(camera.quaternion));
    pan.reset();
  }
});

test('WASD holds and taps pan independently of the view angles', () => {
  const camera = new PerspectiveCamera(34, 1.5, 0.03, 90);
  camera.rotation.set(0.13, 0.71, 0.05);
  const pan = new ViewPan();
  const orientation = camera.quaternion.clone();
  for (const key of ['KeyW', 'KeyD', 'KeyS', 'KeyA']) {
    const start = pan.offset.clone();
    pan.press(key, camera, 1.6);
    const tap = pan.offset.clone();
    assert.ok(start.distanceTo(tap) > 0.01);
    pan.update(0.25, camera, 1.6);
    pan.release(key);
    assert.ok(start.distanceTo(pan.offset) > start.distanceTo(tap));
    const end = pan.offset.clone();
    pan.update(0.25, camera, 1.6);
    assert.ok(pan.offset.equals(end));
  }
  assert.ok(pan.offset.length() < 1e-6 && camera.quaternion.equals(orientation));
  pan.press('KeyA', camera, 1.5);
  pan.reset();
  pan.update(0.5, camera, 1.5);
  assert.equal(pan.offset.length(), 0);
});

function fixture() {
  const perches = [];
  for (let j = 0; j < 5; j++) {
    const y = 0.54 * j - 1.14;
    const curve = new CatmullRomCurve3([new Vector3(-2.85, y, 0), new Vector3(0, y, 0.22), new Vector3(2.85, y, 0)]);
    const branch = {id: j, curve, radiusAt: () => 0.04};
    for (const t of [0.36, 0.56])
      perches.push({
        branch,
        t,
        position: curve.getPointAt(t),
        tangent: curve.getTangentAt(t),
        up: new Vector3(0, 1, 0),
        direction: 1,
        radius: 0.04,
        id: perches.length,
        signature: BIOMES.rainforest.surfaces[0],
      });
  }
  return {perches, root: new Group()};
}

test('search positions vary along the bough, stay visible and avoid the last three hiding places', () => {
  const hides = new HidePlanner(),
    habitat = fixture();
  let seed = 2908;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const camera = new PerspectiveCamera(34, 1.6, 0.035, 90);
  camera.position.set(0, 0.23, 7);
  camera.lookAt(0, 0.12, 0);
  const history = [],
    directions = new Set(),
    branches = new Set();
  for (let n = 0; n < 128; n++) {
    const spot = hides.next(habitat, BIOMES.rainforest, camera, 0.61, random);
    assert.ok(hides.visibility(spot, camera, 0.61) >= 3);
    assert.ok(spot.t >= 0.17 && spot.t < 0.82);
    assert.ok(history.slice(-3).every((s) => s.position.distanceTo(spot.position) > 0.91));
    history.push(spot);
    branches.add(spot.branch.id);
    directions.add(spot.direction);
  }
  assert.equal(branches.size, 5);
  assert.equal(directions.size, 2);
  assert.equal(new Set(history.map((s) => s.t)).size, 128);
});

test('a walk stays on the same branch in both directions and keeps clear of its ends', () => {
  const {perches} = fixture(),
    from = perches[0];
  assert.equal(walkDestination(perches, from, from.t), null);
  const forward = walkDestination(perches, from, 1);
  assert.ok(forward.t > from.t && forward.branch === from.branch);
  const back = walkDestination(perches, forward, 0);
  assert.ok(back.t < forward.t && back.direction === forward.direction);
  assert.ok(back.position.distanceTo(forward.position) < 0.78);
});
