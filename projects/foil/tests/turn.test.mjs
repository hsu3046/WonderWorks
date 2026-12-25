// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { glided, maxLean, rest, settle, tracked, turned, turnRate, unwound } from '../src/turn.ts';

test('dragging around in a circle brings the card back exactly, never crooked', () => {
  let pose = rest;
  const steps = 90, rate = turnRate(600);
  for (let i = 0; i < steps; i++) {
    const angle = i / steps * Math.PI * 2;
    pose = turned(pose, Math.cos(angle) * 7 * rate, Math.sin(angle) * 7 * rate);
  }
  assert.ok(Math.hypot(pose.yaw - rest.yaw, pose.lean - rest.lean) < 1e-9);
});

test('the lean stops at 60 degrees and turns back at once', () => {
  const far = turned(rest, 0, 9);
  assert.equal(far.lean, maxLean);
  assert.ok(turned(far, 0, -.1).lean < maxLean);
  assert.equal(turned(rest, 0, -9).lean, -maxLean);
  assert.ok(turned(rest, 20, 0).yaw > 19, 'sideways it goes all the way round');
});

test('a drag across the card turns it the same amount at every size', () => {
  for (const width of [200, 317, 607, 900]) assert.ok(Math.abs(width * turnRate(width) - Math.PI * 5 / 6) < 1e-9);
  assert.ok(Number.isFinite(turnRate(0)));
});

test('the glide starts at the release speed and is limited', () => {
  let speed = { x: 0, y: 0 };
  for (let i = 0; i < 60; i++) speed = tracked(speed, 8, 0, 16);
  assert.ok(Math.abs(speed.x - .5) < 1e-6);
  const rate = turnRate(600), end = glided(rest, speed, rate, 10);
  assert.ok(Math.abs((end.yaw - rest.yaw) * settle - .5 * 1000 * rate) < 1e-4, 'easing sets off at the pointer speed');
  assert.ok(glided(rest, { x: 99, y: 0 }, rate, 0).yaw - rest.yaw <= 1);
  assert.equal(glided(rest, speed, rate, 200), rest);
  assert.ok(Number.isFinite(tracked(speed, 5, 5, 0).x), 'two events in the same instant');
});

test('a reset takes the short way home', () => {
  for (const turns of [-3, -1, 0, 2]) {
    const pose = unwound({ yaw: rest.yaw + turns * Math.PI * 2 + 1, lean: .4 }, rest);
    assert.ok(Math.abs(pose.yaw - rest.yaw - 1) < 1e-9);
    assert.equal(pose.lean, .4);
  }
});
