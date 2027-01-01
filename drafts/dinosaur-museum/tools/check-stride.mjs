// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { walking } from '../src/stride.ts';

const visitor = { x: 0, z: 50, yaw: 0, outdoor: false };
const camera = new PerspectiveCamera();
const motion = walking(visitor);
const dt = 1 / 60;
const run = (speed, n = 240) => {
  let peak = 0,
    rises = 0,
    below = true;
  for (let i = 0; i < n; i++) {
    camera.position.set(visitor.x, 1.63, visitor.z);
    camera.rotation.set(0, visitor.yaw, 0);
    motion.tick(speed * dt, dt);
    motion.apply(camera);
    if (below && camera.position.y > 1.63) rises++;
    below = camera.position.y <= 1.63;
    peak = Math.max(peak, Math.abs(camera.position.y - 1.63));
  }
  return { peak, rises };
};
assert.equal(run(0).peak, 0);
const slow = run(2.68);
assert(slow.peak > 0.012 && slow.peak < 0.022 && slow.rises >= 8);
const quick = run(5.6);
assert(quick.rises > slow.rises);
assert(quick.peak > slow.peak && quick.peak < 0.026);
run(0);
assert.equal(camera.position.y, 1.63);
assert.equal(camera.rotation.z, 0);
visitor.outdoor = true;
visitor.yaw = Math.PI / 2;
motion.stop();
assert.equal(run(0).peak, 0);
run(2.68, 23);
assert(Math.abs(camera.position.z - visitor.z) > 0.001);
assert(Math.abs(camera.position.x - visitor.x) < 1e-9);
console.log('Walking, running, sway, rest and direction passed');
