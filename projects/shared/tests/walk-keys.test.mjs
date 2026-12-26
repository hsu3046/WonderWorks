// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {beforeEach, test} from 'node:test';
import {stretch, walkKeys} from '../runtime/walk-keys.ts';

/** Just enough of a page: the listeners, and whether a key's own action was held back. */
beforeEach(() => {
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget();
});
function key(type, code, more = {}) {
  const event = Object.assign(new Event(type, {cancelable: true}), {code, key: '', ...more});
  if (more.on) Object.defineProperty(event, 'target', {value: more.on});
  window.dispatchEvent(event);
  return event.defaultPrevented;
}
const press = (code, more) => key('keydown', code, more), lift = (code, more) => key('keyup', code, more);
/** A focused control, as far as the module asks about one. */
const control = (selector, type) => ({closest: () => ({type, matches: list => list.split(',').includes(selector)})});
function setup(options = {}) {
  const seen = {plays: 0, begins: 0, said: []};
  const keys = walkKeys({play: () => seen.plays++, begin: () => seen.begins++, say: text => seen.said.push(text), ...options});
  return {keys, seen};
}

test('WASD moves and leaves the view alone', () => {
  const {keys} = setup();
  press('KeyW'); press('KeyD');
  assert.deepEqual([keys.side, keys.ahead, ...keys.look(1)], [1, 1, 0, 0]);
  press('KeyA');
  assert.equal(keys.side, 0, 'opposite keys cancel out');
  lift('KeyD'); lift('KeyW');
  assert.deepEqual([keys.side, keys.ahead], [-1, 0]);
});
test('the arrows turn the view and never walk', () => {
  const {keys} = setup();
  assert.ok(press('ArrowLeft'), 'the page would scroll');
  press('ArrowUp');
  const [left, up] = keys.look(.5);
  assert.ok(left > 0 && up > 0);
  assert.deepEqual([keys.side, keys.ahead], [0, 0]);
  assert.equal(keys.look(.5, 2)[0], left / 2, 'a closer view turns slower');
});
const aim = {tap: .004, slow: .1, fast: 2.4, wait: .05, rise: .35, nod: .5}, frame = 1 / 60;
const turned = (keys, seconds) => { let sum = 0; for (let t = 0; t < seconds - 1e-9; t += frame) sum += keys.look(frame)[0]; return sum; };
test('a work that aims turns a little for a tap and quickly for a held key', () => {
  const {keys} = setup({aim});
  press('ArrowLeft');
  const tap = turned(keys, .08);
  lift('ArrowLeft');
  assert.ok(tap > aim.tap && tap < Math.PI / 180, `${tap} rad`);
  assert.equal(turned(keys, .2), 0, 'the view stops with the key');
  press('ArrowLeft');
  assert.ok(turned(keys, 1.6) > Math.PI, 'a held key still turns right round');
  press('ArrowRight'); keys.look(frame); lift('ArrowLeft');
  const back = keys.look(frame)[0];
  assert.ok(back < 0 && back > -.004, 'the other way starts slowly again');
});
test('a tap between two frames still turns an aiming view, and once only', () => {
  const {keys} = setup({aim});
  press('ArrowRight'); press('ArrowRight', {repeat: true}); lift('ArrowRight');
  press('ArrowUp'); lift('ArrowUp');
  assert.deepEqual(keys.look(frame), [-aim.tap, aim.tap * aim.nod]);
  assert.deepEqual(keys.look(frame).map(Math.abs), [0, 0]);
  press('ArrowRight'); lift('ArrowRight');
  keys.look(0);
  assert.equal(Math.abs(keys.look(frame)[0]), 0, 'a paused game forgets it');
});
test('the trigger stays down while another key is used', () => {
  const {keys} = setup();
  press('Space'); press('ArrowLeft');
  assert.equal(keys.trigger, true);
  assert.deepEqual([keys.side, keys.ahead], [0, 0]);
  lift('Space');
  assert.equal(keys.trigger, false);
  press('Space'); keys.release();
  assert.equal(keys.trigger, false);
});
test('each press of Shift switches the pace, and holding it does not', () => {
  const {keys, seen} = setup();
  press('ShiftLeft');
  for (let i = 0; i < 5; i++) press('ShiftLeft', {repeat: true});
  assert.equal(keys.fast, true);
  lift('ShiftLeft');
  assert.equal(keys.fast, true, 'stays on after the key is let go');
  press('ShiftRight'); lift('ShiftRight');
  assert.equal(keys.fast, false);
  assert.equal(seen.said.length, 2);
});
test('a shortcut with Shift leaves the pace and drops held keys', () => {
  const {keys} = setup();
  press('KeyW'); press('ShiftLeft', {shiftKey: true});
  press('MetaLeft', {metaKey: true, shiftKey: true});
  assert.equal(keys.fast, false);
  assert.equal(keys.ahead, 0);
  lift('ShiftLeft');
  press('KeyW', {ctrlKey: true});
  assert.equal(keys.ahead, 0);
});
test('Space plays once per press and leaves a focused button alone', () => {
  const {seen} = setup();
  assert.ok(press('Space')); press('Space', {repeat: true});
  assert.equal(seen.plays, 1);
  assert.equal(press('Space', {on: control('button')}), false);
  assert.equal(seen.plays, 1);
});
test('Space can act as a trigger that repeats while it is held', () => {
  const {seen} = setup({repeat: true});
  press('Space'); press('Space', {repeat: true}); press('Space', {repeat: true});
  assert.equal(seen.plays, 3);
});
test('a slider keeps its arrows but not WASD, and a text field keeps everything', () => {
  const {keys} = setup();
  const slider = control('input', 'range'), field = control('input', 'text');
  press('ArrowLeft', {on: slider}); press('KeyW', {on: slider});
  assert.deepEqual([keys.look(1)[0], keys.ahead], [0, 1]);
  lift('KeyW');
  press('KeyW', {on: field}); press('ShiftLeft', {on: field});
  assert.deepEqual([keys.ahead, keys.fast], [0, false]);
});
test('nothing happens while another view has the keyboard, but keys are still let go', () => {
  let open = false;
  const {keys, seen} = setup({ready: () => !open});
  press('KeyW');
  open = true;
  press('KeyD'); press('ShiftLeft'); press('Space');
  assert.deepEqual([keys.side, keys.fast, seen.plays], [0, false, 0]);
  lift('KeyW');
  assert.equal(keys.ahead, 0);
});
test('leaving the page lets go of every key but keeps the pace', () => {
  const {keys} = setup();
  press('ShiftLeft'); lift('ShiftLeft'); press('KeyS');
  window.dispatchEvent(new Event('blur'));
  assert.deepEqual([keys.ahead, keys.fast], [0, true]);
});
test('Shift let go in another window does not count as part of a later shortcut', () => {
  const {keys} = setup();
  press('ShiftLeft');
  window.dispatchEvent(new Event('blur'));
  press('MetaLeft', {metaKey: true});
  assert.equal(keys.fast, true);
});
test('a Korean input method does not get in the way', () => {
  const {keys} = setup();
  press('KeyW', {key: 'ㅈ'});
  assert.equal(keys.ahead, 1);
});
test('faster steps are longer, so the footfalls stay human', () => {
  assert.equal(stretch(1), 1);
  const cadence = speed => speed / (.68 * stretch(speed));
  assert.ok(cadence(3.1) < 3 && cadence(6.4) < 3.6);
});
