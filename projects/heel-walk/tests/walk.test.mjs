// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {measure} from './measure.mjs';
import {early, solve, tuned} from '../src/gait.ts';

for (const walk of ['two', 'full']) test(`tuned walk, ${walk}`, () => {
  const m = measure(solve(tuned(walk)));
  assert.ok(m.heelSlip < 1, `heel slips ${m.heelSlip} mm`);
  assert.ok(m.ballSlip < 1, `ball slips ${m.ballSlip} mm`);
  assert.ok(m.sunk < .5, `sole ${m.sunk} mm below the floor`);
  assert.ok(m.clearance > 6, `swinging shoe passes ${m.clearance} mm above the floor`);
  assert.ok(m.overreach === 0, `${m.overreach} frames out of reach`);
  assert.ok(m.kneeMin > 4, `knee straightens to ${m.kneeMin}°`);
  assert.ok(m.kneeSpeed < 420, `knee turns at ${m.kneeSpeed}°/s`);
  assert.ok(m.kneeJerk < 45, `knee speed changes by ${m.kneeJerk}°/s within a frame`);
  assert.ok(m.backwards < .5, `body moves back ${m.backwards} mm`);
  assert.ok(m.legGap > 0, `lower legs overlap ${m.legGap} mm`);
  assert.ok(m.handGap > 4, `hand is ${m.handGap} mm from the hip`);
  assert.ok(m.rest < 1, `still moving at ${m.rest} mm/s at the end`);
});
test('early walk is steady on its feet too', () => {
  const m = measure(solve(early('full')));
  assert.ok(m.heelSlip < 1); assert.ok(m.backwards < .5); assert.equal(m.overreach, 0);
});
