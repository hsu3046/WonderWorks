// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';

// The real shop, with a renderer and a canvas that draw nothing.
const pen = new Proxy({}, {get: () => () => pen, set: () => true});
globalThis.document = {createElement: () => ({width: 0, height: 0, getContext: () => pen})};
const renderer = new Proxy({}, {get: (_, k) => k === 'coordinateSystem' ? 2000 : k === 'shadowMap' || k === 'xr' ? {} : () => 0, set: () => true});
const {Texture} = await import('three');
const {Shop} = await import('../src/shop.ts');
const {Treat} = await import('../src/treat.ts');

function open() {
  const treat = new Treat(), shop = new Shop(renderer, treat, new Texture());
  let clock = 0;
  const run = seconds => { for (let i = 0; i < seconds * 60; i++) shop.update(1 / 60, clock += 1 / 60); };
  const item = (kind, index) => shop.shelves.items.find(i => i.kind === kind && i.index === index);
  run(1);
  return {treat, shop, run, item, pile: treat.pile, things: () => shop.scene.children.length};
}

test('a short tap leaves nothing behind, and the next hold pours', () => {
  const {shop, run, pile} = open();
  shop.pull(true); run(.1);
  assert.equal(pile.phase, 'drop');
  assert.ok(!pile.full, 'a falling strand is not a full cone');
  shop.pull(false); run(.5);
  assert.deepEqual([pile.count, pile.landing.y, shop.used.flavors.size], [0, 0, 0]);
  shop.pull(true); run(2);
  assert.ok(pile.count > 60, `${pile.count} rings`);
  assert.equal(shop.used.flavors.size, 2);
});

test('a short tap on a half-filled cone can be followed by more', () => {
  const {shop, run, pile} = open();
  shop.pull(true); run(1.5); shop.pull(false); run(2);
  const {count} = pile, {y} = pile.landing;
  shop.pull(true); run(.1); shop.pull(false); run(.5);
  assert.deepEqual([pile.count, pile.landing.y], [count, y]);
  shop.pull(true); run(2);
  assert.ok(pile.count > count + 60, `${count} then ${pile.count} rings`);
});

test('pressing again while the peak is closing pours as soon as it can', () => {
  const {shop, run, pile} = open();
  shop.pull(true); run(1.5); shop.pull(false); run(.2);
  assert.ok(pile.busy);
  const {count} = pile;
  shop.pull(true); run(4);
  assert.ok(pile.count > count + 120, `${count} then ${pile.count} rings`);
});

test('a flavor picked while pouring is remembered', () => {
  const {shop, run} = open();
  shop.pull(true); run(1);
  shop.toggleFlavor(3); run(.5);
  assert.ok(shop.used.flavors.has(3));
});

test('a carried cone never stays behind on the shelf', () => {
  const {shop, run, item, things} = open(), before = things();
  // Pouring sends it back.
  shop.grab(item('container', 1)); run(.2);
  assert.equal(things(), before + 1);
  shop.pull(true); run(1); shop.release(); shop.pull(false); run(2);
  assert.equal(things(), before);
  // The same one can be picked up again on its way back.
  shop.grab(item('container', 1)); run(.2); shop.pull(true); run(.1); shop.pull(false);
  shop.grab(item('container', 1)); run(.2);
  assert.equal(things(), before + 1);
  shop.release(); run(2);
  assert.equal(things(), before);
});

test('a new cone starts without the last one’s topping', () => {
  const {shop, run, item, treat} = open();
  shop.pull(true); run(2); shop.pull(false); run(3);
  shop.choose(item('topping', 0)); run(1.2);
  assert.ok(shop.used.toppings.has(0));
  shop.renew(); run(3);
  assert.deepEqual([treat.pile.count, shop.used.toppings.size, shop.tool], [0, 0, undefined]);
});
