// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {solve, tuned} from '../src/gait.ts';
import {Rig} from '../src/rig.ts';
import {Quaternion, Vector3} from 'three';
import {read} from '../src/gait.ts';
import {sheets} from '../src/sheets.ts';
import {last as rest, SIZE} from '../src/shoe.ts';
import {count, hangs, justBefore, simulate, START} from '../src/soft.ts';

const work = (walk, cut) => { const it = simulate(walk, new Rig(), cut); let step; do step = it.next(); while (!step.done); return step.value; };
test('cloth and hair', () => {
  const walk = solve(tuned('full')), {coat} = sheets, COUNT = count('coat');
  const {data, frames, rate} = work(walk), at = (f, i, e) => data[(f * COUNT + i) * 3 + e];
  const far = (f, i, g, k) => Math.hypot(at(f, i, 0) - at(g, k, 0), at(f, i, 1) - at(g, k, 1), at(f, i, 2) - at(g, k, 2));
  assert.ok(data.every(Number.isFinite), 'every point has a place');
  assert.ok((frames - 1) / rate >= walk.plan.duration, 'the cloth ends before the walk');
  let stretch = 0, shiver = 0, low = 9;
  for (let f = 2; f < frames - 2; f++) for (let i = 0; i < COUNT; i++) {
    let jump = 0;
    for (let e = 0; e < 3; e++) jump += ((at(f - 2, i, e) - 4 * at(f - 1, i, e) + 6 * at(f, i, e) - 4 * at(f + 1, i, e) + at(f + 2, i, e)) / 6) ** 2;
    shiver = Math.max(shiver, Math.sqrt(jump) * 1000);
    if (i >= START.sheet + coat.across * 2) stretch = Math.max(stretch, far(f, i, f, i - coat.across) / coat.drop);
    low = Math.min(low, at(f, i, 1));
  }
  // On the straight it stays below 1.2. The turn swings the hem out and pulls a little more.
  assert.ok(stretch < 1.3, `cloth stretches to ${stretch}`);
  // One point for one frame, as she slows down for her pose. In the picture that is less than a pixel.
  assert.ok(shiver < .6, `a point shivers by ${shiver} mm`);
  assert.ok(low > .3, `hem hangs at ${low} m`);
  // Two seconds after her last step the coat hangs still. The long hair takes its time, but it swings less and less.
  const {last} = walk.plan.stretches[0], swing = (beats, from, to) => { const f = Math.floor((last + beats * 60 / 126) * rate); let most = 0; for (let i = from; i < to; i++) most = Math.max(most, far(f, i, f - 1, i) * rate); return most; };
  assert.ok(swing(3.9, START.sheet, COUNT) < .12, `the coat still swings at ${swing(3.9, START.sheet, COUNT)} m/s while she holds her first pose`);
  assert.ok(swing(3.9, START.hair, START.sheet) < .4, `the hair still swings at ${swing(3.9, START.hair, START.sheet)} m/s while she holds her first pose`);
});
test('the same walk always gives the same cloth', () => {
  const walk = solve(tuned('two')); assert.deepEqual(work(walk).data, work(walk).data);
});
/** Shins as src/feet.ts draws them: height, half width, half depth and middle. */
const SHIN = [[.19, .0275, .0338, -.006], [.29, .036, .043, -.013], [.395, .0452, .0515, -.018], [.5, .0418, .0478, -.0095]];
for (const cut of ['midi', 'long', 'slip', 'column']) test(`the ${cut} skirt closes round her legs`, () => {
  const walk = solve(tuned('full')), {data, frames, rate} = work(walk, cut), {across, down, drop, pins} = sheets[cut], N = count(cut), X = (f, r, c, e) => data[(f * N + START.sheet + r * across + c % across) * 3 + e];
  assert.equal(pins.length, across * 2); assert.ok(data.every(Number.isFinite), 'every point has a place');
  let stretch = 0, pulled = 0, shiver = 0, low = 9, outside = 0, seen = 0, deepest = 0; const f3 = new Vector3(), q = new Quaternion(), v = new Vector3(), at = new Vector3();
  for (let f = 2; f < frames - 2; f++) for (let r = 2; r < down; r++) for (let c = 0; c < across; c++) {
    let jump = 0, far = 0; for (let e = 0; e < 3; e++) { jump += ((X(f - 2, r, c, e) - 4 * X(f - 1, r, c, e) + 6 * X(f, r, c, e) - 4 * X(f + 1, r, c, e) + X(f + 2, r, c, e)) / 6) ** 2; far += (X(f, r, c, e) - X(f, r - 1, c, e)) ** 2; }
    shiver = Math.max(shiver, Math.sqrt(jump) * 1000); stretch = Math.max(stretch, Math.sqrt(far) / drop); if (far > (1.6 * drop) ** 2) pulled++; low = Math.min(low, X(f, r, c, 1));
  }
  // Cut the skirt level at the height of a point of the shin: going from there to one side, an odd number of its threads must be crossed.
  for (let f = 0; f < frames; f += 24) {
    let hem = -9; for (let c = 0; c < across; c++) hem = Math.max(hem, X(f, down - 1, c, 1));
    for (const tag of ['L', 'R']) for (const [y, rx, rz, cz] of SHIN) for (let a = 0; a < 8; a++) {
      read(walk, `foot${tag}`, f / rate, at, q); read(walk, `shin${tag}`, f / rate, f3, q); const turn = a / 4 * Math.PI;
      v.set(Math.cos(turn) * rx * SIZE, (y - rest.ankle) * SIZE, (cz + Math.sin(turn) * rz) * SIZE).applyQuaternion(q).add(at); if (v.y < hem + .01) continue; seen++;
      let crossed = 0, near = 9;
      for (let r = 1; r < down - 1; r++) for (let c = 0; c < across; c++) for (const t of [[[r, c], [r + 1, c], [r, c + 1]], [[r, c + 1], [r + 1, c], [r + 1, c + 1]]]) {
        const ends = []; for (const [m, n] of [[0, 1], [1, 2], [2, 0]]) { const p = t[m], o = t[n], ya = X(f, ...p, 1), yb = X(f, ...o, 1); if (ya > v.y !== yb > v.y) { const h = (v.y - ya) / (yb - ya); ends.push([X(f, ...p, 0) * (1 - h) + X(f, ...o, 0) * h, X(f, ...p, 2) * (1 - h) + X(f, ...o, 2) * h]); } }
        if (ends.length < 2) continue; const [[x0, z0], [x1, z1]] = ends; if (z0 > v.z !== z1 > v.z && x0 + (v.z - z0) / (z1 - z0) * (x1 - x0) > v.x) crossed++;
        const ex = x1 - x0, ez = z1 - z0, u = Math.min(1, Math.max(0, ((v.x - x0) * ex + (v.z - z0) * ez) / (ex * ex + ez * ez + 1e-12))); near = Math.min(near, Math.hypot(v.x - x0 - ex * u, v.z - z0 - ez * u));
      }
      if (crossed % 2 === 0) { outside++; deepest = Math.max(deepest, near); }
    }
  }
  assert.ok(seen > 500 && outside < seen / 500 && deepest < .008, `${outside} of ${seen} places of her shins are outside, up to ${deepest * 1000} mm`);
  // A quick knee pulls a few threads for a moment.
  assert.ok(stretch < 2.4 && pulled < frames * across * down / 20000, `cloth stretches to ${stretch}, and ${pulled} times by more than a half`); assert.ok(shiver < 4, `a point shivers by ${shiver} mm`);
  assert.ok(low > (sheets[cut].shoes ? .011 : .3), `the hem hangs at ${low} m`);
});
test('clothes that she puts on half way hang at once', () => {
  const walk = solve(tuned('full')), hips = new Vector3(), q = new Quaternion();
  // On her way out, in a pose, in the turn and on her way back.
  for (const cut of ['coat', 'midi', 'long', 'slip', 'column']) for (const t of [6, 17, 22.9, 27.4]) {
    const it = simulate(walk, new Rig(), cut, justBefore(t)), N = count(cut), {across, drop} = sheets[cut]; let step; do step = it.next(); while (!step.done && step.value.ready < (t + 1.5) * step.value.rate);
    const soft = step.value, {rate, first, ready, data} = soft, X = (f, i, e) => data[((f - first) * N + i) * 3 + e];
    assert.ok(first > 0 && hangs(soft, t) && !hangs(soft, t - 1), `${cut}: it hangs from ${first / rate} s on, and she changes at ${t} s`);
    let stretch = 0, pulled = 0, away = 0, threads = 0;
    for (let f = Math.floor(t * rate); f < ready; f++) { read(walk, 'pelvis', f / rate, hips, q); for (let i = START.sheet; i < N; i++) {
      away = Math.max(away, Math.hypot(X(f, i, 0) - hips.x, X(f, i, 1) - hips.y, X(f, i, 2) - hips.z)); if (i < START.sheet + across * 2) continue;
      const far = Math.hypot(...[0, 1, 2].map(e => X(f, i, e) - X(f, i - across, e))) / drop; stretch = Math.max(stretch, far); threads++; if (far > 1.6) pulled++;
    } }
    assert.ok(away < 1.5, `${cut} at ${t} s: a point is ${away} m away from her`); assert.ok(stretch < 2.4 && pulled < threads / 2000, `${cut} at ${t} s: cloth stretches to ${stretch}, and ${pulled} of ${threads} threads by more than a half`);
  }
});
test('trousers need no more cloth than the waist that her body carries', () => {
  const walk = solve(tuned('two')), {data, frames} = work(walk, 'none'), N = count('none'); assert.equal(N - START.sheet, sheets.none.across * 2); assert.ok(data.length === frames * N * 3 && data.every(Number.isFinite));
});
