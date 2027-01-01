// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { Group, HemisphereLight } from 'three';
import { cachedLoad, worldLoader } from '../src/loading.ts';

let requests = 0;
const texture = cachedLoad(async () => {
  if (++requests === 1) throw new Error('missing texture');
  return 'loaded';
});
const late = Promise.withResolvers();
const attempts = [];
const destination = worldLoader(async (scene, wings) => {
  attempts.push({ scene, wings });
  scene.add(new HemisphereLight());
  const rig = new Group();
  const rigReady = () => scene.add(rig);
  const mounts = attempts.length === 1 ? late.promise.then(rigReady) : Promise.resolve(rigReady());
  return Promise.all([texture.load(), mounts]);
});

const failed = destination.load();
assert.equal(destination.load(), failed);
await assert.rejects(failed, /missing texture/);
assert.equal(destination.current, undefined);
assert.equal(texture.current, undefined);

const next = await destination.load();
assert.notEqual(next.scene, attempts[0].scene);
assert.notEqual(next.wings, attempts[0].wings);
assert.equal(next.contents[0], 'loaded');
late.resolve();
await late.promise;
assert.equal(attempts[0].scene.children.length, 2);
assert.deepEqual(next.scene.children.map((obj) => obj.type), ['HemisphereLight', 'Group']);
assert.equal(await destination.load(), next);
assert.equal(await texture.load(), 'loaded');
assert.equal(attempts.length, 2);
assert.equal(requests, 2);
console.log('Failed loads retry in isolation. In-flight and completed loads are reused.');
