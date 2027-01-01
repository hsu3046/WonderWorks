// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { deckEdges, sandClearance } from '../src/layout.ts';
import { walker, footprint, herds } from '../src/gait.ts';
import { sand } from '../src/sand.ts';
import { specimens } from '../src/specimens.ts';

const stage = new Scene(),
  camera = new PerspectiveCamera();
const dust = sand(stage);
const haze = stage.getObjectByName('Sand haze'),
  grit = stage.getObjectByName('Sand grains');
const empty = () => haze.count === 0 && grit.count === 0;
let tested = 0;
for (const strip of deckEdges) {
  for (let i = 1; i < strip.length; i++) {
    const [a, b] = strip[i - 1],
      [c, d] = strip[i];
    // Both triangles of each panel, including bends and crosswalks.
    for (const p of [a, b, a.clone().add(b).add(c).divideScalar(3), c.clone().add(b).add(d).divideScalar(3)]) {
      assert.equal(sandClearance(p.x, p.z), 0);
      dust.land(p.x, p.z, 0, 1.5, false, 0);
      tested++;
    }
  }
}
dust.update(0.12, 1, camera);
assert(empty(), 'dust on timber');
console.log(tested, 'deck samples, no dust.');
assert.equal(sandClearance(2.78, 50), 0);
assert(sandClearance(2.86, 50) > 0);
const matrix = new Matrix4(),
  pt = new Vector3();
for (const x of [2.91, 3.2, 3.84, 5.5]) {
  dust.land(x, 50, 0, 1.5, false, 0);
  let peak = 0;
  for (let frame = 1; frame <= 75; frame++) {
    const t = frame / 60;
    camera.rotation.set(-0.35, 1.2 * t, 0.002, 'YXZ');
    dust.update(t, 1, camera);
    peak = Math.max(peak, haze.count);
    if (frame === 1) assert(grit.count > 0);
    if (t >= 0.41) assert.equal(grit.count, 0);
    for (const mesh of [grit, haze]) {
      for (let k = 0; k < mesh.count; k++) {
        mesh.getMatrixAt(k, matrix);
        pt.setFromMatrixPosition(matrix);
        assert(pt.y > 0 && pt.y < 0.41 && pt.x > 2.803, 'dust crosses the edge or leaves the ground layer');
      }
    }
  }
  assert(peak > 5 && empty(), 'dust failed to disperse');
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for (const id of ['brachio', 'compy']) {
  const s = specimens.find((s) => s.id === id);
  const bytes = await readFile(new URL('../public/models/' + id + '.glb', import.meta.url));
  const landings = [],
    steps = [];
  for (const runner of herds[id] ?? [undefined]) {
    const { scene } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    );
    let now;
    const move = walker(
      scene,
      s,
      footprint(s),
      {
        shadow() {},
        land(...params) {
          landings.push(params);
        },
      },
      (cue, x, z) => {
        if (cue.startsWith('step')) steps.push([x, z, now]);
      },
      runner,
    );
    for (let i = 0; i < 60 * 19; i++) {
      now = i / 60;
      move(now, 1);
    }
  }
  assert.deepEqual(
    steps,
    landings.map((a) => a.slice(0, 3)),
  );
  let dry = 0,
    sandy = 0;
  for (const landing of landings) {
    const [x, z, t] = landing;
    dust.update(0, 0, camera);
    dust.land(...landing);
    dust.update(t + 0.09, 1, camera);
    if (id === 'compy' && t > 11 && t < 15) {
      assert(empty(), 'Compsognathus kicked up dust on the deck');
      dry++;
    }
    if (sandClearance(x, z) > 1) {
      assert(!empty(), 'missing sand');
      sandy++;
    }
    dust.update(0, 0, camera);
    assert(empty(), 'day reset');
  }
  if (id === 'brachio')
    assert.deepEqual(
      landings.slice(0, 3).map(([x, z]) => sandClearance(x, z) > 0),
      [true, false, true],
    );
  if (id === 'compy') assert(dry >= 60);
  assert(sandy > 0);
  console.log(id, steps.length, 'footsteps,', sandy, 'on open sand,', dry, 'in the small herd deck crossing.');
}
