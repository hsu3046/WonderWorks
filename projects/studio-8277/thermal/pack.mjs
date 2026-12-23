// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { readFileSync, writeFileSync } from 'node:fs';
import { setup, trial } from './studio.mjs';
function load(id, h = 0.3, kw = 5.9, seconds = 600) {
  const r = JSON.parse(readFileSync('.study/integrated/' + [id, seconds, h, kw].join('-') + '.json', 'utf8'));
  if (r.seconds !== seconds || r.h !== h || r.kw !== kw || r.id !== id || Math.abs(r.bal.err) > 3) throw Error(id);
  return r;
}
// Retain the 34 gallery comparisons and all six office experiments.
const primary = Object.keys(trial).filter((id) => !['low', 'edge'].includes(id));
const checks = 'base pair triple officeLow officeStand split officeHigh'.split(' ');
const results = primary.map((id) => load(id));
const sensitivity = [4.5, 5.9, 8.1].flatMap((kw) => checks.map((id) => load(id, 0.36, kw)));
for (const id of ['officePairStand', 'officeMix', 'officeOff']) sensitivity.push(load(id, 0.36));
const cfg = setup([], 0.3);
const { nx, nz, ny } = results[0];
const heaters = cfg.units.filter((u) => !u.wall).map((u) => [u.x + cfg.W / 2, u.z + cfg.L / 2]);
const cases = results.map(({ id, summary, fields, fans }) => ({ id, summary, fields, fans }));
writeFileSync('src/heat-data.json', JSON.stringify({ nx, nz, ny, heaters, cases }));
writeFileSync(
  'docs/heating-results.json',
  JSON.stringify({ cfg, runs: [...results, ...sensitivity].map(({ fields, elapsed, ...r }) => r) }, null, 2) +
    '\n',
);
