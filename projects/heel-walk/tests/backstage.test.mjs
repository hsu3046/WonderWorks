// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Quaternion, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {read, solve, tuned} from '../src/gait.ts';

const file = name => readFileSync(new URL(`../public/${name}`, import.meta.url)), room = file('backstage.glb');
const {scene} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(room.buffer.slice(room.byteOffset, room.byteOffset + room.byteLength), ''); scene.updateMatrixWorld();

test('the room behind the gate is light enough and all its surfaces are drawn', () => {
  let triangles = 0; for (const {geometry} of scene.children) triangles += geometry.index.count / 3;
  assert.ok(triangles < 160000, `${triangles} triangles`); assert.ok(room.length < 1.15e6, `${room.length} bytes`);
  const names = scene.children.map(o => o.name).sort(); assert.deepEqual(names, ['floor', 'front', 'glass', 'left', 'middle', 'middle-glow', 'middle-metal', 'rear', 'rear-glow', 'rear-metal', 'right']);
  const picture = file('surfaces.webp'), at = picture.indexOf('VP8 ', 0, 'latin1') + 14, wide = picture.readUInt16LE(at) & 0x3fff, high = picture.readUInt16LE(at + 2) & 0x3fff; assert.equal(wide, 512); assert.equal(high % 512, 0);
  for (const name of ['front', 'middle', 'rear', 'left', 'right', 'floor']) {
    const colour = scene.getObjectByName(name).geometry.getAttribute('color'); let most = 0, light = 0;
    for (let i = 0; i < colour.count; i++) { most = Math.max(most, Math.round(colour.getW(i) * 255)); light += colour.getY(i); }
    assert.ok(most < high / 512, `${name} asks for surface ${most}`); assert.ok(light / colour.count > .08, `${name} lies in the dark`);
  }
});
test('nothing backstage stands in her way', () => {
  const walk = solve(tuned('full')), hips = new Vector3(), turn = new Quaternion(), p = new Vector3(), way = [];
  for (let beat = 0; beat <= 12; beat += .1) { read(walk, 'pelvis', beat * 60 / 126, hips, turn); way.push([hips.x, hips.z]); }
  let near = 9; for (const name of ['front', 'middle', 'rear', 'middle-metal', 'rear-metal']) {
    const mesh = scene.getObjectByName(name), at = mesh.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld); if (p.y > .02 && p.y < 1.95) for (const [x, z] of way) near = Math.min(near, Math.hypot(p.x - x, p.z - z)); }
  }
  assert.ok(near > .6, `something stands ${near} m from her`);
});
