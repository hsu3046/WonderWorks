// SPDX-License-Identifier: GPL-3.0-only
// Exercise the real camera, landing events, and the default heavy-step viewpoint.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PerspectiveCamera } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { footfalls } from '../src/impact.ts';
import { walker, footprint } from '../src/gait.ts';
import { specimens } from '../src/specimens.ts';

const camera = new PerspectiveCamera(54, 1.6);
const impact = footfalls(camera);
function reset(x = 0, z = 0, yaw = 0, pitch = 0) {
  camera.position.set(x, 1.63, z);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
}
function sample(x, z, weight = 1.5, front = false, yaw = 0, pitch = 0, count = 1) {
  reset(0, 0, yaw, pitch);
  impact.clear();
  for (let i = 0; i < count; i++) impact.land(x, z, 0, weight, front);
  impact.apply(0.04);
  assert.equal(camera.rotation.y, yaw);
  assert.equal(camera.position.x, 0);
  assert.equal(camera.position.z, 0);
  return { drop: 1.63 - camera.position.y, tilt: camera.rotation.z, pitch: pitch - camera.rotation.x };
}
const near = sample(0, -4).drop;
assert(near > 0.055 && near < 0.09);
assert(sample(0, -4, 1.5, true).drop < near);
assert(sample(0, -4, 1).drop < near);
assert(sample(0, -12).drop < near * 0.6);
for (const args of [
  [0, 3],
  [0, -20],
  [9, -2],
  [0, -3, 0.4],
  [0, -9, 1.5, false, 0, 1.25],
  [0, -4, 1.5, false, Math.PI],
]) {
  assert.deepEqual(sample(...args), { drop: 0, tilt: 0, pitch: 0 });
}
assert(sample(-4, 0, 1.5, false, Math.PI / 2).drop > 0);
assert.equal(sample(-2, -4).tilt, -sample(2, -4).tilt);
camera.aspect = 0.48;
assert.equal(sample(2, -4).drop, 0);
camera.aspect = 1.6;
const crowd = sample(1, -4, 1.5, false, 0, 0, 10);
assert(crowd.drop < 0.096 && crowd.pitch <= 0.015 && Math.abs(crowd.tilt) <= 0.005);
impact.clear();
reset();
impact.apply(0.06);
assert.equal(camera.position.y, 1.63);
console.log('Visibility, distance, mass, camera orientation, portrait framing and overlapping steps passed.');

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const s = specimens.find((s) => s.id === 'brachio');
const bytes = await readFile(new URL('../public/models/brachio.glb', import.meta.url));
const { scene } = await loader.parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  '',
);
const sounds = [],
  contacts = [];
let now = 0;
const walkerAt = walker(
  scene,
  s,
  footprint(s),
  {
    shadow() {},
    land(x, z, t, weight, front) {
      contacts.push([t, x, z]);
      impact.land(x, z, t, weight, front);
    },
  },
  (cue, x, z) => {
    if (cue.startsWith('step')) sounds.push([now, x, z]);
  },
);
const eye = [11.97, 2.8, 0.922, 0.021];
const peaks = [];
for (let frame = 0; frame < 4.5 * 60; frame++) {
  now = frame / 60;
  reset(...eye);
  walkerAt(now, 1);
  impact.apply(now);
  const drop = 1.63 - camera.position.y;
  const age = now - (contacts.at(-1)?.[0] ?? -1);
  if (age >= 0.56) {
    assert.equal(drop, 0);
    assert.equal(camera.rotation.x, eye[3]);
    assert.equal(camera.rotation.z, 0);
  }
  if (age === 0) assert(drop > 0, 'no response on the audio frame');
  if (contacts.length) {
    const i = contacts.length - 1;
    peaks[i] = Math.max(peaks[i] ?? 0, drop);
  }
}
assert.deepEqual(sounds, contacts);
assert.equal(peaks.length, 3);
assert(peaks[0] > 0.05 && peaks[1] < peaks[0] && peaks[2] > peaks[0]);
console.log(
  'Three Brachiosaurus contacts, audio and camera in sync. Peak drops in cm',
  peaks.map((v) => (v * 100).toFixed(1)),
);
