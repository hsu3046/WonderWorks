// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {measure, measureAbove} from './measure.mjs';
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
  // A quick step turns the knee quicker: at a slow 0.95 seconds a step this would be 36.
  assert.ok(m.kneeJerk < 130, `knee speed changes by ${m.kneeJerk}°/s within a frame`);
  assert.ok(m.backwards < .5, `body moves back ${m.backwards} mm`);
  assert.ok(m.legGap > 0, `lower legs overlap ${m.legGap} mm`);
  assert.ok(m.handGap > 4, `hand is ${m.handGap} mm from the hip`);
  assert.ok(m.rest < 1, `still moving at ${m.rest} mm/s at the end`);
  assert.ok(m.restAbove < 6, `hands or head still move at ${m.restAbove} mm/s at the end`);
});
test('the upper body is not carried along like luggage', () => {
  const m = measureAbove(solve(tuned('full')));
  assert.ok(m.shoulder > 15, `the shoulder goes only ${m.shoulder} mm to and fro in the chest`);
  assert.ok(m.elbow > 9, `the elbow bends by only ${m.elbow}°`);
  assert.ok(m.twist > 12, `the palm turns by only ${m.twist}°`);
  assert.ok(m.head > 3 && m.head < 12, `the head turns by ${m.head}°`);
  assert.ok(m.fingers > .25, `the fingers open and close by only ${m.fingers}`);
  // The arms keep up with quicker steps, so the hands turn round quicker too.
  assert.ok(m.hand < 28, `a hand is jerked by ${m.hand} m/s²`);
});
test('she carries herself like a model on a runway', () => {
  const walk = solve(tuned('full')), m = measureAbove(walk), {landings, plants} = walk.plan;
  assert.ok(m.headTip < 2, `the head tips by ${m.headTip}°`);
  assert.ok(m.headNod < 4, `the head nods by ${m.headNod}°`);
  assert.ok(m.hipTip > 10, `the hips tip by only ${m.hipTip}°`);
  assert.ok(landings[4].t - landings[3].t < .53, 'the step has no drive');
  // The feet land on one line, and at the end the weight rests on one leg.
  for (const list of plants) for (const plant of list.slice(1, -1)) assert.ok(Math.abs(plant.x) < .03, `a foot lands ${plant.x} m beside the line`);
  assert.ok(Math.abs(walk.extras.load.at(-1) - .5) > .3);
});
test('the weight goes with the front foot and does not rock from side to side', () => {
  const m = measureAbove(solve(tuned('full')));
  assert.ok(Math.abs(m.lean) < 2, `the chest leans by ${m.lean}°`);
  assert.ok(m.neckAhead > -8, `the neck stays ${-m.neckAhead} mm behind the hips`);
  assert.ok(m.between > .45, `the hips are only ${m.between} of the way to the front foot as it lands`);
  assert.ok(m.headAside < 26, `the head swings ${m.headAside} mm from side to side`);
  assert.ok(m.hipAside > 40, `the hips move only ${m.hipAside} mm`);
  assert.ok(m.stiff < 1, `the knee behind straightens by ${m.stiff}° as she pushes off`);
  assert.ok(m.beat > 1.05, `the hips answer a landing without a beat: ${m.beat}`);
  assert.ok(m.offBend > 25, `the knee behind is bent by only ${m.offBend}° as the toe leaves`);
});
test('early walk is steady on its feet too', () => {
  const m = measure(solve(early('full')));
  assert.ok(m.heelSlip < 1); assert.ok(m.backwards < .5); assert.equal(m.overreach, 0);
});
