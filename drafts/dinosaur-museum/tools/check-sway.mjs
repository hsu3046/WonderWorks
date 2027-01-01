// SPDX-License-Identifier: GPL-3.0-only
// Sample the GLBs in the navigation frame so a bend in the trail does not
// register as a lateral step. Check rotation at the toes as well as the ankles.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { walker, footprint, herds } from '../src/gait.ts';
import { specimens } from '../src/specimens.ts';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const up = new Vector3(0, 1, 0);
const effects = { land() {}, shadow() {} };
for (const id of [
  'brachio',
  'diplo',
  'trike',
  'rex',
  'spino',
  'anky',
  'para',
  'allo',
  'carno',
  'dilo',
  'stego',
  'styra',
  'compy',
  'raptor',
  'galli',
  'pachy',
]) {
  const s = specimens.find((s) => s.id === id);
  const bytes = await readFile(new URL('../public/models/' + id + '.glb', import.meta.url));
  const { scene: rig } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
  const move = walker(rig, s, footprint(s), effects, () => {}, herds[id]?.[0]);
  const body = rig.getObjectByName('body');
  const { legs } = body.userData;
  const hip = new Vector3(0, legs.backL[0][1], 0);
  const atHip = new Vector3(),
    tangent = new Vector3(),
    orientation = new Quaternion();
  const feet = Object.entries(legs).map(([key, [, , ankle, pad]]) => ({
    key,
    joint: rig.getObjectByName(key + 'FootPivot'),
    height: ankle[1] * rig.scale.y,
    pad: new Vector3(...pad).sub(new Vector3(...ankle)),
    previous: null,
    peak: 0,
  }));
  const quick = ['compy', 'raptor', 'galli', 'pachy'].includes(id);
  let lowest = 0,
    highest = 0,
    maxRoll = 0,
    maxTwist = 0,
    maxSlip = 0,
    shifts = 0;
  for (let f = 0; f < 60 * 40; f++) {
    const time = f / 60;
    const { phase, activity } = move(time, 1);
    const pose = move.predict(time);
    rig.updateMatrixWorld(true);
    atHip.copy(hip).applyMatrix4(body.matrixWorld);
    const dx = (atHip.x - pose.x) * Math.cos(pose.yaw) - (atHip.z - pose.z) * Math.sin(pose.yaw);
    lowest = Math.min(lowest, dx);
    highest = Math.max(highest, dx);
    maxRoll = Math.max(maxRoll, Math.abs(body.rotation.z));
    maxTwist = Math.max(maxTwist, Math.abs(body.rotation.y));
    for (const foot of feet) {
      const { joint, height, pad, key } = foot;
      const lift = joint.matrixWorld.elements[13] - height;
      const held = lift < 1e-8 && (activity === 1 || !quick);
      if (held) {
        joint.getWorldQuaternion(orientation);
        assert(
          tangent.copy(up).applyQuaternion(orientation).distanceTo(up) < 1e-6,
          id + ' tilted planted ' + key,
        );
        const p = pad.clone().applyMatrix4(joint.matrixWorld);
        if (foot.previous) maxSlip = Math.max(maxSlip, p.distanceTo(foot.previous));
        foot.previous = p;
      } else foot.previous = null;
      // At mid-swing the opposite hip must carry the body. Bracing the
      // tail and the staged duel are intentional exceptions.
      foot.peak = Math.max(lift, foot.peak);
      if (
        !quick &&
        id !== 'anky' &&
        key.startsWith('back') &&
        phase > Math.PI * 2 &&
        lift > 0.86 * foot.peak
      ) {
        assert((key === 'backL' ? 1 : -1) * dx > 0.012, id + ' shifted towards raised foot');
        shifts++;
      }
    }
  }
  if (quick) assert.equal(maxRoll + maxTwist, 0);
  else {
    assert(
      maxRoll > 0.01 && maxRoll < 0.05 && highest > 0.02 && lowest < -0.02,
      id + ' unexpected roll or shift',
    );
    if (legs.frontL) assert(maxTwist > 0.008 && maxTwist < 0.065, id + ' shoulder motion');
    if (id !== 'anky') assert(shifts > 10, id + ' never shifted weight');
    assert(maxSlip < 0.0001, id + ' planted pad drift ' + maxSlip);
  }
  move(0, 0);
  assert(body.position.lengthSq() < 1e-12 && body.quaternion.w === 1, id + ' daytime reset');
  console.log(
    id,
    'hip cm',
    (lowest * 100).toFixed(1),
    (highest * 100).toFixed(1),
    'roll °',
    ((maxRoll * 180) / Math.PI).toFixed(2),
    'shoulder turn °',
    ((maxTwist * 180) / Math.PI).toFixed(2),
    'slip mm',
    (maxSlip * 1000).toFixed(4),
  );
}
