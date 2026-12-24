// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Flow} from '../runtime/flow.ts';

test('whoever reads the flow gets its current state, even right after a reset', () => {
  // Stands in for the graphics card: it only checks that no pass reads the target it draws into.
  let draws = 0;
  const passes = {renderer: {extensions: {has: () => true}}, draw(material, target) {
    draws++;
    assert.notEqual(material.uniforms.tFlow?.value, target.texture);
  }};
  const flow = new Flow(passes, {columns: 4, rows: 4, cell: 1, gravity: 9.81, roughness: .04, step: .1, fastest: 5});
  // A scene copies the uniforms once and keeps them.
  const {tFlow} = {...flow.uniforms}, current = when => assert.equal(tFlow.value, flow.texture, when);
  current('before anything has run');
  flow.load(new Float32Array(64));
  current('after filling');
  flow.once();
  current('after a step');
  flow.shift(new Float32Array(16), flow.texture);
  current('after the ground moved');
  flow.load(new Float32Array(64));
  assert.equal(flow.update(0), 0);
  current('after filling again while paused');
  assert.equal(draws, 5);
  flow.dispose();
});
