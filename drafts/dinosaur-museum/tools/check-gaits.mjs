// SPDX-License-Identifier: GPL-3.0-only
// Node 24 loads the same TypeScript functions and compressed rigs as the viewer.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { walker, herds, footprint } from '../src/gait.ts';
import { traffic } from '../src/traffic.ts';
import { sparring, impactAt, duelPeriod } from '../src/encounter.ts';
import { tailMotion } from '../src/tail.ts';
import { islands, trails } from '../src/layout.ts';
import { specimens, tripods, measures } from '../src/specimens.ts';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const fixtures = [...specimens.map((s) => s.label), ...tripods, ...measures];
const feet = ['backL', 'frontL', 'backR', 'frontR'];
const effects = { land() {}, shadow() {} };
const agents = [],
  coordinator = traffic();
let count = 0,
  fourFeet = 0,
  clearance = Infinity;
for (const s of specimens) {
  if (s.id === 'pteranodon') continue;
  const bytes = await readFile(new URL('../public/models/' + s.id + '.glb', import.meta.url));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
  for (const [k, runner] of (herds[s.id] ?? [undefined]).entries()) {
    count++;
    const rig = clone(scene);
    const body = footprint(s);
    const steps = [];
    const move = walker(
      rig,
      s,
      body,
      effects,
      (cue) => {
        if (cue.startsWith('step')) steps.push(cue);
      },
      runner,
    );
    agents.push({
      rig,
      move,
      body,
      id: s.id,
      seed: specimens.indexOf(s) * 1.67 + k * 2.23,
      last: 0,
      origin: move.predict(0),
      range: 0,
      clock: coordinator.add(move, body, s.id),
    });
    const legs = Object.entries(rig.getObjectByName('body').userData.legs).map(([key, [, knee, ankle]]) => ({
      key,
      shin: rig.getObjectByName(key + 'ShinPivot'),
      foot: rig.getObjectByName(key + 'FootPivot'),
      length: new Vector3(...knee).distanceTo(new Vector3(...ankle)),
      rest: ankle[1] * rig.scale.y,
      previous: new Vector3(),
      point: new Vector3(),
      raised: false,
    }));
    const four = legs.length === 4;
    let order = 0;
    if (four) fourFeet++;
    for (let frame = 0; frame <= 60 * 120; frame++) {
      const x = body.x,
        z = body.z;
      move(frame / 60, 1);
      const forward = (body.x - x) * Math.sin(body.angle) + (body.z - z) * Math.cos(body.angle);
      assert(frame === 0 || forward >= -1e-7, s.id + ' moved backward');
      const airborne = [];
      for (const leg of legs) {
        const { key, shin, foot, length, rest, point, previous } = leg;
        assert(Math.abs(shin.position.distanceTo(foot.position) - length) < 1e-5, s.id + ' overextended ' + key);
        foot.getWorldPosition(point);
        assert(point.y >= rest - 1e-6, s.id + ' below ground');
        const raised = point.y > rest + 1e-7;
        if (raised) airborne.push(key);
        if (four && frame && !raised && !leg.raised)
          assert(previous.distanceTo(point) < 0.0001, s.id + ' slipped ' + key + ' at ' + frame);
        if (four && !raised && leg.raised) {
          assert.equal(key, feet[order % 4], s.id + ' contact order');
          assert.equal(steps.shift(), key.endsWith('L') ? 'stepA' : 'stepB', s.id + ' footstep cue');
          order++;
        }
        leg.raised = raised;
        previous.copy(point);
        for (const [a, b, r] of islands)
          assert(Math.hypot(point.x - a, point.z - b) > r + 0.5, s.id + ' rock contact');
        for (const [a, b] of fixtures) clearance = Math.min(clearance, Math.hypot(point.x - a, point.z - b));
      }
      if (four) {
        assert(
          airborne.length <= 2 && (airborne.length < 2 || airborne[0].at(-1) !== airborne[1].at(-1)),
          s.id + ' unsupported side',
        );
      }
    }
    if (four) assert(order > 90 && steps.length === 0, s.id + ' missing steps');
  }
}
assert(clearance > 1, 'Recheck obstacles');
console.log(
  count,
  'walkers,',
  fourFeet,
  'quadrupeds, 120 s at 60 Hz. Minimum ankle to fixture distance',
  clearance.toFixed(2),
  'm.',
);

// Replay the same clock at different render rates. Throttling a stride must
// never reverse the animal or move its feet sideways off the surveyed path.
const end = 600;
let crossings = 0,
  smallest = Infinity;
const totals = [];
for (let i = 0; i <= end * 10; i++) {
  const t = i / 10;
  coordinator.update(t);
  const points = [];
  for (const a of agents) {
    const { time } = a.clock;
    assert(time >= a.last && time <= t + 1e-8, a.id + ' non-monotone clock');
    if (a.id === 'pachy') assert.equal(time, t);
    if (a.clock.pace < 0.9) crossings++;
    a.last = time;
    const pose = a.move.predict(time);
    const x = pose.x + 0.5 * a.body.length * Math.sin(pose.yaw),
      z = pose.z + 0.5 * a.body.length * Math.cos(pose.yaw);
    // Check both the planned line and the centre of the moving rib cage.
    const { twist } = a.move(time, 1, t);
    const cx = a.rig.position.x + 0.5 * a.body.length * Math.sin(pose.yaw + twist),
      cz = a.rig.position.z + 0.5 * a.body.length * Math.cos(pose.yaw + twist);
    for (const p of points) {
      const separation = Math.min(Math.hypot(p.x - x, p.z - z), Math.hypot(p.cx - cx, p.cz - cz));
      smallest = Math.min(smallest, separation / (a.body.width + p.width));
    }
    points.push({ x, z, cx, cz, width: a.body.width });
    a.range = Math.max(a.range, Math.hypot(x - a.origin.x, z - a.origin.z));
  }
}
for (const a of agents) {
  totals.push(a.clock.time);
  assert(a.range > 12 && a.clock.time > end * 0.5, a.id + ' lost its route');
}
assert(crossings > 0 && smallest > 0.5, 'Check intersections between trails');
coordinator.update(0);
assert(
  agents.every((a) => a.clock.time === 0),
  'day reset',
);
for (const t of [0.37, 4.61, 10.023, 73, 152, 300, end]) coordinator.update(t);
assert.deepEqual(
  agents.map((a) => a.clock.time),
  totals,
);
console.log(end, 's with yielding. Maximum displacement', Math.max(...agents.map((a) => a.range)).toFixed(1), 'm.');

