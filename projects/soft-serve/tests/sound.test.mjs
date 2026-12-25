// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listen} from '../../shared/tests/mixer.mjs';
import {compose} from '../src/audio.ts';

const quiet = {flow: 0, pulled: false, soft: 0, hard: 0, sauce: false, shaking: 0, picks: 0, places: 0, chooses: 0, bites: 0, serves: 0, poster: false, melt: 0};
const loud = ear => ear.layers.reduce((sum, l) => sum + l.loudness, 0);

test('the motor and the ice cream get louder with the flow, and nothing leaves its range', () => {
  const ear = listen(compose);
  ear.play(quiet);
  const idle = loud(ear);
  for (let flow = 0; flow <= 1; flow += .02) ear.play({...quiet, flow, pulled: true});
  assert.ok(loud(ear) > idle + .15);
  for (let i = 0; i < 200; i++) ear.play({...quiet, soft: i % 9, hard: i % 5, shaking: i / 200, sauce: i % 2 === 0, melt: i / 200, poster: i > 100});
});
test('each action is heard once', () => {
  const ear = listen(compose);
  assert.equal(ear.play(quiet).length, 0);
  let now = quiet;
  for (const change of [{pulled: true}, {picks: 1}, {places: 1}, {chooses: 1}, {bites: 1}, {serves: 1}, {pulled: false}]) {
    now = {...now, ...change};
    assert.ok(ear.play(now).length > 0, JSON.stringify(change));
    assert.equal(ear.play(now).length, 0, `${JSON.stringify(change)} rang twice`);
  }
});
