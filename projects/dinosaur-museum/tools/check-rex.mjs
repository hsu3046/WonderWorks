// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { MeshPhongMaterial, Vector3 } from 'three';
import { flesh } from '../src/living.ts';
import { fitAnimal } from '../src/fitted.ts';
import { specimens } from '../src/specimens.ts';
import { tailMotion } from '../src/tail.ts';
import { walker, footprint } from '../src/gait.ts';
import { model } from './load-test.mjs';
const rex = specimens.find((s) => s.id === 'rex');
const rig = await model('rex');
rig.position.set(rex.pose[0], 0, rex.pose[1]);
rig.rotation.y = rex.pose[2];
const ignore = () => {};
const walk = walker(rig, rex, footprint(rex), { land: ignore, shadow: ignore }, ignore);
const tail = tailMotion(rig, rex.id, walk, 0, ignore);
const before = flesh(rig, rex.id, new MeshPhongMaterial());
const fitted = fitAnimal(rig, await model('rex-life'), 'rex');
const after = fitted.coat;
const corrected = after.material;
fitted.soften(false);
assert.notEqual(corrected, after.material);
assert(Math.abs(corrected.normalScale.x / after.material.normalScale.x - 0.54) < 1e-5);
fitted.soften(true);
assert.equal(after.material, corrected);
const { position, skinIndex, skinWeight } = after.geometry.attributes;
assert.equal(after.geometry.index.count, 94986 * 3);
assert.equal(after.skeleton.bones.length, 47);
const a = new Vector3(),
  b = new Vector3();
rig.updateMatrixWorld(true);
const sole = [];
for (let i = 0; i < position.count; i++) {
  after.getVertexPosition(i, a);
  b.fromBufferAttribute(position, i);
  assert(a.distanceTo(b) < 1e-5);
  let sum = 0;
  for (let j = 0; j < 4; j++) {
    const weight = skinWeight.getComponent(i, j);
    assert(weight >= 0 && weight <= 1);
    sum += weight;
    assert(skinIndex.getComponent(i, j) < 47);
  }
  assert(Math.abs(sum - 1) < 1e-6);
  if (b.y < 0.018) sole.push(i);
}
assert(sole.length > 30);
let lowest = Infinity,
  highest = -Infinity;
for (let i = 0; i <= 150; i++) {
  const t = i * 0.11;
  const stride = walk(t, 1, t);
  tail(t, t, 1, stride);
  rig.updateMatrixWorld(true);
  let y = Infinity;
  for (const j of sole) {
    after.getVertexPosition(j, a).applyMatrix4(after.matrixWorld);
    y = Math.min(y, a.y);
  }
  lowest = Math.min(lowest, y);
  highest = Math.max(highest, y);
  for (let j = 0; j < position.count; j += 83) {
    after.getVertexPosition(j, a);
    assert(a.length() < 9);
  }
}
console.log({
  before: before.geometry.attributes.position.count,
  after: position.count,
  sole: sole.length,
  lowest,
  highest,
});
assert(lowest > -0.04 && highest < 0.01, 'at least one foot must be planted');
