// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DepthTexture, Scene } from 'three';
import { cue } from '../src/cues.ts';
import { fireworks, receiverLights, shells } from '../src/fireworks.ts';
import { end } from '../src/track.ts';
import { filmTime } from '../src/clock.ts';

test('Each rising comet reaches its burst in the room behind the greeting', () => {
  const effect = fireworks(null);
  const { startAt, launch, life } = effect.scene.children[0].geometry.attributes;
  const comets = [];
  for (let i = 0; i < startAt.count; i++) {
    // Comets, unlike the smaller fountain sparks, launch 1 cm behind the card.
    if (Math.abs(startAt.getY(i) - 17.2) < 1e-5 && startAt.getZ(i) === -1) comets.push(i);
  }
  assert.equal(comets.length, shells.length);
  assert.ok(Math.abs(filmTime(cue.button + shells[0][0]) - 43.54262) < 1 / 60);
  for (const [n, [when, x, y, z, radius]] of shells.entries()) {
    const i = comets[n];
    const dt = when - startAt.getW(i);
    const k = launch.getW(i);
    const travel = (1 - Math.exp(-k * dt)) / k;
    assert.ok(dt > 0 && dt < life.getX(i));
    assert.ok(cue.button + when < end);
    // The largest shell must leave a gap to the back of the paper.
    assert.ok(z + radius * 1.105 * 0.77 < -0.28);
    const error = Math.hypot(
      startAt.getX(i) + launch.getX(i) * travel - x,
      startAt.getY(i) + launch.getY(i) * travel - (980.665 / k) * (dt - travel) - y,
      startAt.getZ(i) + launch.getZ(i) * travel - z,
    );
    assert.ok(error < 0.001, 'Missed burst ' + n + ' by ' + error + ' cm');
  }
  effect.dispose();
});

test('Scrubbing the ending restores the same sparks and reflected light without leaving a glow', () => {
  const depth = new DepthTexture(1, 1);
  const effect = fireworks(depth);
  const mesh = effect.scene.children[0];
  const room = new Scene();
  const reflect = receiverLights(room);
  const state = t => {
    reflect(t);
    const amount = effect.update(t, 1080, 38, 1);
    return {
      amount,
      visible: mesh.visible,
      time: mesh.material.uniforms.time.value,
      lights: room.children.map(l => l.color.toArray().map(c => c * l.intensity)),
    };
  };
  assert.equal(mesh.material.uniforms.roomDepth.value, depth);
  assert.equal(mesh.material.depthWrite, false);
  assert.equal(room.children.length, 2);
  const before = state(cue.button);
  assert.equal(before.visible, false);
  assert.equal(before.amount, 0);
  assert.ok(before.lights.flat().every(v => v === 0));
  const during = state(cue.button + shells[0][0] + 0.02);
  assert.ok(during.visible && during.amount > 0 && during.lights.flat().every(v => v > 0));
  const last = state(end);
  assert.ok(last.visible && last.amount === 1);
  assert.notDeepEqual(during.lights, last.lights);
  assert.deepEqual(state(cue.button), before);
  assert.deepEqual(state(end), last);
  effect.dispose();
  depth.dispose();
});
