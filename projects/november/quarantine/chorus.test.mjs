// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chorus } from './chorus.ts';

/** The same dice every time. */
const dice = (seed) => () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
/** Let a crowd stand still for a while and note every groan. */
function listen(crowd, seconds, seed = 5) {
  const ask = chorus(dice(seed)), heard = [];
  for (let i = 0; i < seconds * 60; i++) {
    const id = ask(1 / 60, crowd);
    if (id !== undefined) heard.push({ id, at: i / 60 });
  }
  return heard;
}

test('a crowd takes turns: no more than two voices at once, and nobody twice in a row', () => {
  const heard = listen(Array.from({ length: 18 }, (_, id) => ({ id, away: 2 + id })), 240);
  assert.ok(heard.length > 40, `${heard.length} groans in four minutes`);
  for (let i = 1; i < heard.length; i++) assert.notEqual(heard[i].id, heard[i - 1].id);
  for (let i = 2; i < heard.length; i++) assert.ok(heard[i].at - heard[i - 2].at > 3.5, 'Three voices at once');
});
test('one person alone rests between groans', () => {
  const heard = listen([{ id: 4, away: 3 }], 60);
  assert.ok(heard.length >= 6 && heard.length <= 9);
  for (let i = 1; i < heard.length; i++) assert.ok(heard[i].at - heard[i - 1].at >= 7);
});
test('the near are heard more often than the far', () => {
  const heard = listen([...Array.from({ length: 4 }, (_, id) => ({ id, away: 3 })), ...Array.from({ length: 4 }, (_, id) => ({ id: id + 10, away: 18 }))], 300);
  const near = heard.filter(({ id }) => id < 10).length;
  assert.ok(near > heard.length * 0.6, `${near} of ${heard.length}`);
});
test('an empty corridor and one beyond earshot stay silent', () => {
  assert.equal(listen([], 30).length, 0);
  assert.equal(listen([{ id: 1, away: 40 }], 30).length, 0);
});
