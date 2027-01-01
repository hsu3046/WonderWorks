// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { model } from './load-test.mjs';
import { members } from '../src/families.ts';
import { walker, footprint } from '../src/gait.ts';
import { traffic } from '../src/traffic.ts';
import { habitats, bounds, outcrops, wildSpecimen } from '../src/habitat.ts';
import { specimens } from '../src/specimens.ts';

const animals = [],
  trafficLight = traffic(),
  ignore = () => {};
for (const s of specimens.map(wildSpecimen)) {
  if (s.id === 'pteranodon') continue;
  const template = await model(s.id);
  for (const [k, runner] of members(s, true).entries()) {
    const body = footprint(s);
    const walk = walker(
      clone(template),
      s,
      body,
      { land: ignore, shadow: ignore },
      ignore,
      runner,
      true,
      habitats[s.id].slice(1),
    );
    animals.push({ id: s.id, k, body, walk, clock: trafficLight.add(walk, body, s.id) });
  }
}
assert.equal(animals.length, 37);
assert.equal(specimens.flatMap((s) => members(s, false)).length, 25);
assert.equal(specimens.flatMap((s) => members(s, true)).length, 40);
assert.equal(specimens.flatMap((s) => members(s, true)).filter((r) => r && r.scale < 0.7).length, 9);
let previous = [];
const clearance = new Map(),
  gaps = new Map();
const samples = [];
for (let tick = 0; tick <= 900 * 4; tick++) {
  const t = tick / 4;
  trafficLight.update(t);
  const frames = animals.map(({ id, k, walk, body, clock }, index) => {
    const { x, z, yaw } = walk.predict(clock.time);
    assert(Math.abs(x) < bounds.x && Math.abs(z) < bounds.z, id + ' beyond bounds');
    const dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    for (const [rx, rz, r] of outcrops) {
      const u = Math.max(0, Math.min(body.length, (rx - x) * dx + (rz - z) * dz));
      const free = Math.hypot(x + dx * u - rx, z + dz * u - rz) - r - body.width;
      if (free < (clearance.get(id)?.free ?? Infinity)) clearance.set(id, { free, rx, rz, t });
    }
    const frame = {
      id,
      k,
      x: x + body.length * dx * 0.5,
      z: z + body.length * dz * 0.5,
      r: clock.radius,
      family: walk.family,
    };
    if (walk.family && tick) {
      const prev = previous[index];
      assert((frame.x - prev.x) * dx + (frame.z - prev.z) * dz >= -1e-6, id + ' backing up at ' + t);
    }
    return frame;
  });
  previous = frames;
  const nearest = frames.map((a) => {
    let d = Infinity;
    for (const b of frames) {
      if (a === b) continue;
      const sep = Math.hypot(a.x - b.x, a.z - b.z);
      if (a.id === b.id) {
        if (a.family) {
          if (a.k === 0) assert(sep < 13, a.id + ' straggler at ' + t);
          assert(sep > 0.86 * (a.r + b.r), a.id + ' family overlap at ' + t);
        }
        continue;
      }
      d = Math.min(d, sep);
      const key = [a.id, b.id].sort().join('/');
      if (sep / (a.r + b.r) < (gaps.get(key)?.ratio ?? 1)) gaps.set(key, { ratio: sep / (a.r + b.r), t });
    }
    return d;
  });
  if (t % 10 === 0) samples.push(nearest.reduce((s, d) => s + d, 0) / nearest.length);
}
console.log(
  'Mean distance to nearest other species (m), initial and smallest 10s sample',
  samples[0],
  Math.min(...samples),
);
assert(samples[0] > 23 && Math.min(...samples) > 13, 'Species are crowded together');
for (const [id, v] of clearance) assert(v.free >= 0, id + ' overlaps outcrop at ' + v.t);
for (const [pair, v] of gaps) assert(v.ratio >= 0.85, pair + ' too close at ' + v.t);
