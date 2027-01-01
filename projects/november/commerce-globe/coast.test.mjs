// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { flock } from './gulls.ts';
import { compose, hear } from './sound.ts';
import { spawn } from './physics.ts';
import { keepPace } from './pace.ts';
import { listen } from '../../shared/tests/mixer.mjs';

test('gulls glide, bank and hold their pose at zero elapsed time', () => {
  const scene = new T.Scene(),
    fly = flock(scene),
    eye = new T.Vector3(0, 3, 0);
  const snapshot = () => scene.children.map((mesh) => Array.from(mesh.instanceMatrix.array));
  fly(0, eye, 0);
  const first = snapshot();
  for (let i = 0; i < 600; i++) {
    const bird = fly(1 / 30, eye, i / 60);
    assert.ok(bird.distance > 0 && Math.abs(bird.pan) <= 1);
  }
  const last = snapshot();
  assert.ok(last.flat().every(Number.isFinite));
  assert.notDeepEqual(last, first);
  fly(0, eye, 0);
  assert.deepEqual(snapshot(), last);
});

test('the foreground wash grows offshore and a nearby gull calls on its own side with a cooldown', () => {
  const desk = listen(compose, { recorded: true });
  const b = { ...spawn(), x: 0, z: 0, y: 0, speed: 0 };
  const input = { push: false, brake: false, steer: 0 };
  desk.play(hear(b, input, 0));
  const wave = desk.loops.find((l) => l.url.endsWith('pier.m4a'));
  const plaza = wave.loudness;
  b.z = 25;
  const calls = [];
  for (let i = 1; i <= 420; i++) {
    const info = hear(b, input, i / 60, { distance: 14, pan: -0.55 });
    const hits = desk.play(info, 1 / 60);
    for (const hit of hits) if (hit.kind === 'take' && hit.url.includes('gull')) calls.push(hit);
  }
  assert.ok(wave.loudness > plaza * 2);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].pan < 0 && calls[0].level < 0.35);
});

test('a slow device gives up the shade first and the mirrored sea second, and keeps both off', () => {
  const given = [];
  const pacing = keepPace([() => given.push('shade'), () => given.push('mirror')]);
  const ride = (seconds, frames) => {
    for (let i = 0; i < frames; i++) pacing(seconds);
  };
  ride(1 / 60, 900);
  assert.deepEqual(given, []);
  // Coming back from another tab is one long gap and not a slow device.
  for (let i = 0; i < 20; i++) {
    ride(1 / 60, 60);
    pacing(9);
  }
  assert.deepEqual(given, []);
  ride(1 / 25, 90);
  assert.deepEqual(given, ['shade']);
  ride(1 / 25, 90);
  assert.deepEqual(given, ['shade', 'mirror']);
  ride(1 / 60, 900);
  ride(1 / 25, 900);
  assert.deepEqual(given, ['shade', 'mirror']);
});
