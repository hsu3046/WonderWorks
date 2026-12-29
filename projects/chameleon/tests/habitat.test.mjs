// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {PerspectiveCamera, Vector3} from 'three';
import {BIOMES} from '../src/biomes.ts';
import {buildHabitat, loadFloraKit} from '../src/habitat.ts';
import {HidePlanner} from '../src/perches.ts';

test('each search repositions the same plant batches before selecting a visible perch', async (t) => {
  // Three's file loader emits a browser progress event even for an embedded GLB.
  globalThis.ProgressEvent ??= class extends Event {};
  const model = readFileSync(new URL('../public/flora.glb', import.meta.url));
  const flora = await loadFloraKit('data:model/gltf-binary;base64,' + model.toString('base64'));
  t.after(() => flora.dispose());
  const textures = {barkColor:null, barkNormal:null, rockColor:null, rockNormal:null, groundColor:null, groundNormal:null, skies:{}};
  let seed = 3481;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const center = new Vector3(0, 0.15, 0);
  for (const biome of Object.values(BIOMES)) {
    const habitat = buildHabitat(biome, textures, flora, random);
    const planner = new HidePlanner();
    const camera = new PerspectiveCamera(34, 1.6, 0.035, 90);
    camera.position.set(0, 0.85, 6.8);
    camera.lookAt(center);
    const batches = habitat.root.children.filter(node => node.isInstancedMesh && !node.visible);
    assert.equal(batches.length, 3);
    const initialCount = habitat.root.children.length;
    for (const scale of [0.61, 0.49, 0.43, 0.37]) {
      const previous = batches.map(batch => batch.instanceMatrix.array.slice());
      habitat.shuffleCover();
      habitat.frameSubject(camera.position, center, false);
      assert.equal(habitat.root.children.length, initialCount);
      for (const [i, batch] of batches.entries()) {
        assert.ok(batch.visible && batch.boundingSphere.radius > 0);
        assert.notDeepEqual(batch.instanceMatrix.array, previous[i]);
      }
      const spot = planner.next(habitat, biome, camera, scale, random);
      assert.ok(planner.visibility(spot, camera, scale) >= 3, biome.id);
      habitat.frameSubject(camera.position, center, true);
      assert.ok(batches.every(batch => !batch.visible));
    }
    habitat.dispose();
  }
});
