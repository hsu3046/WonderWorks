// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Color, Vector3} from 'three';
import {deform, upright} from '../src/deform.ts';
import {CONTAINER_ORDER, FLAVORS, SAUCES, TOPPINGS} from '../src/menu.ts';
import {fill, FILL, GUSH, MAX, STRIDE, THICK, TRICKLE} from '../src/pile.ts';
import {Treat} from '../src/treat.ts';

// The paper cup prints its pattern on a canvas. This one draws nothing.
const pen = new Proxy({}, {get: () => () => pen, set: () => true});
globalThis.document = {createElement: () => ({width: 0, height: 0, getContext: () => pen})};

const DT = 1 / 60;
/** Pour for a while with the nozzle at a fixed distance above the ice cream. */
function pour(treat, seconds, x = 0, power = 1) {
  const {pile} = treat;
  pile.power = power;
  pile.nozzle.x = x; pile.nozzle.y = 4.6;
  pile.start();
  for (let t = 0; t < seconds + 3; t += DT) {
    if (t >= seconds && t < seconds + DT) pile.stop();
    pile.nozzle.y += (Math.max(4.6, pile.landing.y + 4.2) - pile.nozzle.y) * .08;
    treat.update(DT, t, () => -20);
  }
  return pile;
}
const finite = (list, end) => { for (let i = 0; i < end; i++) assert.ok(Number.isFinite(list[i]), `value ${i} is ${list[i]}`); };

test('a centered pour stands up, comes to a point and stays balanced', () => {
  const treat = new Treat(), pile = pour(treat, 4);
  assert.equal(pile.phase, 'idle');
  assert.ok(pile.count > 200 && pile.count < MAX, `rings ${pile.count}`);
  assert.ok(pile.top > 4.5 && pile.top < 15, `top ${pile.top}`);
  assert.ok(Math.hypot(pile.balance.x, pile.balance.z) < .25, `balance ${pile.balance.x} ${pile.balance.z}`);
  finite(pile.rings, pile.count * STRIDE);
  // Higher rings may not be wider than the ones that carry them by much.
  let widest = 0;
  for (let i = 0; i < pile.count; i++) widest = Math.max(widest, Math.hypot(pile.rings[i * STRIDE], pile.rings[i * STRIDE + 2]));
  assert.ok(widest > 1.4 && widest < 4.2, `widest ${widest}`);
});

/** Points every 2 mm along the strand above the rim, up to where it thins into the tip. */
function above(pile) {
  const points = [];
  let last;
  for (let i = 0; i < pile.count; i++) {
    const r = pile.rings.subarray(i * STRIDE, i * STRIDE + 8);
    if (last && Math.hypot(r[0] - last[0], r[1] - last[1], r[2] - last[2]) < .2) continue;
    points.push(last = [...r]);
  }
  const rim = points.findIndex(p => p[1] > 1.2);
  return points.slice(rim);
}

test('the strand narrows once, into the peak, and never bends more sharply than it is thick', () => {
  for (const [power, seconds] of [[.7, 4], [1, 2.5], [1, 4.5], [GUSH, 3]]) {
    const points = above(pour(new Treat(), seconds, 0, power)), label = `flow ${power} for ${seconds} s`;
    for (let i = 1; i < points.length - 1; i++) {
      const [a, b, c] = [points[i - 1], points[i], points[i + 1]], u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - b[k]);
      const lu = Math.hypot(...u), lv = Math.hypot(...v), turn = Math.acos(Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / lu / lv));
      assert.ok(turn / ((lu + lv) / 2) * b[3] < 1.7, `${label}: folds at height ${b[1].toFixed(1)}`);
      // A dent would grow back. Only the last lap thins, and it stays thin.
      if (b[3] < THICK * .5) assert.ok(c[3] <= b[3] + 1e-3, `${label}: pinched at height ${b[1].toFixed(1)}`);
    }
  }
});

