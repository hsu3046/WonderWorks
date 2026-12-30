// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {early, solve, tuned} from '../src/gait.ts';
import {Rig} from '../src/rig.ts';
import {coat, COUNT, HOLD, simulate, START} from '../src/soft.ts';

const work = walk => { const it = simulate(walk, new Rig()); let step; do step = it.next(); while (!step.done); return step.value; };
for (const [name, walk] of [['tuned', solve(tuned('full'))], ['early', solve(early('full'))]]) test(`cloth and hair, ${name}`, () => {
  const {data, frames, rate} = work(walk), at = (f, i, e) => data[(f * COUNT + i) * 3 + e];
  const far = (f, i, g, k) => Math.hypot(at(f, i, 0) - at(g, k, 0), at(f, i, 1) - at(g, k, 1), at(f, i, 2) - at(g, k, 2));
  assert.ok(data.every(Number.isFinite), 'every point has a place');
  assert.ok(frames / rate >= walk.plan.duration + HOLD, 'cloth still moves after the last step');
  let stretch = 0, shiver = 0, low = 9;
  for (let f = 2; f < frames - 2; f++) for (let i = 0; i < COUNT; i++) {
    let jump = 0;
    for (let e = 0; e < 3; e++) jump += ((at(f - 2, i, e) - 4 * at(f - 1, i, e) + 6 * at(f, i, e) - 4 * at(f + 1, i, e) + at(f + 2, i, e)) / 6) ** 2;
    shiver = Math.max(shiver, Math.sqrt(jump) * 1000);
    if (i < START.hair && i >= coat.across * 2) stretch = Math.max(stretch, far(f, i, f, i - coat.across) / coat.drop);
    low = Math.min(low, at(f, i, 1));
  }
  assert.ok(stretch < 1.25, `cloth stretches to ${stretch}`);
  assert.ok(shiver < .5, `a point shivers by ${shiver} mm`);
  assert.ok(low > .3, `hem hangs at ${low} m`);
  let still = 0; for (let i = 0; i < COUNT; i++) still = Math.max(still, far(frames - 1, i, frames - 2, i) * rate);
  assert.ok(still < .12, `still swings at ${still} m/s when the picture stops`);
});
test('the same walk always gives the same cloth', () => {
  const walk = solve(tuned('two')); assert.deepEqual(work(walk).data, work(walk).data);
});
