// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {solve, tuned} from '../src/gait.ts';
import {Rig} from '../src/rig.ts';
import {coat, COUNT, simulate, START} from '../src/soft.ts';

const work = walk => { const it = simulate(walk, new Rig()); let step; do step = it.next(); while (!step.done); return step.value; };
test('cloth and hair', () => {
  const walk = solve(tuned('full'));
  const {data, frames, rate} = work(walk), at = (f, i, e) => data[(f * COUNT + i) * 3 + e];
  const far = (f, i, g, k) => Math.hypot(at(f, i, 0) - at(g, k, 0), at(f, i, 1) - at(g, k, 1), at(f, i, 2) - at(g, k, 2));
  assert.ok(data.every(Number.isFinite), 'every point has a place');
  assert.ok((frames - 1) / rate >= walk.plan.duration - 1 / rate, 'the cloth ends before the walk');
  let stretch = 0, shiver = 0, low = 9;
  for (let f = 2; f < frames - 2; f++) for (let i = 0; i < COUNT; i++) {
    let jump = 0;
    for (let e = 0; e < 3; e++) jump += ((at(f - 2, i, e) - 4 * at(f - 1, i, e) + 6 * at(f, i, e) - 4 * at(f + 1, i, e) + at(f + 2, i, e)) / 6) ** 2;
    shiver = Math.max(shiver, Math.sqrt(jump) * 1000);
    if (i < START.hair && i >= coat.across * 2) stretch = Math.max(stretch, far(f, i, f, i - coat.across) / coat.drop);
    low = Math.min(low, at(f, i, 1));
  }
  // On the straight it stays below 1.2. The turn swings the hem out and pulls a little more.
  assert.ok(stretch < 1.3, `cloth stretches to ${stretch}`);
  // One point for one frame, as she slows down for her pose. In the picture that is less than a pixel.
  assert.ok(shiver < .6, `a point shivers by ${shiver} mm`);
  assert.ok(low > .3, `hem hangs at ${low} m`);
  // Two seconds after her last step the coat hangs still. The long hair takes its time, but it swings less and less.
  const {last} = walk.plan.stretches[0], swing = (beats, from, to) => { const f = Math.floor((last + beats * 60 / 126) * rate); let most = 0; for (let i = from; i < to; i++) most = Math.max(most, far(f, i, f - 1, i) * rate); return most; };
  assert.ok(swing(3.9, 0, START.hair) < .12, `the coat still swings at ${swing(3.9, 0, START.hair)} m/s while she holds her first pose`);
  assert.ok(swing(3.9, START.hair, COUNT) < .4, `the hair still swings at ${swing(3.9, START.hair, COUNT)} m/s while she holds her first pose`);
});
test('the same walk always gives the same cloth', () => {
  const walk = solve(tuned('two')); assert.deepEqual(work(walk).data, work(walk).data);
});