/** Distance between the ice cream and the inner wall just above the rim, all the way around. */
function gaps(pile, radius) {
  return Array.from({length: 48}, (_, i) => {
    const x = Math.cos(i / 48 * Math.PI * 2), z = Math.sin(i / 48 * Math.PI * 2);
    let r = radius;
    while (r > 0 && Math.min(...[-.1, .1, .3].map(y => pile.field.at(x * r, y, z * r, pile.field.ice))) > 0) r -= .02;
    return radius - r;
  });
}

test('ice cream fills every container up to the wall, even held to one side', () => {
  for (const id of CONTAINER_ORDER) for (const side of [0, .8, 1.6]) {
    const treat = new Treat();
    treat.setContainer(id);
    const gap = gaps(pour(treat, 3, side), treat.container.wall.radius), mean = gap.reduce((a, b) => a + b) / gap.length;
    assert.ok(mean < .3, `${id} at ${side} cm: ${mean.toFixed(2)} cm of air on average`);
    assert.ok(Math.max(...gap) < .8, `${id} at ${side} cm: ${Math.max(...gap).toFixed(2)} cm of air at worst`);
  }
});

test('the picture and the simulation fill a container the same way', () => {
  const mix = (a, b, t) => a + (b - a) * t, clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const body = FILL.slice(FILL.indexOf('{') + 1, FILL.lastIndexOf('}')).replace('float grow', 'const grow');
  const shader = new Function('mix', 'clamp', 'smoothstep', 'min', 'max', 'wall', 'far', 'y', 'r', body);
  for (const [radius, narrow] of [[2.52, .213], [3.08, .173]]) for (let far = 0; far < 4; far += .7) for (let y = -1.5; y < 1.5; y += .4) for (const r of [.1, .6, 1.2]) {
    const seen = shader(mix, clamp, smoothstep, Math.min, Math.max, {x: radius, y: narrow}, far, y, r), felt = fill({radius, narrow}, far, y, r);
    assert.ok(Math.abs(seen - felt) < 1e-9, `${far} ${y} ${r}: ${seen} ${felt}`);
  }
});

test('the lever sets how fast and how thick it comes', () => {
  const weak = pour(new Treat(), 3, 0, TRICKLE), usual = pour(new Treat(), 3), strong = pour(new Treat(), 3, 0, GUSH);
  assert.ok(weak.count < usual.count * .7 && strong.count > usual.count * 1.2, `${weak.count} ${usual.count} ${strong.count} rings`);
  const middle = pile => pile.rings[Math.floor(pile.count * .4) * STRIDE + 3];
  assert.ok(middle(weak) < middle(usual) && middle(usual) < middle(strong), `${middle(weak)} ${middle(usual)} ${middle(strong)}`);
});

test('a pour to one side leans that way and a longer pour is taller', () => {
  const side = new Treat(), low = new Treat(), high = new Treat();
  pour(side, 3.4, 1.8); pour(low, 2); pour(high, 5);
  assert.ok(side.pile.balance.x > .3, `balance ${side.pile.balance.x}`);
  assert.ok(side.lean.x > .05, `lean ${side.lean.x}`);
  assert.ok(high.pile.top > low.pile.top + 1.5, `${low.pile.top} ${high.pile.top}`);
});

test('pouring stops by itself and clearing leaves nothing behind', () => {
  const treat = new Treat(), pile = pour(treat, 40);
  assert.equal(pile.phase, 'idle');
  assert.ok(pile.count <= MAX);
  treat.clear();
  assert.ok(treat.empty);
  assert.equal(treat.bites.count + treat.crumbs.stuck + treat.sauce.poured, 0);
  assert.ok(pour(treat, 2).count > 80, 'can pour again');
});

test('letting go before anything lands stops the flow', () => {
  const treat = new Treat(), {pile} = treat;
  pile.nozzle.y = 4.6;
  pile.start();
  treat.update(.1, 0, () => -20);
  assert.equal(pile.phase, 'drop');
  assert.ok(pile.flow > 0);
  pile.stop();
  assert.equal(pile.phase, 'idle');
  assert.equal(pile.flow, 0);
});

