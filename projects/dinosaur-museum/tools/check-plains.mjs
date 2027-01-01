// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { Box3, MeshPhongMaterial, Scene, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { fittedSpecies, fitAnimal } from '../src/fitted.ts';
import { flight } from '../src/flight.ts';
import { flesh } from '../src/living.ts';
import { specimens } from '../src/specimens.ts';
import { sparring, impactAt } from '../src/encounter.ts';
import { tailMotion } from '../src/tail.ts';
import { members, coatTint } from '../src/families.ts';
import { wildSpecimen, habitats } from '../src/habitat.ts';
import { walker, footprint } from '../src/gait.ts';
import { tracks, trackPad } from '../src/tracks.ts';
import { channel, splashes, fordDepth } from '../src/river.ts';

import { model } from './load-test.mjs';
import { readFile } from 'node:fs/promises';
import { decodeDetail, progressive } from '../src/detail.ts';
import { PerspectiveCamera } from 'three';
const folder = process.argv.includes('--fast') ? 'fast/' : '';
const raw = await readFile(new URL('../public/models/' + folder + 'detail.bin', import.meta.url));
const levels = decodeDetail(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
assert.deepEqual([...levels.keys()].sort(), [...fittedSpecies].sort());

const mat = new MeshPhongMaterial();
const pad = trackPad('rex', false, false, true, 0.0894);
const field = new Scene(),
  prints = tracks(field, true),
  marks = field.getObjectByName('Footprints');
prints.land(channel(7), 7, 0, 1, 0, pad);
assert.equal(marks.count, 0);
prints.land(0, 36, 1, 1, 0, pad);
assert.equal(marks.count, 1, 'outdoor prints on former boardwalk');
const splash = splashes();
splash.step(0, 36, 1, 1, true, 0);
assert(splash.events.every((v) => v === 0));
splash.step(channel(1), 1, 1, 1, true, 0);
assert.equal(splash.events[3], 1);
const ignore = () => {};
const effects = { shadow: ignore, land: ignore };
const crowns = [];
let animals = 0,
  vertices = 0;
for (const s of specimens.map(wildSpecimen)) {
  const scene = await model(s.id);
  const fitted =
    fittedSpecies.has(s.id) && !process.argv.includes('--fallback')
      ? await model(folder + s.id + '-life')
      : null;
  const tints = new Set();
  for (const [k, runner] of members(s, true).entries()) {
    const rig = clone(scene);
    rig.position.set(s.pose[0], s.id === 'pteranodon' ? 7.62 : 0, s.pose[1]);
    rig.rotation.y = s.pose[2];
    const walk =
      s.id === 'pteranodon'
        ? null
        : walker(rig, s, footprint(s), effects, ignore, runner, !!fitted, habitats[s.id].slice(1));
    const duel = s.id === 'pachy' ? sparring(rig, k === 1, ignore) : null;
    const tail = walk && tailMotion(rig, s.id, walk, 1, ignore);
    const juvenile = !!runner && runner.scale < 0.7;
    const tint = coatTint(s.id, k, juvenile);
    const animal = fitted && fitAnimal(rig, fitted, s.id, undefined, tint);
    const coat = animal?.coat ?? flesh(rig, s.id, mat, k);
    if (animal) {
      const skin = coat.material.color.clone();
      assert(!tints.has(skin.getHex()), s.id + ' duplicate colour');
      tints.add(skin.getHex());
      const mesh = fitted.getObjectByProperty('isSkinnedMesh', true);
      animal.reskin(mesh);
      assert.equal(coat.geometry, mesh.geometry);
      assert(coat.material.color.equals(skin));
      assert(mesh.material.color.equals(coatTint(s.id, 0, false)));
    }
    const { attributes: g, index } = coat.geometry;
    assert(coat.castShadow && !coat.receiveShadow, s.id + ' must not sample a stale pose');
    if (fitted) {
      assert(coat.material.vertexColors && g.color.normalized, s.id + ' baked occlusion');
      assert.equal(g.color.count, g.position.count);
      assert(
        g.color.array.some((c) => c < 225),
        s.id + ' no cavity shade',
      );
      if (s.id === 'pteranodon') {
        const bounds = coat.geometry.boundingBox;
        assert(Math.abs(bounds.max.x - bounds.min.x - 6) < 0.08, 'six metre wingspan');
        assert(bounds.max.z > 0.9, 'beak faces forward');
      }
      const all = levels.get(s.id);
      assert.equal(all.length, 4);
      if (s.id === 'brachio' && k === 0) {
        // Measure only referenced vertices, before per-animal scaling and animation.
        const box = new Box3(),
          point = new Vector3();
        for (const faces of [index.array, ...all]) {
          if (!faces.length) continue;
          box.makeEmpty();
          for (const i of faces) box.expandByPoint(point.fromBufferAttribute(g.position, i));
          const size = box.getSize(point);
          assert(Math.abs(size.y - 12.78918) < 0.001, 'brachio standing height');
          assert(Math.abs(size.z - 21.79833) < 0.001, 'brachio nose to tail');
          assert(size.x > 3.1 && size.x < 3.35, 'brachio shoulder width');
        }
      }
      let last = index.count;
      for (const arr of all) {
        if (arr.length === 0 && folder) continue;
        assert(arr.length > 0 && arr.length <= last);
        for (const v of arr) assert(v < g.position.count);
        last = arr.length;
      }
      const switchLevel = progressive(coat, all, Number(s.length));
      const camera = new PerspectiveCamera();
      camera.position.set(800, 1.63, 0);
      switchLevel(camera, 1);
      assert.equal(coat.geometry.index.count, last);
      camera.position.copy(rig.position);
      switchLevel(camera, 1);
      assert.equal(coat.geometry.index.count, index.count);
    }
    animals++;
    vertices += g.position.count;
    for (const a of Object.values(g)) assert(a.array.every(Number.isFinite), s.id);
    for (const i of index.array) assert(i < g.position.count);
    for (let i = 0; i < g.position.count; i++) {
      let sum = 0;
      for (let b = 0; b < 4; b++) {
        assert(g.skinIndex.getComponent(i, b) < coat.skeleton.bones.length);
        const value = g.skinWeight.getComponent(i, b);
        assert(value >= 0 && value <= 1);
        sum += value;
      }
      assert(Math.abs(sum - 1) < 0.00001);
    }
    rig.updateMatrixWorld(true);
    const p = new Vector3(),
      q = new Vector3();
    for (let i = 0; i < g.position.count; i += 13) {
      coat.getVertexPosition(i, p);
      q.fromBufferAttribute(g.position, i);
      assert(p.distanceTo(q) < 0.00001, s.id + ' bind');
    }
    if (juvenile) rig.getObjectByName('head').scale.multiplyScalar(1.095);
    const fly = !walk && flight(rig, k, true, () => {});
    for (const t of [0, 1.53, impactAt, 3.48, 9.6, 13.2, 52.31]) {
      const stride = walk?.(t, 1, t);
      const bounce = duel?.(t, 1) ?? 0;
      tail?.(t, t, 1, stride, bounce);
      if (fly) fly(t, 1);
      rig.updateMatrixWorld(true);
      let peak = -Infinity;
      for (let i = 0; i < g.position.count; i += duel ? 1 : 19) {
        coat.getVertexPosition(i, p);
        assert(p.length() < 26, s.id + ' joint');
        if (duel && t === impactAt) {
          p.applyMatrix4(coat.matrixWorld);
          peak = Math.max(peak, (p.z - s.pose[1]) * (k ? 1 : -1));
        }
      }
      if (duel && t === impactAt) crowns.push(peak);
    }
    if (fitted && walk) {
      // Compare each rigid foot to the bed at its support point. At a
      // sloping bank the heel and claw can lie over different depths.
      const pads = new Map();
      const legs = rig.getObjectByName('body').userData.legs;
      const toes = [];
      for (let i = 0; i < g.position.count; i++)
        if (g.position.getY(i) < 0.01) {
          const foot = coat.skeleton.bones[g.skinIndex.getX(i)];
          if (!pads.has(foot)) {
            const [, , ankle, pad] = legs[foot.name.replace('FootPivot', '')];
            pads.set(foot, { local: new Vector3().fromArray(pad).sub(new Vector3().fromArray(ankle)), bed: 0 });
          }
          toes.push([i, pads.get(foot)]);
        }
      assert(toes.length, s.id + ' missing soles');
      let lowest = Infinity,
        highest = -Infinity;
      for (let frame = 0; frame <= 90; frame++) {
        const t = frame * 0.102;
        const stride = walk(t, 1, t);
        const bounce = duel?.(t, 1) ?? 0;
        tail?.(t, t, 1, stride, bounce);
        rig.updateMatrixWorld(true);
        let sole = Infinity;
        for (const [foot, pad] of pads) {
          q.copy(pad.local).applyMatrix4(foot.matrixWorld);
          pad.bed = fordDepth(q.x, q.z);
        }
        for (const [i, pad] of toes) {
          coat.getVertexPosition(i, p).applyMatrix4(coat.matrixWorld);
          sole = Math.min(sole, p.y + pad.bed);
        }
        lowest = Math.min(lowest, sole);
        highest = Math.max(highest, sole);
      }
      // Runners enter a short airborne phase between strides.
      const running = ['galli', 'compy', 'raptor'].includes(s.id);
      assert(lowest > -0.022 && lowest < 0.004, s.id + ' floor contact ' + lowest);
      if (!running) assert(highest < 0.01, s.id + ' support foot ' + highest);
    }
  }
}
assert.equal(animals, 40);
assert.equal(crowns.length, 2);
console.log({
  animals,
  fitted: process.argv.includes('--fallback') ? 0 : fittedSpecies.size,
  vertices,
  crowns,
  overlap: crowns[0] + crowns[1],
});
assert(Math.abs(crowns[0] + crowns[1]) < 0.01, 'crowns meet at impact');
