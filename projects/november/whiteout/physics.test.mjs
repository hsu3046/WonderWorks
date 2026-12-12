// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chase, collide, curb, drive, edge, spacing, step, tick, vehicle, walls } from './physics.ts';

const coast = { turn: 0, brake: false, drift: false };

test('slip charges a drift, steering straight or idling cannot farm a boost', () => {
  const car = vehicle(0, 0, 0, 8);
  for (let i = 0; i < 120; i++) drive(car, 0, 9, true);
  drive(car, 0, 9, false);
  assert.equal(car.boost, 0);
  for (let i = 0; i < 48; i++) drive(car, 1, 9, true);
  assert.ok(car.slip > 3 && car.charge > 0.12);
  drive(car, 0, 9, false);
  assert.ok(car.boost > 0);
  assert.equal(car.charge, 0);
  for (let i = 0; i < 120; i++) drive(car, 0, 9, false);
  assert.equal(car.boost, 0);
  assert.ok(car.slip < 0.1);
});

test('hitting a curb reflects the normal velocity and preserves travel along it', () => {
  const car = vehicle(curb - 0.46, 8, 0, 5);
  car.vx = 8;
  walls(car);
  assert.ok(car.x <= curb - 0.52 && car.vx < 0);
  assert.equal(car.vz, 5);
  assert.ok(car.yaw !== 0);
  const boundary = vehicle(edge - 0.85, 0, Math.PI / 2, 8);
  walls(boundary);
  assert.ok(boundary.vx < 0 && boundary.x <= edge - 0.94);
});

test('cars separate, exchange momentum and recover from coincident spawns', () => {
  const a = vehicle(0, 0, 0, 9),
    b = vehicle(0, 1.83, 0, 3);
  assert.ok(collide(a, b));
  assert.ok(a.vz < b.vz && Math.abs(a.vz + b.vz - 12) < 1e-8);
  assert.ok(b.z - a.z >= 1.89);
  const copy = { ...a };
  assert.ok(collide(a, copy));
  assert.ok(Math.hypot(a.x - copy.x, a.z - copy.z) > 1);
});

test('a hydrant triggers one expanding trap and patrol slides through without losing all momentum', () => {
  const g = chase();
  const h = g.hydrants[14];
  g.cars = [vehicle(h.x + 0.82, h.z, 0, 8), vehicle(h.x + 1.38, h.z - 2.7, 0, 7)];
  tick(g, coast);
  assert.equal(g.traps, 1);
  assert.equal(h.timer, 7);
  for (let i = 0; i < 37; i++) tick(g, coast);
  const cop = g.cars[1];
  assert.ok(cop.spin > 0 && Math.hypot(cop.vx, cop.vz) > 2);
  assert.equal(g.traps, 1);
  for (let i = 0; i < 850; i++) tick(g, coast);
  assert.equal(h.timer, 0);
});

test('a cone is displaced once, tumbles and settles, reset clears all transient states', () => {
  const g = chase(),
    cone = g.cones[0],
    x = cone.x,
    z = cone.z;
  g.cars = [vehicle(x, z - 0.7, 0, 8)];
  tick(g, coast);
  assert.ok(cone.hit && cone.y > 0);
  for (let i = 0; i < 240; i++) tick(g, coast);
  assert.ok(Math.hypot(x - cone.x, z - cone.z) > 0.5 && cone.tilt > 1);
  assert.equal(cone.y, 0);
  assert.equal(cone.vz, 0);
  assert.equal(g.hits, g.cones.filter((c) => c.hit).length);
  const reset = chase();
  assert.equal(reset.hits + reset.traps + reset.ticks + reset.pressure + reset.distance, 0);
  assert.equal(reset.cars.length, 3);
});

test('normal driving, pursuit, reinforcement and corners remain bounded for a minute', () => {
  const g = chase();
  let peak = 0;
  for (let i = 0; i < 60 / step; i++) {
    tick(g, i < 1500 ? coast : { turn: Math.sin(i / 70), brake: i % 180 < 10, drift: i % 240 < 80 });
    if (i === 1198) assert.equal(g.cars.length, 3);
    if (i === 1199) assert.equal(g.cars.length, 4);
    peak = Math.max(peak, g.pressure);
    for (const c of g.cars) {
      const road = (v) => Math.abs(v - Math.round(v / spacing) * spacing);
      assert.ok(Math.max(Math.abs(c.x), Math.abs(c.z)) < edge);
      assert.ok(Math.min(road(c.x), road(c.z)) < curb);
      assert.ok(Number.isFinite(c.angle) && Math.hypot(c.vx, c.vz) < 24);
    }
  }
  assert.ok(peak >= 1);
});
