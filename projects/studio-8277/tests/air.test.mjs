// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { airRun } from '../src/air-run.ts';
import { blocked, dust, paintCut, sample, shade, shadeTemperature } from '../src/air.ts';
import { heatColour } from '../src/heat-scale.ts';
import { createSim } from '../thermal/engine.mjs';
import { setup, trial } from '../thermal/studio.mjs';

const grid = { nx: 5, ny: 4, nz: 6, hx: 0.5, hy: 0.4, hz: 0.3 };
function fill(size, at) {
  const out = new Float32Array(grid.nx * grid.ny * grid.nz * size);
  for (let k = 0; k < grid.nz; k++)
    for (let j = 0; j < grid.ny; j++)
      for (let i = 0; i < grid.nx; i++)
        out.set(at((i + 0.5) * grid.hx, (j + 0.5) * grid.hy, (k + 0.5) * grid.hz), size * (i + grid.nx * (j + grid.ny * k)));
  return out;
}
const still = () => ({
  ...grid,
  temperature: fill(1, (x, y) => [12 + 10 * y]),
  velocity: fill(3, () => [0, 0, 0]),
  solid: new Uint8Array(grid.nx * grid.ny * grid.nz),
});
const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

test('sampling a linear field between cell centres is exact and stops at the walls', () => {
  const field = fill(3, (x, y, z) => [1 + 2 * x, 3 * y - z, 4 * z]),
    out = [];
  sample(grid, field, 3, 1.1, 0.7, 0.8, out);
  for (const [n, want] of [3.2, 1.3, 3.2].entries()) assert.ok(Math.abs(out[n] - want) < 1e-5);
  sample(grid, field, 3, -9, 99, 99, out);
  assert.ok(Math.abs(out[0] - 1.5) < 1e-5 && Math.abs(out[2] - 6.6) < 1e-5);
});
test('a section is painted from the floor up, with the colours of the plan map', () => {
  const palette = new Uint8Array(768);
  for (let i = 0; i < 256; i++) palette.set(heatColour(shadeTemperature(i)), i * 3);
  const width = 3,
    height = 8,
    pixels = new Uint8Array(width * height * 4);
  paintCut(still(), palette, [1, 0, 0], [0, 0, 1.8], [0, 1.6, 0], width, height, pixels);
  for (const [row, y] of [
    [2, 0.5],
    [5, 1.1],
  ]) {
    const o = 4 * width * row;
    const want = heatColour(12 + 10 * y);
    for (let j = 0; j < 3; j++) assert.ok(Math.abs(pixels[o + j] - want[j]) < 4, `row ${row}`);
    assert.equal(pixels[o + 3], 255);
  }
  assert.equal(shade(-40), 0);
  assert.equal(shade(90), 255);
});
test('dust rides the wind at its own speed and trails behind it', () => {
  const air = still();
  for (let i = 0; i < air.velocity.length; i += 3) air.velocity[i] = 0.4;
  const flow = dust(1, { min: [0.3, 0.8, 0.9], max: [0.3, 0.8, 0.9] }, seeded());
  flow.move(air, 0.5);
  assert.ok(Math.abs(flow.place[0] - 0.5) < 1e-6);
  assert.ok(flow.trail[0] > flow.trail[3] && flow.trail[1] === flow.trail[4]);
  assert.ok(Math.abs(shadeTemperature(flow.shade[0]) - 20) < 0.1);
});
test('dust never enters furniture or leaves the room', () => {
  const run = airRun('triple', 0.36);
  while (run.time < 12) run.step();
  const air = { ...run.room, ...run.frame() };
  const size = [air.nx * air.hx, air.ny * air.hy, air.nz * air.hz];
  const flow = dust(600, { min: [0.04, 0.04, 0.04], max: size.map((v) => v - 0.04) }, seeded());
  for (let i = 0; i < 90; i++) flow.move(air, 0.07);
  for (let n = 0; n < flow.count; n++) assert.equal(blocked(air, ...flow.place.slice(3 * n, 3 * n + 3)), false);
  assert.ok(flow.trail.every(Number.isFinite) && flow.strength.every((v) => v >= 0 && v <= 1));
});
test('a live run is the published solver: same air, warm ceiling, fan lifting the floor air', () => {
  const run = airRun('pair', 0.36),
    sim = createSim(setup(trial.pair, 0.36, 5.9, 'pair'));
  while (run.time < 20) {
    run.step();
    sim.step();
  }
  const { temperature, velocity, studio, office, time } = run.frame();
  assert.deepEqual(temperature, sim.T);
  assert.equal(time, sim.time);
  assert.ok(studio > 10 && studio < 20 && office > studio);
  const { nx, ny, nz, hx, hy, hz } = run.room;
  const layer = (j) => {
    let sum = 0;
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) sum += temperature[i + nx * (j + ny * k)];
    return sum / nx / nz;
  };
  // Twenty seconds in, the hot layer under the ceiling has only begun to build.
  assert.ok(layer(ny - 1) > layer(0) + 0.8);
  const [fan] = trial.pair,
    out = [];
  sample(run.room, velocity, 3, fan.x, fan.height + 0.3, fan.z, out);
  assert.ok(out[1] > 0.8 && out[1] > Math.hypot(out[0], out[2]));
  assert.equal(run.room.units.length, 3);
  for (const { x, y, z } of run.room.units) assert.ok(x > 0 && x < nx * hx && y < ny * hy && z > 0 && z < nz * hz);
  assert.throws(() => airRun('nowhere', 0.36));
});
