// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Bone, CatmullRomCurve3, Group, Object3D, Vector3} from 'three';
import {ChameleonRig} from '../src/chameleon.ts';
import {InsectSystem} from '../src/insects.ts';
import {BIOMES} from '../src/biomes.ts';
import {walkDestination} from '../src/perches.ts';

// Read the actual export's bind pose, independent of the browser and texture
// decoders. This catches a moved pivot or a renamed joint on a future re-bake.
const file = readFileSync(new URL('../public/chameleon.glb', import.meta.url));
const doc = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
const joints = new Set(doc.skins[0].joints);
function articulatedModel() {
  const root = new Group();
  const nodes = doc.nodes.map((node, i) => {
    const item = joints.has(i) ? new Bone() : new Object3D();
    item.name = node.name;
    if (node.translation) item.position.fromArray(node.translation);
    if (node.scale) item.scale.fromArray(node.scale);
    if (node.rotation) item.quaternion.fromArray(node.rotation);
    return item;
  });
  doc.nodes.forEach((node, i) => node.children?.forEach((child) => nodes[i].add(nodes[child])));
  for (const index of doc.scenes[0].nodes) root.add(nodes[index]);
  return root;
}

function setup() {
  const curve = new CatmullRomCurve3([
    new Vector3(-2.7, 0.4, 0.1),
    new Vector3(-0.8, 0.24, 0.18),
    new Vector3(0.4, 0.3, 0.12),
    new Vector3(2.7, 0.67, 0.21),
  ]);
  const branch = {id: 0, curve, radiusAt: (t) => 0.047 - 0.016 * t ** 0.88};
  const spots = [0.4, 0.55].map((t, id) => ({
    branch,
    id,
    t,
    position: curve.getPointAt(t),
    direction: 1,
    signature: BIOMES.rainforest.surfaces[id],
  }));
  const rig = new ChameleonRig(articulatedModel(), spots[0]);
  const camera = new Vector3(0, 1.3, 1.5);
  const contacts = Array.from({length: 4}, () => new Vector3());
  let time = 0;
  function update(dt = 1 / 60) {
    time += dt;
    rig.update(time, dt, null, camera, false);
    rig.getContacts(contacts);
  }
  update(0);
  return {rig, update, spots, contacts};
}

test('baked body has a full rig and its wrist anchors hold still during breathing', () => {
  assert.equal(joints.size, 38);
  const primitive = doc.meshes[doc.nodes.find((n) => n.name === 'ChameleonBody').mesh].primitives[0];
  assert.ok(doc.accessors[primitive.indices].count / 3 >= 55000);
  assert.equal(doc.accessors[primitive.attributes.JOINTS_0].count, doc.accessors[primitive.attributes.POSITION].count);
  const {rig, update, contacts} = setup();
  const start = contacts.map((p) => p.clone());
  let max = 0;
  for (let i = 0; i < 100; i++) {
    update();
    for (let j = 0; j < 4; j++) max = Math.max(max, start[j].distanceTo(contacts[j]));
  }
  assert.ok(max < 0.003, 'resting wrist travel ' + max);
  rig.dispose();
});

test('a step on a curved branch lifts the free pair while keeping support', () => {
  const {rig, update, spots, contacts} = setup();
  const previous = contacts.map((p) => p.clone());
  const target = walkDestination(spots, spots[0], 0.47);
  rig.walkToPerch(target);
  let support = 0,
    moving = 0;
  for (let i = 0; i < 480 && rig.getTelemetry().walking; i++) {
    update();
    const distance = contacts.map((pos, j) => pos.distanceTo(previous[j]));
    if (distance.filter((d) => d < 0.0003).length >= 2) support++;
    if (Math.max(...distance) > 0.001) moving++;
    assert.ok(Math.max(...distance) < 0.027, 'wrist jumped ' + distance);
    previous.forEach((pos, j) => pos.copy(contacts[j]));
  }
  assert.ok(support > 170 && moving > 65, `supports ${support} moves ${moving}`);
  assert.equal(rig.getTelemetry().walking, false);
  assert.equal(rig.getPerch().t, target.t);
  rig.dispose();
});

test('the tongue reaches a moving target and carries it back only once', () => {
  const {rig, update} = setup();
  const target = rig.root.localToWorld(new Vector3(0.05, 0.32, 0.73));
  const events = [];
  assert.ok(
    rig.strikeAt(target, (tip) => {
      events.push('caught');
      assert.ok(tip.getWorldPosition(new Vector3()).distanceTo(target) < 0.0001);
      return () => events.push('swallowed');
    }),
  );
  assert.equal(
    rig.strikeAt(target, () => () => {}),
    false,
  );
  for (let i = 0; i < 100; i++) {
    target.y += 0.00022;
    update();
  }
  assert.deepEqual(events, ['caught', 'swallowed']);
  assert.equal(rig.getTelemetry().tonguePhase, 'idle');
  rig.dispose();
});

test('a moth leaves the swarm during capture, then returns after the cooldown', () => {
  const swarm = new InsectSystem(BIOMES.rainforest, 1);
  const origin = new Vector3(),
    forward = new Vector3(0, 0, 1),
    tip = new Group();
  const advance = (time) => swarm.update(time, 1 / 60, origin, false, forward);
  assert.ok(swarm.lureTo(new Vector3(0, 0, 0.52)));
  let result;
  for (let i = 0; i < 155; i++) result = advance(i / 60);
  assert.ok(result.lured && result.distance < 0.62);
  const release = result.catchNearest(tip);
  assert.equal(swarm.root.children.length, 0);
  assert.equal(tip.children.length, 1);
  assert.equal(swarm.lureTo(forward), false);
  release();
  assert.equal(swarm.root.children[0].visible, false);
  for (let i = 0; i < 490; i++) advance(3 + i / 60);
  assert.equal(swarm.root.children[0].visible, true);
  swarm.dispose();
});

test('successive finds strengthen camouflage and reduce search size without shrinking Observe', () => {
  const {rig, spots, update} = setup();
  for (const master of [false, true]) {
    rig.setDifficulty(master);
    let previousScale = Infinity;
    for (const finds of [0, 1, 2, 3, 4, 5, 6, 7, 8, 15, 1000]) {
      rig.setHidden(true, finds);
      rig.placeOnPerch(spots[finds % 2], true);
      update();
      const target = master ? 99 : Math.min(99, 92 + finds);
      assert.equal(rig.getTelemetry().camouflagePct, target);
      assert.ok(rig.scale < previousScale);
      assert.ok(rig.scale >= (master ? 0.37 : 0.43));
      previousScale = rig.scale;
      rig.setHidden(true, finds);
      assert.equal(rig.scale, previousScale, 'changing habitat does not count as a find');
      rig.setDifficulty(!master);
      rig.setDifficulty(master);
      assert.equal(rig.getTelemetry().camouflagePct, target);
      rig.setHidden(false);
      assert.equal(rig.scale, 0.89);
    }
  }
  rig.dispose();
});
