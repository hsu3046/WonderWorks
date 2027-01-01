// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Matrix4, Scene, SpotLight, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { walker, footprint, herds } from '../src/gait.ts';
import { tracks, trackPad } from '../src/tracks.ts';
import { deckEdges, sandClearance } from '../src/layout.ts';
import { specimens } from '../src/specimens.ts';

const stage = new Scene(),
  prints = tracks(stage),
  marks = stage.getObjectByName('Footprints');
const pad = trackPad('rex', false, false, true, 0.0894);
for (const strip of deckEdges) {
  for (let i = 1; i < strip.length; i++) {
    const [a, b] = strip[i - 1],
      [c, d] = strip[i];
    for (const p of [
      a,
      b,
      a.clone().add(b).add(c).divideScalar(3),
      c.clone().add(b).add(d).divideScalar(3),
    ]) {
      prints.land(p.x, p.z, 0, 1, 0, pad);
    }
  }
}
assert.equal(marks.count, 0, 'prints on timber');
// The close-up links calculate their past contacts before the first
// light update. Their shadows must still face the same way as in live play.
const lamp = new SpotLight(0xffffff, 0, 55, 0.42, 0.63);
lamp.position.set(14, 12, 50);
lamp.target.position.set(6, 0, 50);
lamp.userData.output = 1200;
stage.add(lamp, lamp.target);
prints.land(6, 50, 0, 1, 0, pad);
lamp.intensity = lamp.userData.output;
prints.land(6, 50, 0.5, 1, Math.PI / 2, pad);
const directions = marks.geometry.attributes.slopeLight;
assert(directions.getX(0) > 0.9);
assert.equal(directions.getX(0), directions.getX(1));
assert.equal(directions.getY(0), directions.getY(1));
prints.update(0, 0);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const shapes = new Set();
const matrix = new Matrix4();
let rests = 0,
  sandy = 0,
  dry = 0,
  longest = 0;
for (const s of specimens) {
  if (s.id === 'pteranodon') continue;
  const bytes = await readFile(new URL('../public/models/' + s.id + '.glb', import.meta.url));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
  for (const runner of herds[s.id] ?? [undefined]) {
    const rig = clone(scene);
    const body = rig.getObjectByName('body');
    const contacts = [],
      steps = [];
    const move = walker(
      rig,
      s,
      footprint(s),
      {
        shadow() {},
        land(x, z, t, weight, front, yaw, pad) {
          contacts.push(t);
          shapes.add(pad.shape);
          prints.land(x, z, t, weight, yaw, pad);
          if (!sandClearance(x, z)) {
            dry++;
            assert.equal(marks.count, 0);
            return;
          }
          sandy++;
          assert.equal(marks.count, 1);
          marks.getMatrixAt(0, matrix);
          const center = new Vector3().setFromMatrixPosition(matrix);
          assert(center.y > -0.008 && center.y < 0);
          assert(Math.abs(center.x - x - pad.shift * Math.sin(yaw)) < 0.00001);
          assert(Math.abs(center.z - z - pad.shift * Math.cos(yaw)) < 0.00001);
          const heading = new Vector3(0, -1, 0).transformDirection(matrix);
          assert(heading.dot(new Vector3(Math.sin(yaw), 0, Math.cos(yaw))) > 0.99999);
          assert.equal(marks.geometry.attributes.mark.getX(0), pad.shape);
          prints.update(t + 1, 1);
          assert.equal(marks.count, 1);
          prints.update(t + 32, 1);
          assert.equal(marks.count, 0);
        },
      },
      (cue) => {
        if (cue.startsWith('step')) steps.push(now);
      },
      runner,
    );
    const feet = Object.entries(body.userData.legs).map(([key, [, , ankle]]) => ({
      node: rig.getObjectByName(key + 'FootPivot'),
      height: ankle[1] * rig.scale.y,
    }));
    let now = 0,
      hold,
      released = false,
      opposite = 0;
    const heights = [];
    for (let f = 0; f < 100 * 30; f++) {
      now = f / 30;
      const pose = move(now, 1);
      if (now < 3) heights.push(-rig.position.y);
      if (pose.idle === 1) {
        const points = feet.map(({ node, height }) => {
          const p = node.getWorldPosition(new Vector3());
          assert(Math.abs(p.y - height) < 1e-6, s.id + ' hovering at rest');
          return p;
        });
        if (!hold) {
          hold = { time: now, points, phase: pose.phase, count: contacts.length, scan: pose.scan };
          if (opposite) assert(opposite * pose.scan < 0, s.id + ' repeated gaze');
          opposite = pose.scan;
        }
        assert.equal(pose.phase, hold.phase);
        assert.equal(pose.activity, 0);
        assert.equal(contacts.length, hold.count);
        for (const [i, p] of points.entries())
          assert(p.distanceTo(hold.points[i]) < 1e-6, s.id + ' foot slipped');
        hold.last = pose.scan;
      } else if (hold) {
        const length = now - hold.time;
        longest = Math.max(longest, length);
        assert(length > 0.5 && Math.abs(hold.scan - hold.last) > 0.25, s.id + ' no look');
        hold = undefined;
        released = true;
      }
    }
    assert.deepEqual(steps, contacts);
    if (s.id !== 'pachy') {
      assert(released, s.id + ' never resumed walking');
      rests++;
    }
    if (s.id === 'brachio') {
      const f = Math.round(contacts[0] * 30);
      const fall = heights[f + 6] - heights[f];
      assert(fall > 0.09 && fall < 0.14);
      assert(
        heights[f + 6] > heights[f + 12] &&
          heights[f + 12] > heights[f + 24] &&
          heights[f + 24] > heights[f + 36],
      );
      console.log('Brachiosaurus first contact, compression at 200 ms', (fall * 100).toFixed(1), 'cm');
    }
    move(0, 0);
    assert(Math.abs(rig.position.y) < 1e-9);
  }
}
assert.equal(shapes.size, 6);
for (let i = 0; i < 3200; i++) prints.land(6, 50, i / 60, 1, 0, pad);
assert.equal(marks.count, marks.instanceMatrix.count);
prints.update(0, 0);
assert.equal(marks.count, 0);
console.log(rests, 'walkers paused and resumed, longest unimpeded stop', longest.toFixed(2), 's');
console.log(shapes.size, 'track types,', sandy, 'sand contacts,', dry, 'wood contacts. Day reset passed.');
