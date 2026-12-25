// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWipe} from '../src/wipe.ts';

/** A cover whose animations end only when the test says so. */
function stage() {
  const running = [], wipe = createWipe({
    style: {setProperty() {}},
    animate() {
      const a = {over: false};
      a.finished = new Promise((resolve, reject) => { a.end = () => { a.over = true; resolve(); }; a.cancel = () => { if (!a.over) reject(Error('cancelled')); a.cancelled = true; }; });
      running.push(a);
      return a;
    },
  }, () => false, () => Promise.resolve());
  return {running, wipe};
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('a second change waits until the cover has left', async () => {
  const {running, wipe} = stage(), seen = [];
  const first = wipe.cross('red', () => seen.push('poster'));
  assert.ok(wipe.covered && wipe.busy);
  running[0].end(); await settle();
  // The poster can be used, but going back has to wait.
  assert.deepEqual([seen, wipe.covered, wipe.busy, running.length], [['poster'], false, true, 2]);
  void wipe.cross('blue', () => seen.push('too early')); await settle();
  assert.deepEqual([seen, running.length], [['poster'], 2]);
  running[1].end(); await first;
  assert.ok(!wipe.busy && !wipe.covered && running.every(a => a.cancelled));
  const second = wipe.cross('blue', () => seen.push('shop'));
  running[2].end(); await settle(); running[3].end(); await second;
  assert.deepEqual([seen, wipe.busy], [['poster', 'shop'], false]);
});

test('an interrupted change never leaves the shop locked', async () => {
  const {running, wipe} = stage();
  const cut = wipe.cross('red', () => {});
  running[0].cancel();
  await assert.rejects(cut, /cancelled/);
  assert.ok(!wipe.busy && !wipe.covered);
});

test('every paper cup shares one shape and one printed texture', async () => {
  const c = new Proxy({}, {get: () => () => {}, set: () => true});
  globalThis.document = {createElement: () => ({width: 0, height: 0, getContext: () => c})};
  const {buildContainer} = await import('../src/container.ts');
  const parts = () => { const list = []; buildContainer('cup').traverse(o => { if (o.isMesh) list.push(o); }); return list; };
  const [a] = parts(), [b] = parts();
  assert.notEqual(a, b);
  assert.equal(a.geometry, b.geometry);
  assert.equal(a.material, b.material);
  assert.ok(a.castShadow && b.receiveShadow);
});
