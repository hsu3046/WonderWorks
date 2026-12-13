// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cupParts, jellyCentre, jellyShape, knotPick } from '../src/cup.ts';

const { cup, drink, sleeve, liner } = cupParts();
const epsilon = 1e-7;
function bounds(g) {
  g.computeBoundingBox();
  return g.boundingBox;
}

test('the two-step foot sits flat, with the drink inside and the sleeve outside the cup', () => {
  const wall = cup.parameters.points;
  function radius(y) {
    const i = wall.findIndex((p) => p.y >= y);
    const a = wall[i - 1],
      b = wall[i];
    return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
  }
  assert.equal(bounds(cup).min.y, 0);
  assert.ok(radius(0.01) - radius(0.006) > 0.002);
  for (const { x, y } of drink.parameters.points) assert.ok(x < radius(y));
  for (const { x, y } of sleeve.parameters.points) assert.ok(x > radius(y));
  assert.ok(bounds(drink).max.y < bounds(sleeve).max.y);
  const { position, uv } = sleeve.attributes;
  const front = Array.from({ length: position.count }, (_, i) => i).filter((i) => uv.getX(i) === 0.5);
  assert.ok(front.length);
  for (const i of front) assert.ok(Math.abs(position.getX(i)) < epsilon && position.getZ(i) > 0);
});

test('the crimped liner and jelly rest on the same lid insert and the pick pierces the jelly', () => {
  const seat = cup.parameters.points.at(-1).y;
  let state = 927;
  const jelly = jellyShape(() => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  assert.ok(Math.abs(bounds(liner).min.y - seat) < epsilon);
  assert.ok(Math.abs(bounds(jelly).min.y + jellyCentre.y - seat) < epsilon);
  assert.ok(bounds(jelly).max.y + jellyCentre.y > bounds(cup).max.y);
  const pick = knotPick();
  const { position } = pick.attributes;
  for (let i = 0; i <= pick.parameters.radialSegments; i++) {
    assert.ok(Math.hypot(position.getX(i), position.getY(i), position.getZ(i)) < 0.01);
  }
  assert.ok(bounds(pick).max.y - bounds(jelly).max.y > 0.035);
  assert.ok(bounds(pick).min.y > bounds(jelly).min.y);
});
