// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listen} from '../../shared/tests/mixer.mjs';
import * as skate from '../commerce-globe/sound.ts';
import {advance, spawn} from '../commerce-globe/physics.ts';
import * as silk from '../cocoon/sound.ts';
import {stressAt, suspend} from '../cocoon/suspension.ts';
import * as shelf from '../cd-collection/sound.ts';
import * as cell from '../membrane/sound.ts';
import * as web from '../tension/sound.ts';

// Random birds, bubbles and drops would hide the hits under test.
const steady = t => t.mock.method(Math, 'random', () => .999999);

test('a skater is heard to jump, land and swim, but not to land when the run restarts', t => {
  steady(t);
  const rider = spawn(), input = {steer: 0, push: false, brake: false}, ear = listen(skate.compose);
  let time = 0;
  const step = () => { const reset = advance(rider, input, 1 / 60); time += 1 / 60; return [ear.play(skate.hear(rider, input, time)), reset]; };
  step();
  rider.buffer = .14;
  assert.ok(step()[0].some(hit => hit.kind === 'strike' && hit.hz === 430), 'The tail pops');
  const wasAir = () => !rider.grounded;
  while (wasAir()) step();
  assert.ok(ear.layers.length > 0);
  // Skate off the edge.
  Object.assign(rider, {x: 24, z: 0, heading: Math.PI / 2, facing: Math.PI / 2, y: 0, speed: 9, grounded: true, splash: 0});
  let splashes = 0, reset = false, hits = [];
  for (let i = 0; i < 400 && !reset; i++) { [hits, reset] = step(); splashes += hits.filter(hit => hit.hz === 2800).length; }
  assert.equal(splashes, 1); assert.ok(reset); assert.deepEqual(hits, [], 'The restart is silent');
});
test('each bundle of silk is heard to part once, and scrubbing past them is silent', t => {
  steady(t);
  const {tears} = suspend(0), husk = {heat: .5, started: -Infinity, visible: true, pan: 0, near: 1, tears};
  const parts = hits => hits.filter(hit => hit.hz === 3400).length;
  let ear = listen(silk.compose), heard = 0;
  for (let age = stressAt - 1; age < stressAt + 4; age += 1 / 60) heard += parts(ear.play({time: age, husks: [{...husk, age}]}));
  assert.equal(heard, tears.length);
  ear = listen(silk.compose);
  for (const age of [2, stressAt + 4, 2]) assert.equal(parts(ear.play({time: age, husks: [{...husk, age}]})), 0);
});
test('lighting a cocoon chimes once', t => {
  steady(t);
  const ear = listen(silk.compose), husk = {age: 5, heat: 0, started: -Infinity, visible: true, pan: 0, near: 1, tears: [1, 2]};
  ear.play({time: 1, husks: [husk]});
  assert.equal(ear.play({time: 1.1, husks: [{...husk, started: 1.1}]}).length, 3);
  assert.equal(ear.play({time: 1.2, husks: [{...husk, started: 1.1}]}).length, 0);
});
test('a shelf taps for the cases that pass, up to five, and answers its lid', () => {
  const ear = listen(shelf.compose), still = {place: 0, selected: null, open: false, layout: 0};
  assert.equal(ear.play(still).length, 0); assert.equal(ear.play(still).length, 0);
  assert.equal(ear.play({...still, place: 1}).length, 2);
  assert.equal(ear.play({...still, place: 40}).length, 10);
  const picked = {...still, place: 12, selected: 12};
  assert.ok(ear.play(picked).length > 0);
  assert.ok(ear.play({...picked, open: true}).length > 0);
  assert.equal(ear.play({...picked, open: true}).length, 0);
});
test('a membrane rings when it is let go and bursts when it splits, not both', t => {
  steady(t);
  const now = {time: 0, pull: 0, torn: false, spilled: 0, pan: 0, cell: 1}, ear = listen(cell.compose);
  ear.play(now); ear.play({...now, pull: .6});
  assert.equal(ear.play(now).length, 4);
  ear.play({...now, pull: .98});
  const hits = ear.play({...now, torn: true});
  assert.equal(hits.length, 2); assert.equal(hits[0].hz, 3200);
  assert.equal(ear.play({...now, torn: true, spilled: .1}).length, 0);
  assert.equal(ear.play({...now, cell: 2}).length, 6);
});
test('breaking many threads at once stays within five, and a new web is not a break', t => {
  steady(t);
  const now = {time: 0, air: 'motes', wind: .2, held: false, pull: 0, pan: 0, broken: 0, steps: [{speed: 0, pan: 0}, {speed: 0, pan: 0}]};
  const ear = listen(web.compose);
  ear.play(now);
  assert.equal(ear.play({...now, broken: 60}).length, 10);
  assert.equal(ear.play(now).length, 0);
  assert.equal(ear.play({...now, held: true}).length, 2);
  assert.ok(ear.play({...now, held: true, pull: .3}).length === 0 && ear.play(now).length > 2);
});