// Measure the actual crowns along the charging axis, with the smaller
// animal's scale and the neck and head rotations included.
const clashes = [];
const pair = agents
  .filter((a) => a.id === 'pachy')
  .map(({ rig, move }, i) => {
    const act = sparring(rig, !!i, (cue) => {
      if (cue === 'clash') clashes.push(i);
    });
    return (t) => {
      move(t, 1);
      act(t, 1);
      rig.updateMatrixWorld(true);
      let best;
      const sign = i ? 1 : -1;
      const point = new Vector3();
      rig.getObjectByName('head').traverse((part) => {
        if (!part.isMesh) return;
        const pos = part.geometry.attributes.position;
        for (let k = 0; k < pos.count; k++) {
          point.fromBufferAttribute(pos, k).applyMatrix4(part.matrixWorld);
          if (!best || (point.z - best.z) * sign > 0) best = point.clone();
        }
      });
      return best;
    };
  });
for (const lap of [0, 1]) {
  const t = impactAt + lap * duelPeriod;
  const [a, b] = pair.map((crown) => crown(t + 1e-10));
  console.log('Clash', lap + 1, 'crown separation', a.distanceTo(b).toFixed(3), 'm');
  assert(a.distanceTo(b) < 0.025, 'heads missed');
  pair.forEach((crown) => crown(t + 0.03));
  assert.equal(clashes.length, lap + 1, 'missing or duplicate impact');
}

// Sample each loaded skeleton, including the independent skins in a herd.
// Measure the club in hip coordinates to exclude forward motion and turns.
const edge = trails[1].width / 2;
let aisleGap = Infinity;
const point = new Vector3();
function checkAisle(p) {
  aisleGap = Math.min(aisleGap, p.x - edge);
  assert(p.x > edge + 0.2 && p.x < 36.7 && p.z > -58, 'Diplodocus left the east gallery');
}
coordinator.update(0);
for (const { rig, id, move, body, seed, clock } of agents) {
  const bones = rig.getObjectByName('tail').skeleton.bones;
  assert.equal(bones.length, id === 'diplo' || id === 'brachio' ? 52 : 32);
  assert.equal(bones[0], rig.getObjectByName('caudal0'), id + ' shared another skeleton');
  const tip = new Vector3().fromArray(rig.getObjectByName('body').userData.tailEnd);
  const cues = [];
  const tail = tailMotion(rig, id, move, seed, (cue) => cues.push(cue));
  const pose = (now, life) => {
    if (id === 'diplo') coordinator.update(now);
    const t = id === 'diplo' ? clock.time : now;
    tail(now, t, life, move(t, life, now));
    rig.updateMatrixWorld(true);
    return point.copy(tip).applyMatrix4(bones.at(-1).matrixWorld);
  };
  const hz = id === 'diplo' ? 10 : 20;
  let drawn;
  for (let i = 0; i <= hz * (id === 'diplo' ? end : 10); i++) {
    const t = i / hz;
    const p = pose(t, 1);
    assert(p.y > 0, id + ' tip below ground');
    if (id === 'diplo') {
      checkAisle(p);
      const torsoX = body.x + Math.min(0, Math.sin(body.angle) * body.length);
      assert(torsoX - body.width > edge, 'Diplodocus blocks the visitor');
    }
    if (id === 'anky') {
      if (t === 2.6) drawn = rig.worldToLocal(p).x;
      if (t === 3.65) {
        const width = Math.abs(rig.worldToLocal(p).x - drawn);
        console.log('Club sweep', width.toFixed(2), 'm across the hips.');
        assert(width > 4, 'short sweep');
      }
    }
    for (const [j, bone] of bones.entries()) {
      point.setFromMatrixPosition(bone.matrixWorld);
      if (id === 'diplo') checkAisle(point);
      assert(point.y > 0, id + ' tail below ground');
      const angle = 2 * Math.acos(Math.min(1, Math.abs(bone.quaternion.w)));
      if (j) assert(angle < 0.3, id + ' abrupt bend');
      if (id === 'anky' && j >= 21) assert(angle < 1e-5, 'bending the club');
    }
  }
  if (id === 'anky') assert.deepEqual(cues, ['sweep']);
  const dayTip = pose(0, 0);
  if (id === 'diplo') {
    checkAisle(dayTip);
    for (const b of bones) checkAisle(point.setFromMatrixPosition(b.matrixWorld));
  }
  assert(
    bones.every((b) => b.quaternion.w === 1),
    id + ' failed to reset at dawn',
  );
}
console.log('Minimum Diplodocus tail joint clearance to central deck', aisleGap.toFixed(2), 'm.');
