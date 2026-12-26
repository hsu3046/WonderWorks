// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {dread, follow, siege} from './music.ts';

function listen() {
  const heard = {parts: [], level: 0, tone: 0};
  return {heard, track: {
    play(part, change) { if (heard.parts.at(-1)?.part !== part) heard.parts.push({part, change}); },
    level: value => { heard.level = value; }, tone: value => { heard.tone = value; },
  }};
}
const calm = {running: false, fighting: false, health: 100}, fight = {running: true, fighting: true, health: 100};

test('the fight keeps its music between two waves, only quieter, and loses it with the last health', () => {
  const {track, heard} = listen();
  follow(track, calm); follow(track, fight);
  const loud = heard.level;
  follow(track, {...fight, fighting: false});
  assert.ok(heard.level < loud);
  follow(track, fight);
  assert.deepEqual(heard.parts.map(({part}) => part), [dread, siege], 'A new wave never starts the music over');
  follow(track, {...calm, health: 0});
  assert.equal(heard.parts.at(-1).part, dread);
  assert.equal(heard.tone, 20000);
});
test('the music closes in when you are badly hurt', () => {
  const {track, heard} = listen();
  follow(track, fight); assert.equal(heard.tone, 20000);
  follow(track, {...fight, health: 25}); const hurt = heard.tone;
  follow(track, {...fight, health: 5});
  assert.ok(hurt < 20000 && heard.tone < hurt);
});
test('both parts are made of whole bars on one grid, so they change over in time', () => {
  const bar = 60 / 140 * 4;
  for (const {from, loop: [start, end]} of [dread, siege])
    for (const length of [start - from, end - start, from - dread.from])
      assert.ok(Math.abs(length / bar - Math.round(length / bar)) < .002, String(length));
});
