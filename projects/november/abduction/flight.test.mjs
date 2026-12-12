// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { flight } from './flight.ts';
import {
  blackout,
  closeEyes,
  duration,
  escape,
  impact,
  lightsOut,
  sceneTime,
  settled,
  wake,
} from './escape.ts';

test('hatch is open through boarding and latched before takeoff', () => {
  let entered = false;
  for (let tick = 55 * 120; tick <= 65 * 120; tick++) {
    const t = tick / 120;
    const { feet, sill, open, aboard, power, bank, launch } = flight(t);
    const clearance = feet - sill;
    // Include the ears above the back, and leave room for dangling hooves.
    if (clearance >= -1.85 && clearance < 0.19) {
      assert.equal(open, 1, 'obstructed entry at ' + t);
      assert.equal(aboard, false);
      entered = true;
    }
    if (entered && open < 1) assert.ok(clearance >= 0.19);
    if (aboard) assert.equal(open, 0);
    if (bank || launch) {
      assert.ok(aboard);
      assert.equal(power, 0);
    }
  }
  assert.ok(entered);
  assert.equal(flight(61.6).aboard, false);
  assert.equal(flight(62.2).aboard, true);
});

test('departure accelerates instead of stopping in view', () => {
  const times = [62.9, 63.3, 63.7, 64.1, 64.5];
  const heights = times.map((t) => flight(t).altitude);
  const rises = heights.slice(1).map((height, i) => height - heights[i]);
  assert.ok(rises.every((rise, i) => rise > (i ? rises[i - 1] : 0)));
  assert.ok(flight(64.75).altitude > 84);
});

test('the retreat clears the sign before the camera falls onto its side', () => {
  const camera = new PerspectiveCamera();
  const facing = new Vector3();
  escape(camera, 64.4);
  const start = camera.position.clone();
  escape(camera, 65.36);
  assert.ok(camera.position.x < start.x - 1.5);
  assert.ok(camera.getWorldDirection(facing).x > 0.9);
  const previous = camera.clone();
  for (let frame = 1; 65.36 + frame / 120 <= lightsOut; frame++) {
    const t = 65.36 + frame / 120;
    escape(camera, t);
    assert.ok(Math.hypot(camera.position.x + 9.8, camera.position.z - 13.08) > 1.65);
    assert.ok(camera.position.distanceTo(previous.position) < 0.065, 'position jump at ' + t);
    assert.ok(camera.quaternion.angleTo(previous.quaternion) < 0.05, 'angle jump at ' + t);
    assert.ok(camera.position.y > camera.near, 'lens clips through the road at ' + t);
    previous.copy(camera);
  }
  escape(camera, 70.18);
  assert.ok(camera.position.y > 1.4);
  escape(camera, impact);
  assert.ok(camera.position.y < 0.16);
  assert.ok(Math.abs(new Vector3(1, 0, 0).applyQuaternion(camera.quaternion).y) > 0.9);
  escape(camera, impact + 0.07);
  assert.ok(camera.position.y > 0.2, 'small impact rebound');
  escape(camera, lightsOut);
  assert.ok(camera.position.y < 0.14);
});

test('a full second at rest before a gradual blink, two seconds black and a soft return', () => {
  const camera = new PerspectiveCamera();
  escape(camera, settled);
  const rest = camera.clone();
  assert.equal(duration, 76);
  assert.equal(closeEyes - settled, 1);
  assert.ok(lightsOut - closeEyes > 1.4);
  assert.equal(wake - lightsOut, 2);
  for (let tick = 0; tick <= 120; tick++) {
    const t = settled + tick / 120;
    escape(camera, t);
    assert.deepEqual(camera.position, rest.position);
    assert.ok(camera.quaternion.angleTo(rest.quaternion) < 1e-7);
    assert.equal(blackout(t), 0);
  }
  let previous = 0;
  for (let tick = 1; tick <= 144; tick++) {
    const shade = blackout(closeEyes + ((lightsOut - closeEyes) * tick) / 144);
    assert.ok(shade > previous && shade - previous < 0.012);
    previous = shade;
  }
  for (let tick = 0; tick <= 240; tick++) assert.equal(blackout(lightsOut + tick / 120), 1);
  assert.ok(blackout(wake + 0.2) > 0 && blackout(wake + 0.2) < 1);
  assert.equal(blackout(duration), 0);
  assert.equal(blackout(0), 0);
});

test('hold the ground view through the eyelid pass and restore the opening only under black', () => {
  assert.equal(sceneTime(impact), impact);
  assert.equal(sceneTime(closeEyes), settled);
  assert.equal(sceneTime(lightsOut - 0.001), settled);
  assert.equal(blackout(lightsOut), 1);
  assert.equal(sceneTime(wake), sceneTime(0));
  assert.equal(sceneTime(duration), sceneTime(0));
});

test('running camera is deterministic after scrubbing, with varied footfalls', () => {
  const camera = new PerspectiveCamera();
  const widening = escape(camera, 68.45);
  const sprint = camera.clone();
  assert.ok(widening > 8);
  escape(camera, 68.75);
  assert.ok(sprint.quaternion.angleTo(camera.quaternion) > 0.04);
  escape(camera, 71.9);
  assert.equal(escape(camera, 68.45), widening);
  assert.deepEqual(camera.position, sprint.position);
  assert.ok(camera.quaternion.angleTo(sprint.quaternion) < 1e-7);
});
