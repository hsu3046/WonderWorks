// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {Crowd} from '../src/crowd.ts';
import {photographs, pulse} from '../src/flashes.ts';
import {BEAT, solve, tuned} from '../src/gait.ts';

const {lenses} = new Crowd(), at = lenses.map((p, i) => ({p, i})), press = at.filter(({p}) => p.z > 13).map(({i}) => i), rest = at.filter(({p}) => p.z < 13).map(({i}) => i);
test('a flash is over at once', () => {
  assert.equal(pulse(-.001), 0); assert.equal(pulse(.01), 1); assert.ok(pulse(.1) < .15, `after a tenth of a second ${pulse(.1)} is left`); assert.equal(pulse(.3), 0);
});
test('the photographers', () => {
  for (const length of ['two', 'full']) {
    const walk = solve(tuned(length)), {plan} = walk, landed = plan.stretches[0].last, photos = photographs(walk, press, rest), lit = photos.filter(({lights}) => lights);
    assert.ok(lit.length > 4, `only ${lit.length} pictures`); assert.deepEqual(photos, photographs(walk, press, rest), 'the pictures are not the same every time');
    // More than three flashes in a second can harm people who are sensitive to flicker.
    for (const {at: t} of lit) assert.ok(lit.filter(({at: u}) => u >= t && u < t + 1).length <= 3, `more than three flashes in the second after ${t} s`);
    for (const {at: t, lens, lights} of photos) { assert.ok(t > (lights || !plan.turn ? landed - BEAT : plan.again) && t < (lights && plan.turn ? plan.turn.off : plan.duration), `a flash at ${t} s, and she is not there`); assert.ok(lenses[lens], 'a flash without a camera'); }
    // As she settles in a pose they all press the button at once.
    for (const {to} of walk.style.poses.filter(({arms}) => arms.some(Boolean))) { const t = landed + (to - .4) * BEAT - .07, near = photos.filter(p => p.at > t && p.at < t + .5); assert.ok(near.length > 7 && near.filter(({lights}) => lights).length === 3, `only ${near.length} flashes in the pose at ${t} s`); }
    // Nobody keeps time, and nobody takes two pictures running.
    const gaps = lit.slice(1).map(({at: t}, i) => t - lit[i].at); assert.ok(Math.max(...gaps) - Math.min(...gaps) > .15, 'the flashes keep time');
    lit.slice(1).forEach(({lens}, i) => assert.notEqual(lens, lit[i].lens, 'the same camera twice'));
  }
});
