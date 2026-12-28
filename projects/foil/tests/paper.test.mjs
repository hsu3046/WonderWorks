// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { backMark, ontoPaper, sheetColour } from '../src/artwork.ts';
import { papers } from '../src/state.ts';
import { flowersOf, weddingTemplates } from '../src/templates.ts';

const cream = [244, 238, 227], ink = [60, 52, 40], midnight = papers[5].colour.match(/\w\w/g).map(value => parseInt(value, 16));
/** A square picture filled by a function of the position. */
const picture = (size, colour) => {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) data.set([...colour(i % size, Math.floor(i / size)), 255], i * 4);
  return data;
};
const at = (data, size, x, y) => [...data.slice((y * size + x) * 4, (y * size + x) * 4 + 3)];
const near = (actual, wanted, slack = 2) => actual.every((value, channel) => Math.abs(value - wanted[channel]) <= slack);

test('a drawing on a cream sheet takes the exact colour of every paper', () => {
  for (const { name, colour } of papers) {
    const paper = colour.match(/\w\w/g).map(value => parseInt(value, 16));
    // The sheet has a little grain, as painted paper does.
    const data = picture(40, (x, y) => x > 15 && x < 20 ? ink : cream.map(value => value - (x * 7 + y * 3) % 6));
    ontoPaper(data, 40, paper);
    assert.ok(near(at(data, 40, 5, 5), paper) && near(at(data, 40, 30, 33), paper), `${name} must not be tinted by the sheet`);
    assert.deepEqual(at(data, 40, 17, 20), ink, 'the drawing itself stays');
  }
});

test('a photo is not mistaken for a drawing on a sheet', () => {
  const data = picture(40, (x, y) => [40 + x * 5, 30 + y * 5, 90 + x * 2]);
  assert.deepEqual(sheetColour(data), [255, 255, 255]);
  const dark = picture(8, () => [30, 40, 50]), before = [...dark];
  ontoPaper(dark, 8, midnight); assert.deepEqual([...dark], before);
  // Black fills most of a night photo, but nobody draws on a black sheet. What is lit must stay.
  const night = picture(8, x => x < 6 ? [8, 8, 8] : [150, 120, 90]), lit = [...night];
  assert.deepEqual(sheetColour(night), [255, 255, 255]);
  ontoPaper(night, 8, midnight); assert.deepEqual([...night], lit);
  const white = picture(8, () => [255, 255, 255]);
  ontoPaper(white, 8, midnight); assert.deepEqual(at(white, 8, 3, 3), midnight);
});

test('marked flowers keep their cream petals while the sheet beside them turns into paper', () => {
  const petal = [240, 228, 210], flower = (x, y) => Math.hypot(x - 30, y - 30) < 15;
  const paint = () => picture(60, (x, y) => flower(x, y) ? petal : cream), plain = paint(), marked = paint();
  ontoPaper(plain, 60, midnight); assert.ok(!near(at(plain, 60, 30, 30), petal, 20), 'unmarked petals would vanish');
  ontoPaper(marked, 60, midnight, [[30, 30, 18]]);
  for (const [x, y] of [[30, 30], [30, 18], [41, 32]]) assert.ok(near(at(marked, 60, x, y), petal), `petal at ${x}, ${y}`);
  for (const [x, y] of [[30, 13], [47, 30], [5, 5]]) assert.ok(near(at(marked, 60, x, y), midnight), `sheet at ${x}, ${y}`);
});

test('marked flowers lie on their own picture and belong to a template that exists', () => {
  assert.ok(flowersOf('wedding-garden').length);
  for (const { id } of weddingTemplates) for (const [x, y, radius] of flowersOf(id)) assert.ok(x > 0 && x < 1 && y > 0 && y < 4 / 3 && radius > 0 && radius < .15);
  assert.deepEqual(flowersOf(undefined), []);
});

test('the mark on the back is centred and its two rings are linked', () => {
  const arcs = [], words = [], letters = [];
  const c = new Proxy({ measureText: text => ({ width: text.length * 8 }), arc: (...values) => arcs.push(values),
    fillText: (text, x) => (text.length > 1 ? words : letters).push([text, x]) }, { get: (target, key) => target[key] ?? (() => {}), set: () => true });
  backMark(c, 300, 400);
  const [left, right] = arcs;
  assert.equal(left[0], -right[0]); assert.equal(left[2], right[2]);
  assert.ok(right[0] - left[0] < 2 * left[2] && right[0] > 0, 'the rings overlap');
  // Each ring is open in one place, at a crossing, and the other ring runs through it there.
  const gaps = arcs.map(([x, y, radius, start]) => [x + Math.cos(start - .13) * radius, y + Math.sin(start - .13) * radius]);
  assert.ok(gaps.every(([x]) => Math.abs(x) < 1e-9)); assert.ok(gaps[0][1] < 0 && gaps[1][1] > 0);
  assert.deepEqual(words, [['With love, always.', 300]]);
  assert.equal(letters.map(([letter]) => letter).join(''), 'A LITTLE WONDER');
  assert.ok(Math.abs((letters[0][1] + letters.at(-1)[1] + 8) / 2 - 300) < 1e-9);
});
