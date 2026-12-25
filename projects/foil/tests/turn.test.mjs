// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { guide, hand, maxLean, moved, rest, settled, swung, turned, turnRate, unwound } from '../src/turn.ts';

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

const still = { yaw: 0, lean: 0 };
function run(motion, goal, pull, seconds, fps = 60) {
  const path = [];
  for (let i = 0; i < Math.round(seconds * fps); i++) { motion = moved(motion, goal, pull, 1 / fps); path.push(motion.pose); }
  return { motion, path };
}

test('let go, the card runs on, slows down all the way, and stops for good', () => {
  const { motion, path } = run({ pose: still, speed: { yaw: 2, lean: 0 } }, null, hand, 4), at = s => path[Math.round(s * 60) - 1].yaw;
  assert.ok(at(.05) > .09, 'it sets off at the speed it had');
  assert.ok(at(.5) > at(1) - at(.5) && at(1) - at(.5) > at(1.5) - at(1));
  assert.ok(motion.pose.yaw > .7 && motion.pose.yaw < 1, `${motion.pose.yaw}`);
  assert.equal(motion.speed.yaw, 0);
  assert.ok(settled(motion, null));
  assert.ok(run({ pose: still, speed: { yaw: 500, lean: 0 } }, null, hand, 8).motion.pose.yaw < 6.3, 'no more than one turn');
});

test('the card trails the hand by a moment and comes to it', () => {
  let motion = { pose: still, speed: still }, goal = still;
  for (let i = 0; i < 60; i++) { goal = turned(goal, 2 / 60, 0); motion = moved(motion, goal, hand, 1 / 60); }
  const behind = (goal.yaw - motion.pose.yaw) / 2;
  assert.ok(behind > .04 && behind < .08, `${behind} s behind`);
  const { motion: end, path } = run(motion, goal, hand, .6), past = Math.max(...path.map(p => p.yaw)) - goal.yaw;
  assert.ok(past > 0 && past < .03, `${past}`);
  assert.ok(settled(end, goal));
});

test('a lean that runs on is caught softly at its limit', () => {
  const { motion, path } = run({ pose: { yaw: 0, lean: .9 }, speed: { yaw: 0, lean: 6 } }, null, hand, 4);
  assert.ok(Math.max(...path.map(p => p.lean)) < maxLean + .25);
  assert.ok(motion.pose.lean < maxLean + .001 && motion.pose.lean > .8);
  assert.ok(settled(motion, null));
});

test('the feel does not depend on the screen refresh rate', () => {
  const from = { pose: { yaw: 1, lean: .3 }, speed: { yaw: 5, lean: 1 } };
  for (const [goal, pull] of [[null, hand], [rest, guide], [rest, hand]]) {
    const [a, b] = [60, 120].map(fps => run(from, goal, pull, .3, fps).motion.pose);
    assert.ok(Math.hypot(a.yaw - b.yaw, a.lean - b.lean) < 1e-9);
  }
  assert.ok(Number.isFinite(moved(from, rest, hand, 0).pose.yaw));
});

test('the cover starts softly, never passes flat or shut, and can turn back midway', () => {
  let cover = { open: 0, speed: 0 }; const path = [];
  for (let i = 0; i < 90; i++) path.push((cover = swung(cover, 1, 1 / 60)).open);
  assert.ok(path[0] < .02 && path[1] - path[0] > path[0], 'it gathers speed');
  assert.deepEqual(cover, { open: 1, speed: 0 });
  for (let i = 0; i < 12; i++) cover = swung(cover, 0, 1 / 60);
  const before = cover; cover = swung(cover, 1, 1 / 60);
  assert.ok(cover.open < before.open, 'its weight carries it on for a moment');
  for (let i = 0; i < 90; i++) { cover = swung(cover, i % 20 < 10 ? 1 : 0, 1 / 30); assert.ok(cover.open >= 0 && cover.open <= 1); }
});

test('a reset takes the short way home', () => {
  for (const turns of [-3, -1, 0, 2]) {
    const pose = unwound({ yaw: rest.yaw + turns * Math.PI * 2 + 1, lean: .4 }, rest);
    assert.ok(Math.abs(pose.yaw - rest.yaw - 1) < 1e-9);
    assert.equal(pose.lean, .4);
  }
});
