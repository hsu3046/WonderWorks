// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { readTracks, samples, end } from '../src/track.ts';
import { R, rampY, slope, RAIL, wheels, tiles, layout } from '../src/plan.ts';
import { cue } from '../src/cues.ts';
import { subdivisions } from '../src/physics.ts';
import { filmLength, simulationTime } from '../src/clock.ts';
const bytes = readFileSync(new URL('../public/motion.bin', import.meta.url));
const tracks = readTracks(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4));
const limit = 0.022;
const timeline = new Set(Array.from({ length: filmLength * 60 }, (_, i) => simulationTime(i / 60)));
for (let i = 0; i <= end * samples; i++) timeline.add(i / samples);
for (const { data } of Object.values(tracks))
  for (let i = 0; i < data.length; i += 8) timeline.add(data[i] / samples);
const position = (id, t) => tracks[id].sample(t, new Vector3());
const plan = layout();

test('Carrying surfaces do not pass through their load when a stop engages', () => {
  const tray = plan.find(b => b.id === 'scale').parts.find(p => p.name === 'tray');
  const face = tray.at[1] + tray.size[1] / 2;
  const q = new Quaternion(),
    origin = new Vector3();
  let pan = Infinity,
    scale = Infinity;
  for (const t of timeline) {
    if (t > cue.pan - 0.02) pan = Math.min(pan, position('tide', t).y - position('pan', t).y - R);
    if (t > cue.scale - 0.02) {
      tracks.scale.sample(t, origin, q);
      const p = position('jade', t).sub(origin).applyQuaternion(q.invert());
      scale = Math.min(scale, p.y - face - R);
    }
  }
  for (const [name, gap] of [
    ['pan', pan],
    ['tray', scale],
  ])
    assert.ok(Math.abs(gap) <= limit, name + ' contact ' + gap * 10 + ' mm');
  for (const id of ['poppy', 'tide', 'honey', 'jade']) {
    const rest = position(id, end);
    for (const t of timeline)
      if (t >= end - 0.5) assert.ok(rest.distanceTo(position(id, t)) < 0.005, id + ' rolls after delivery');
  }
});

test('The last domino is supported on both sides of the seam, even on rebound', () => {
  const id = 'tile' + (tiles - 1);
  const p = new Vector3(),
    q = new Quaternion();
  const shape = plan.find(b => b.id === id).parts[0];
  const corners = [];
  for (const x of [-0.5, 0.5])
    for (const y of [-0.5, 0.5])
      for (const z of [-0.5, 0.5]) corners.push(new Vector3(x, y, z).multiply(new Vector3(...shape.size)));
  const landing = plan[0].parts.find(p => p.name === 'landing');
  const top = landing.at[1] + landing.size[1] / 2;
  let depth = 0;
  for (const t of timeline) {
    tracks[id].sample(t, p, q);
    for (const corner of corners) {
      const pt = corner.clone().applyQuaternion(q).add(p);
      if (pt.x <= landing.at[0] + landing.size[0] / 2) depth = Math.max(depth, top - pt.y);
    }
  }
  assert.ok(depth <= limit, 'Sunk into the plinth by ' + depth * 10 + ' mm');
});

test('Normal speed after the jump agrees with the spring plate restitution at the microstep scale', () => {
  const drum = plan[0].parts.find(p => p.name === 'drum');
  assert.equal(drum.surface, 'steel');
  const n = new Vector3(-Math.sin(drum.angle), Math.cos(drum.angle), 0);
  const dt = 1 / (samples * subdivisions);
  const projected = i => position('jade', cue.drum + i * dt).dot(n);
  const arrival = projected(-6) - projected(-2);
  const rebound = projected(6) - projected(2);
  assert.ok(arrival > 0 && rebound > 0);
  assert.ok(Math.abs(rebound / arrival - drum.bounce) < 0.035, 'Restitution ' + rebound / arrival);
});

test('Each of the four rolling tyres stays on the running face of its own rail', () => {
  const axis = new Vector3(),
    q = new Quaternion(),
    p = new Vector3();
  const normal = new Vector3(-Math.sin(slope), Math.cos(slope), 0);
  const tread = plan.find(b => b.id === 'wheels1').parts.find(p => p.name === 'wheel');
  let low = Infinity,
    high = -Infinity,
    side = 0;
  for (const t of timeline) {
    if (t < cue.scale || t > cue.button + 0.05) continue;
    for (const id of ['wheels1', 'wheels-1']) {
      tracks[id].sample(t, p, q);
      axis.set(0, 0, 1).applyQuaternion(q);
      const a = axis.dot(normal);
      const support = wheels.tread * Math.sqrt(1 - a * a) + 0.5 * tread.size[1] * Math.abs(a);
      for (const s of [-1, 1]) {
        const c = p.clone().addScaledVector(axis, wheels.centre * s);
        const gap = (c.y - rampY(c.x)) * normal.y - support;
        low = Math.min(low, gap);
        high = Math.max(high, gap);
        side = Math.max(side, Math.abs(c.z - RAIL - s * wheels.centre) + tread.size[1] / 2);
      }
    }
  }
  assert.ok(low >= -limit && high <= limit, 'Tyre clearance ' + low * 10 + ' to ' + high * 10 + ' mm');
  assert.ok(side < 1.25, 'A tyre left the metal strip');
});
