// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { DirectionalLight, PerspectiveCamera, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { flight } from '../src/flight.ts';
import { flightShadows } from '../src/shadows.ts';
import { fitAnimal } from '../src/fitted.ts';
import { members } from '../src/families.ts';
import { specimens } from '../src/specimens.ts';
import { model } from './load-test.mjs';
const s = specimens.find((a) => a.id === 'pteranodon');
const template = await model(s.id),
  source = await model(s.id + '-life');
const day = clone(template);
day.position.set(s.pose[0], 7.62, s.pose[1]);
day.rotation.set(0, s.pose[2], 0.29, 'YXZ');
const rest = day.quaternion.clone(),
  position = day.position.clone();
const fly = flight(day, 0, false, () => {});
fly(8, 1);
fly(0, 0);
assert(day.position.equals(position) && day.quaternion.angleTo(rest) < 1e-6);
assert.equal(members(s, false).length, 1);
const shadow = flightShadows();
const flock = members(s, true).map(({ scale }, i) => {
  const rig = clone(template);
  rig.traverse((o) => {
    if (o.isMesh) o.visible = false;
  });
  rig.scale.setScalar(scale);
  const { coat } = fitAnimal(rig, source, s.id);
  const { position, skinIndex, skinWeight } = coat.geometry.attributes;
  for (let j = 0; j < position.count; j++)
    if (position.getZ(j) > 1.25) {
      for (let n = 0; n < 4; n++)
        if (skinWeight.getComponent(j, n) > 0.001)
          assert(
            !/wing|elbow|wrist|finger/.test(coat.skeleton.bones[skinIndex.getComponent(j, n)].name),
            'wing pulls beak',
          );
    }
  shadow.add(rig);
  const move = flight(rig, i, true, () => {});
  return { rig, move, coat, previous: new Vector3() };
});
assert.equal(flock.length, 3);
const sun = new DirectionalLight(),
  eye = new PerspectiveCamera();
sun.position.set(-28, 38, 9);
eye.position.set(10, 1.63, 45);
const positions = [];
const renderer = {
  shadowMap: { needsUpdate: true },
  setRenderTarget() {},
  getRenderTarget() {
    return null;
  },
  render(scene) {
    const first = scene.children[0];
    assert(first.visible && first.geometry === flock[0].coat.geometry);
    positions.push(new Vector3().setFromMatrixPosition(first.matrix));
  },
};
let glide = 0,
  flap = 0;
for (let frame = 0; frame < 60 * 90; frame++) {
  const time = frame / 60;
  for (const { rig, previous, move } of flock) {
    move(time, 1);
    if (frame) assert(rig.position.distanceTo(previous) < 0.17);
    previous.copy(rig.position);
  }
  const left = flock[0].rig.getObjectByName('elbowL').rotation.z;
  const right = flock[0].rig.getObjectByName('elbowR').rotation.z;
  assert(Math.abs(left + right) < 1e-5);
  if (Math.abs(left) < 0.033) glide++;
  if (Math.abs(left) > 0.15) flap++;
  for (let i = 0; i < 3; i++) assert(flock[i].rig.position.distanceTo(flock[(i + 1) % 3].rig.position) > 6.4);
  if (frame < 60) shadow.draw(renderer, sun, eye);
}
assert(glide > 1200 && flap > 500);
assert.equal(positions.length, 60);
assert(renderer.shadowMap.needsUpdate);
assert(!flock[0].coat.castShadow);
for (let i = 1; i < positions.length; i++) assert(positions[i].distanceTo(positions[i - 1]) > 0.07);
eye.position.set(99, 1.63, 99);
shadow.draw(renderer, sun, eye);
assert.equal(positions.length, 60, 'skip distant shadow pass');
console.log('3 flight paths, wing articulation, daytime reset and 60 consecutive moving shadow poses passed');
