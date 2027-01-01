// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { Scene, PerspectiveCamera, Vector3 } from 'three';
import { waterSounds } from '../src/wading.ts';
import { model } from './load-test.mjs';
import { members } from '../src/families.ts';
import { walker, footprint } from '../src/gait.ts';
import { habitats, wildSpecimen } from '../src/habitat.ts';
import { bank, bankHeight, channel, halfWidth, splashes, surface } from '../src/river.ts';
import { specimens } from '../src/specimens.ts';

for (let z = -85; z < 85; z += 0.1) {
  for (const sign of [-1, 1]) {
    const shore = channel(z) + sign * halfWidth(z);
    assert(Math.abs(bankHeight(bank(shore, z)) - surface) < 1e-6);
    assert(bankHeight(bank(shore + sign, z)) > surface);
    assert(Math.abs(bankHeight(bank(channel(z), z)) - surface + 0.32) < 0.01);
  }
}
const scene = new Scene(),
  camera = new PerspectiveCamera();
camera.position.set(-18.6, 1.63, 1.8);
const water = splashes(scene),
  spray = scene.getObjectByName('Foot spray');
water.update(0, camera);
assert(!water.step(1, 2, 0, 1, true, 0));
assert(!water.step(channel(70), 70, 0, 1, true, 0));
water.sip(channel(1), 1, 0, 0.33);
water.update(0.05, camera);
assert(!spray.visible && water.events.at(-5) < 0);
const noop = () => {};
const s = wildSpecimen(specimens.find((animal) => animal.id === 'galli'));
const rig = await model(s.id);
const hits = [];
let seed = 52,
  now = 0;
const choose = waterSounds(() => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const heard = { splash: [], drip: [] };
const play = (name, x, z, gain, speed) => {
  if (name !== 'splash' && name !== 'drip') return;
  assert(gain > 0 && speed > 0 && bank(x, z) < 0);
  hits.push(name);
  const cue = choose(name, now, gain, speed);
  if (cue) {
    assert.notEqual(cue.offset, heard[name].at(-1)?.offset);
    assert(cue.delay >= 0 && cue.delay <= (name === 'splash' ? 0 : 0.08));
    assert(cue.gain > 0 && cue.speed > 0);
    heard[name].push(cue);
  }
};
const walk = walker(
  rig,
  s,
  footprint(s),
  { water, land: noop, shadow: noop },
  play,
  members(s, true)[0],
  true,
  habitats.galli.slice(1),
);
const foot = rig.getObjectByName('backLFootPivot');
const [, , ankle, pad] = rig.getObjectByName('body').userData.legs.backL;
const offset = new Vector3().fromArray(pad).sub(new Vector3().fromArray(ankle)),
  p = new Vector3();
let low = 0,
  high = 0;
for (let i = 0; i < 18 * 60; i++) {
  const t = i / 60;
  now = t;
  walk(t, 1, t);
  water.update(t, camera);
  if (t > 3 && t < 6) {
    assert(spray.visible);
    foot.localToWorld(p.copy(offset));
    low = Math.min(low, p.y - pad[1] * rig.scale.y - surface);
    high = Math.max(high, p.y - surface);
  }
}
assert(low < -0.29 && low > -0.36 && high > 0.1, [low, high]);
assert(hits.filter((n) => n === 'splash').length > 10 && hits.filter((n) => n === 'drip').length > 10);
assert(!spray.visible);
assert.equal(heard.splash.length, hits.filter((n) => n === 'splash').length);
assert(heard.drip.length > 2 && heard.drip.length < hits.filter((n) => n === 'drip').length);
assert.equal(new Set(heard.splash.map((cue) => cue.offset)).size, 4);
assert.equal(new Set(heard.drip.map((cue) => cue.offset)).size, 3);
assert(new Set(heard.splash.map((cue) => cue.speed.toFixed(2))).size >= 6);
assert(water.events.at(-5) < 0, 'steps must preserve drinking waves');
assert(water.directions.some((value) => Math.abs(value) > 0.1 && Math.abs(value) < 0.99));
console.log('Audible contacts', heard.splash.length, heard.drip.length);
const count = hits.length;
walk(4, 1, 4);
assert.equal(hits.length, count, 'seek must be quiet');
console.log('Water entries and exits', count, 'deepest pad (m)', low);
