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

test('the cone stays near the middle, however far a hand goes, and returns after the peak', () => {
  const {shop, run, treat} = open();
  shop.pull(true); run(1); shop.guide(30); run(1);
  assert.ok(treat.group.position.x > 1 && treat.group.position.x < 1.7, `${treat.group.position.x} cm`);
  shop.pull(false); run(.3);
  assert.ok(treat.group.position.x > 1, 'waits for the peak');
  run(3);
  assert.ok(Math.abs(treat.group.position.x) < .01);
});

test('the flow, the cone and the lever work at the same time', () => {
  const {shop, run, treat, pile} = open();
  shop.pull(true); run(.5);
  const {flow} = pile;
  shop.push = 1; for (let i = 0; i < 20; i++) { shop.press(.02); run(.05); }
  assert.ok(pile.flow > flow + .2, `${flow} then ${pile.flow}`);
  assert.ok(treat.group.position.x > 1);
  shop.push = 0; run(1);
  assert.ok(pile.busy && Math.abs(treat.group.position.x) < .1, 'letting go of the key brings the cone back');
});

test('toppings and sauce land on the ice cream, even when it leans', () => {
  for (const side of [0, 1.6]) for (const from of [0, 5]) {
    const {shop, run, item, treat} = open(), {crumbs, sauce} = treat;
    shop.pull(true); run(.3); shop.guide(side); run(3); shop.pull(false); run(3);
    const hand = () => { shop.tool.want.copy(treat.group.position); shop.tool.want.x += from; shop.tool.want.y += 13; };
    let dropped = 0;
    const drop = crumbs.drop.bind(crumbs);
    crumbs.drop = (...a) => { dropped++; drop(...a); };
    shop.grab(item('topping', 0)); hand(); run(3); shop.release(); run(2);
    assert.ok(dropped > 60 && crumbs.stuck > dropped * .85, `side ${side}, hand ${from}: ${crumbs.stuck} of ${dropped} stayed on`);
    shop.grab(item('sauce', 0)); hand(); run(3); shop.release(); run(1);
    assert.ok(sauce.poured > 1, `side ${side}, hand ${from}: poured for ${sauce.poured} s`);
    assert.equal(sauce.puddles.count, 0, 'nothing on the counter');
  }
});

test('a jar held away from the cone does not pour', () => {
  const {shop, run, item, treat} = open();
  shop.pull(true); run(2); shop.pull(false); run(3);
  shop.grab(item('sauce', 0)); shop.tool.want.copy(treat.group.position); shop.tool.want.x += 9; shop.tool.want.y += 13; run(2);
  assert.ok(!shop.tool.pouring);
});