test('every topping lands, comes to rest and rides on the surface', () => {
  for (let kind = 0; kind < TOPPINGS.length; kind++) {
    const treat = new Treat();
    pour(treat, 3);
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 40) * 1.6;
      treat.crumbs.drop(kind, Math.cos(a) * r, 13, Math.sin(a) * r, 0, -30, 0);
      treat.update(DT, i * DT, () => -20);
    }
    for (let t = 0; t < 4; t += DT) treat.update(DT, t, () => -20);
    assert.ok(treat.crumbs.stuck >= 16, `${TOPPINGS[kind].name}: ${treat.crumbs.stuck} of 40 stayed on`);
    assert.ok(!treat.crumbs.busy, `${TOPPINGS[kind].name} never came to rest`);
  }
});

test('sauce coats the ice cream below the spout and then stops running', () => {
  const treat = new Treat(), at = new Vector3();
  pour(treat, 3);
  const {strand, sauce} = treat;
  const covered = () => { let n = 0; for (let i = 3; i < strand.coat.length; i += 4) if (strand.coat[i] > 60) n++; return n; };
  for (let t = 0; t < 2; t += DT) {
    sauce.pour(DT, {x: Math.cos(t * 5) * 1.4, y: 14, z: Math.sin(t * 3) * .7}, t * 1.5, at, -20, SAUCES[0].color, new Color('#462012'), t);
    treat.update(DT, t, () => -20);
  }
  const wet = covered();
  sauce.stop();
  for (let t = 0; t < 8; t += DT) treat.update(DT, t, () => -20);
  assert.ok(wet > 300, `covered ${wet}`);
  assert.ok(covered() > wet, 'keeps running for a moment');
  assert.ok(!sauce.busy, 'comes to rest');
});

test('a bite removes ice cream and what was on it, up to the limit', () => {
  const treat = new Treat(), {field} = treat.pile;
  pour(treat, 3);
  const point = {x: 0, y: 3, z: 2.2}, before = field.at(0, 3, 1.4, field.all), whole = field.at(0, 3, 1.4, field.ice);
  const ball = treat.bites.take(point, {x: 0, y: 0, z: 1});
  assert.ok(ball && ball.radius > 1);
  assert.ok(field.at(0, 3, 1.4, field.all) > before, 'carved');
  assert.equal(field.at(0, 3, 1.4, field.ice), whole, 'the shape before the bite is kept');
  for (let i = 0; i < 20; i++) treat.bites.take({x: Math.cos(i) * 2.2, y: 3, z: Math.sin(i) * 2.2}, {x: Math.cos(i), y: 0, z: Math.sin(i)});
  assert.ok(treat.bites.full);
});

test('a tap finds the upright point under any lean and melt', () => {
  const out = {x: 0, y: 0, z: 0}, back = {x: 0, y: 0, z: 0};
  for (const melt of [0, .4, .8]) for (const x of [-.3, 0, .3]) for (const y of [-.2, .25]) for (let h = 0; h < 10; h += .7) {
    const p = {x: Math.cos(h) * 2, y: h, z: Math.sin(h * 2) * 1.6}, lean = {x, y};
    upright(deform(p, lean, melt, out), lean, melt, back);
    assert.deepEqual(upright(out, lean, melt, out), back, 'one object can go in and come out');
    assert.ok(Math.hypot(back.x - p.x, back.y - p.y, back.z - p.z) < .01, `${JSON.stringify(p)} became ${JSON.stringify(back)}`);
  }
});

test('the menu has what the shelves promise', () => {
  assert.deepEqual([FLAVORS.length, CONTAINER_ORDER.length, TOPPINGS.length, SAUCES.length], [9, 4, 8, 4]);
  for (const list of [FLAVORS, TOPPINGS, SAUCES]) assert.equal(new Set(list.map(i => i.name)).size, list.length);
});
