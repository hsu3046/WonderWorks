import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../thermal/engine.cjs';
import { setup, trial } from '../thermal/studio.mjs';
import { readFileSync } from 'node:fs';

test('two cassettes and the office unit deliver rated heat, fan-only adds no heat', () => {
  for (const kw of [0, 5.9]) {
    const config = setup(trial.pair, 0.3, kw);
    const sim = createSim(config);
    sim.metrics();
    for (let i = 0; i < 40; i++) sim.step();
    const { bal } = sim.metrics();
    assert.ok(Math.abs(bal.ac - kw * 2000 - (kw ? 2500 : 0)) < 1e-5);
    assert.ok(Math.abs(bal.err) < 3);
    assert.ok(sim.T.every(Number.isFinite));
  }
});
test('all placements are inside the studio, clear of solids and point up', () => {
  const cfg = setup([], 0.3);
  const sim = createSim(cfg);
  const { hx, hy, hz, nx, ny, solid } = sim;
  for (const fans of Object.values(trial)) {
    for (const f of fans) {
      assert.ok(f.dir[1] > 0 && Math.abs(Math.hypot(...f.dir) - 1) < 1e-8);
      assert.ok(f.x > 0 && f.x < cfg.W && f.z > 0 && f.z < cfg.L);
      for (let j = 0; j <= Math.floor(f.height / hy); j++)
        assert.equal(solid[Math.floor(f.x / hx) + nx * (j + ny * Math.floor(f.z / hz))], 0, f.site);
    }
  }
});
test('published comparisons share the same grid, fixed heat and integration time', () => {
  const data = JSON.parse(readFileSync('src/heat-data.json', 'utf8'));
  const result = JSON.parse(readFileSync('docs/heating-results.json', 'utf8'));
  const { nx, ny, nz } = data;
  assert.equal(data.cases.length, 40);
  for (const c of data.cases) {
    const r = result.runs.find((t) => t.id === c.id && t.h === 0.3);
    assert.deepEqual([r.nx, r.ny, r.nz, r.seconds, r.kw], [nx, ny, nz, 600, 5.9]);
    assert.deepEqual(c.fans, trial[c.id]);
    assert.deepEqual(c.summary, r.summary);
    for (const k of ['office', 'officeFeet', 'officeHead']) assert.ok(Number.isFinite(c.summary[k]));
    assert.equal(c.fields.length, 3);
    for (const a of c.fields) {
      assert.equal(a.length, nx * nz);
      assert.ok(
        a.some((v) => v !== null) && a.every((v) => v === null || (Number.isInteger(v) && v > 30 && v < 650)),
      );
    }
  }
  for (const r of result.runs) {
    assert.ok(
      Math.abs(r.bal.ac - r.kw * 2000 - (r.id === 'officeOff' ? 0 : 2500)) < 0.01 && Math.abs(r.bal.err) < 3,
    );
  }
});

test('office grille, gains and fans use the integrated room coordinates', () => {
  const enabled = setup([], 0.3);
  const disabled = setup([], 0.3, 5.9, 'officeOff');
  assert.deepEqual(
    disabled.units,
    enabled.units.filter((u) => !u.wall),
  );
  assert.equal(enabled.units.length, 3);
  assert.equal(
    enabled.heatSources.reduce((v, a) => v + a.W, 0),
    280,
  );
  const [stand] = trial.officeStand;
  assert.equal(stand.type, 'stand');
  assert.ok(stand.dir[2] > 0);
  const [low] = trial.officeLow;
  assert.ok(Math.abs(enabled.L - low.z - 0.35) < 0.001);
  assert.ok(Math.abs(enabled.L - stand.z - 2.25) < 0.001);
  assert.ok(Math.abs(stand.x - low.x - 0.05) < 0.001);
  const r = JSON.parse(readFileSync('docs/heating-results.json', 'utf8'));
  for (const run of r.runs) assert.ok(Math.abs(run.bal.gains - 280) < 0.01);
});
