// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { duration, view, footfalls, leadIn } from './walk.ts';
import { nose, velocity, stopTime, opening, doorTime, whiteout } from './rail.ts';
import { rate, soundtrack } from './ambience.ts';

test('the run clears the stairs, seats, pillars and stop fence', () => {
  let previous = view(0);
  assert.equal(duration * 60, 1821);
  for (let i = 1; i <= 1821; i++) {
    const pose = view(i / 60);
    assert.ok(pose.every(Number.isFinite));
    const [x, west] = pose;
    // After stopping, the camera leans closer to the doorway. Keep the eye
    // inside the tactile strip (centre 3.376 m, width 0.6 m) even in the hold.
    const stripEdge = 3.376 - 0.6 / 2;
    assert.ok(Math.abs(x) < (i / 60 < doorTime ? 2.85 : stripEdge - 0.12));
    if (west >= 19.5 && west <= 35.9) assert.ok(x > 2.1);
    if (west >= 42.8) assert.ok(x < -1.28);
    for (let j = 0; j < 10; j++) {
      const offset = j === 3 || j === 4 ? 1.52 : 0;
      assert.ok(Math.hypot(Math.abs(x) - offset, west - 2.2 - 8.25 * j) > 0.73);
    }
    assert.ok(pose[1] >= previous[1] && pose[1] < 75);
    assert.ok(Math.abs(pose[2] - previous[2]) < 5.4);
    previous = pose;
  }
});
test('scrubbing restores each glance', () => {
  const times = [1.45, 3.25, 7, 11.9, 20].map((t) => t + leadIn);
  const headings = times.map((t) => view(t)[2]);
  assert.ok(headings[0] > 50 && headings[1] < -130 && Math.abs(headings[2]) < 3);
  assert.ok(headings[3] < -30 && headings[4] < -75);
  assert.deepEqual(
    times.reverse().map((t) => view(t)[2]),
    headings.reverse(),
  );
});
test('the soundtrack has exactly one stereo pair per sample, with headroom', () => {
  const track = soundtrack();
  assert.equal(track.length, (2 * rate * 30350) / 1000);
  const peak = track.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
  assert.ok(peak > 0.05 && peak < 1);
  const energy = (s) => track.subarray(2 * rate * s, 2 * rate * (s + 1)).reduce((n, x) => n + x * x, 0);
  assert.ok(energy(leadIn + 4) > energy(1) * 4);
  assert.ok(energy(leadIn + 4) > energy(leadIn + 17) * 4);
});

test('the cab crosses the gaze as the train is heard and slows to a full stop', () => {
  const lineOfSight = (t) => {
    const [x, west, yaw] = view(t);
    return (Math.atan2(-5.915 - x, -west - nose(t)) * 180) / Math.PI - yaw;
  };
  for (let i = 196; i <= 265; i++) assert.ok(Math.abs(lineOfSight(leadIn + i / 60)) < 9);
  assert.ok(Math.abs(velocity(leadIn + 11) - (view(leadIn + 11.1)[1] - view(leadIn + 10.9)[1]) * 5) < 0.5);
  assert.ok(velocity(leadIn + 4) > velocity(leadIn + 10));
  assert.equal(velocity(stopTime), 0);
  assert.equal(nose(stopTime), nose(duration));
});

test('camera transfers weight on the same beats as the stereo footsteps', () => {
  let last = 0;
  for (const [t, west, weight] of footfalls) {
    assert.ok(t > last && t < duration && weight > 0);
    assert.ok(Math.abs(view(t)[1] - west) < 0.01);
    assert.ok(view(t + 0.19)[5] > view(t + 0.055)[5]);
    last = t;
  }
  const pace = (t) => (view(t + 0.1)[1] - view(t - 0.1)[1]) / 0.2;
  for (let frame = 360; frame < 1010; frame++) {
    const time = leadIn + frame / 60;
    assert.ok(pace(time) > 4.88 && pace(time) < 6.2);
  }
  assert.ok(pace(leadIn + 19.88) < 0.03);
});

test('the train stops before the matching doors open in front of the runner', () => {
  assert.ok(doorTime > stopTime);
  assert.equal(opening(stopTime), 0);
  assert.equal(opening(duration), 1);
  assert.ok(Math.abs(nose(stopTime) + 2.5 + 74.55) < 0.01);
  const [x, west, yaw] = view(duration);
  assert.ok(west > 74);
  const towardDoor = (Math.atan2(-4.46 - x, 74.55 - west) * 180) / Math.PI;
  assert.ok(Math.abs(yaw - towardDoor) < 3);
});

test('turns stay continuous and the horizon remains level during the entire shot', () => {
  let previous = view(0);
  let angularRate = 0;
  for (let i = 1; i <= duration * 60; i++) {
    const pose = view(i / 60);
    const rate = (pose[2] - previous[2]) * 60;
    assert.ok(
      Math.abs(rate) < (i > leadIn * 60 + 125 && i < leadIn * 60 + 193 ? 322 : 85) &&
        Math.abs(rate - angularRate) < 19,
    );
    assert.ok(Math.abs(pose[4]) < 2.75);
    assert.ok(Math.abs(pose[5] - previous[5]) < 0.0145);
    angularRate = rate;
    previous = pose;
  }
});

test('the prelude leaves time for the sunset before the train and preserves a final hold', () => {
  for (let i = 0; i <= 600; i++) {
    const [x, west, yaw] = view(i / 60);
    assert.ok(x > 1.8 && west < 0 && yaw > 40);
    assert.ok(nose(i / 60) > 24);
  }
  assert.ok(footfalls[0][0] > 12);
  assert.ok(duration - doorTime > 3);
});

test('whiteout begins at the first glimpse and holds through the end', () => {
  assert.equal(whiteout(doorTime + 0.12), 0);
  assert.ok(whiteout(doorTime + 0.15) > 0);
  assert.ok(whiteout(doorTime + 0.6) < 0.3);
  assert.ok(whiteout(doorTime + 1.19) > 0.6);
  for (let i = Math.floor(doorTime * 60); i < duration * 60; i++) {
    assert.ok(whiteout(i / 60) <= whiteout((i + 1) / 60));
  }
  assert.equal(whiteout(duration - 1), 1);
});
