// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3, Quaternion } from 'three';
import { G, Hz, subdivisions } from '../src/physics.ts';
import { cue as c, pendulum } from '../src/cues.ts';
import { R, coil, funnel, pulley, tiles, wheels, RAIL } from '../src/plan.ts';
import { readTracks, contact, end, hits } from '../src/track.ts';
import { bake } from '../tools/simulate.mjs';
const bytes = readFileSync(new URL('../public/motion.bin', import.meta.url));
const meta = JSON.parse(readFileSync(new URL('../src/run.json', import.meta.url)));
const tracks = readTracks(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4));
const pos = (id, t) => tracks[id].sample(t, new Vector3());
const at = (id, t) => {
  const q = new Quaternion();
  tracks[id].sample(t, new Vector3(), q);
  return q;
};
const between = (v, min, max, label) =>
  assert.ok(v >= min && v <= max, (label ?? '') + ' ' + v + ' outside ' + min + '..' + max);
test('Rebuild from gravity, geometry and constraints produces the shipped recording byte for byte', async () => {
  const out = await bake();
  assert.ok(bytes.equals(out.bytes), 'Rigid transforms differ. Inspect the new run before replacing it.');
  assert.deepEqual(out.meta, meta);
});
test('Collisions propagate in order through all relays and the final striker', () => {
  const pairs = [
    ['poppy', 'mill'],
    ['poppy', 'tile0'],
  ];
  for (let i = 1; i < tiles; i++) pairs.push(['tile' + (i - 1), 'tile' + i]);
  pairs.push(['tile' + (tiles - 1), 'tide']);
  for (let i = 0; i < 8; i++) pairs.push(['key' + i, 'tide']);
  pairs.push(
    ['tongue', 'tide'],
    ['coil', 'tide'],
    ['exit', 'tide'],
    ['tide', 'pan'],
    ['pan', 'travel-base'],
    ['honey', 'bob0'],
    ['bob0', 'bob1'],
    ['bob1', 'bob2'],
    ['bob2', 'bob3'],
    ['bob3', 'jade'],
    ['mail-chute', 'jade'],
    ['bend', 'jade'],
    ['jump', 'jade'],
    ['drum', 'jade'],
    ['bowl-lip', 'jade'],
    ['funnel', 'jade'],
    ['outlet', 'jade'],
    ['jade', 'scale'],
  );
  for (let i = 0; i < 5; i++) pairs.push(['tag' + i, 'coach']);
  pairs.push(['coach', 'button'], ['button', 'anvil']);
  let last = 0;
  for (const [a, b] of pairs) {
    const t = contact(a, b);
    assert.ok(t > last && t < end, 'Incorrect handoff ' + a + ' → ' + b);
    last = t;
  }
  assert.ok(!hits.some(pair => pair.includes('table')), 'A moving part fell onto the desk');
  for (let i = 0; i < tiles; i++) assert.ok(at('tile' + i, 3).angleTo(new Quaternion()) > 0.8);
  for (const id of ['poppy', 'tide', 'honey', 'jade']) {
    assert.ok(pos(id, 0).distanceTo(pos(id, end)) > 50, id + ' did not roll');
    assert.ok(pos(id, end).distanceTo(pos(id, end - 0.5)) < 0.1, id + ' did not settle');
  }
});
test('The 2½ lap track, constant cable length and lever support the marbles', () => {
  let arc = 0,
    last;
  for (let i = 0; i <= end * Hz; i++) {
    const t = i / Hz;
    if (t >= c.coil && t <= c.exit - 0.03) {
      const { x, z } = pos('tide', t);
      const theta = Math.atan2(x - coil.x, coil.z - z);
      if (last !== undefined) arc += Math.atan2(Math.sin(theta - last), Math.cos(theta - last));
      last = theta;
      between(Math.hypot(x - coil.x, z - coil.z), coil.radius - 1.075, coil.radius + 1.075);
    }
    // Retain the exact cable length even at a change of timestep. The
    // tolerance covers the sparse recording threshold and Float32 storage.
    const sum = pos('gate', t).y + pos('pan', t).y;
    between(sum, pulley.y + 57.92 - 0.00015, pulley.y + 57.92 + 0.00015, 'Cable length');
  }
  between(arc / (Math.PI * 2), 2.39, 2.53, 'Helix turns');
  between(pos('pan', c.pan - 0.05).y - pos('pan', c.gate + 0.31).y, 13.96, 14.04);
  between(pos('honey', c.pan - 0.01).x, 30, 32);
  between(pos('jade', c.green - 0.004).x, -41.1, -40.9);
  between(pos('coach', c.scale - 0.01).x, -53.4, -52.5);
  const angle = at('scale', c.scale + 0.48).angleTo(new Quaternion());
  between(angle, 0.52, 0.55);
});
test('Flight is ballistic and the spring plate returns less energy than it receives', () => {
  const y = t => pos('jade', t).y;
  const accel = (t, h) => (y(t + h) - 2 * y(t) + y(t - h)) / (h * h);
  between(accel(c.drum - 0.062, 0.025), -G - 12, -G + 28, 'Downward acceleration in air');
  const fall = (y(c.drum - 0.01) - y(c.drum - 0.035)) / 0.025;
  const rise = (y(c.drum + 0.04) - y(c.drum + 0.015)) / 0.025;
  assert.ok(fall < 0 && rise > 0 && rise < -fall);
  assert.ok(y(c.drum + 0.106) > 36 && y(c.drum + 0.106) < y(c.drum - 0.14));
  let throat = 0,
    minGap = Infinity;
  for (let i = 0; i <= Math.ceil(0.9 * Hz * subdivisions); i++) {
    const { x, y, z } = pos('jade', c.scale - i / (Hz * subdivisions));
    if (y > funnel.base || y < funnel.base - 3.1) continue;
    throat++;
    minGap = Math.min(minGap, funnel.hole - R - Math.hypot(x - funnel.x, z - funnel.z));
  }
  assert.ok(
    throat > Hz * subdivisions * 0.03 && minGap > -0.022,
    'Marble outside the spout by ' + -10 * minGap + ' mm',
  );
});
test('Flanged carriage rolls, actuates the plunger, then the spring overshoots and settles', () => {
  const q = new Quaternion(),
    p = new Vector3();
  let angle = 0;
  for (let i = Math.ceil(c.scale * Hz); i < Math.floor(c.button * Hz); i++) {
    tracks.wheels1.sample(i / Hz, p, q);
    between(Math.abs(p.z - RAIL), 0, 0.19, 'Lateral wheelset play');
    angle += q.angleTo(at('wheels1', (i + 1) / Hz));
  }
  between(
    (angle * wheels.tread) / pos('coach', c.scale).distanceTo(pos('coach', c.button)),
    0.98,
    1.02,
    'Rolling distance',
  );
  between(pos('button', c.button - 0.03).x, 93.95, 94.05);
  assert.ok(pos('button', c.button + 0.1).x > 94.7);
  between(pos('letter', c.button + 0.004).y, 6.99, 7.02);
  assert.ok(pos('letter', c.button + 0.2).y > 29);
  between(pos('letter', end).y, 25.99, 26.01);
  assert.ok(pos('jade', end).y > R);
});
test('Adaptive contacts resolve each rapid pendulum strike and steel plate rebound within 0.22 mm', () => {
  const ids = ['honey', 'bob0', 'bob1', 'bob2', 'bob3', 'jade'];
  function centre(id, t) {
    const v = pos(id, t);
    if (id.startsWith('bob')) v.add(new Vector3(0, -16, 0).applyQuaternion(at(id, t)));
    return v;
  }
  const firstSpeed = hits.find(h => h.includes('honey') && h.includes('bob0'))[3];
  for (const [i, t] of pendulum.entries()) {
    const a = ids[i],
      b = ids[i + 1];
    const speed = hits.find(h => h.includes(a) && h.includes(b))[3];
    between(speed / firstSpeed, 0.93, 1.02, 'Impact speed ' + b);
    let gap = Infinity;
    for (let j = -72; j <= 72; j++) {
      const s = t + j / (Hz * subdivisions);
      gap = Math.min(gap, centre(a, s).distanceTo(centre(b, s)) - 2 * R);
    }
    between(gap, -0.022, 0.022, 'Surface gap ' + a + ' → ' + b);
  }
  let bounce = Infinity;
  for (let j = -72; j <= 72; j++) {
    const { x, y } = pos('jade', c.drum + j / (Hz * subdivisions));
    bounce = Math.min(bounce, (x + 61) * Math.sin(0.12) + (y - 28.35) * Math.cos(0.12) - 0.65 - R);
  }
  between(bounce, -0.022, 0.022, 'Surface gap at bounce');
});
test('All sparse tracks interpolate to finite normalized poses and reject a truncated capture', () => {
  const p = new Vector3(),
    q = new Quaternion();
  for (const [id, track] of Object.entries(tracks)) {
    assert.deepEqual(pos(id, -1), pos(id, 0));
    assert.deepEqual(pos(id, 1e5), pos(id, end));
    for (let j = 0; j <= end * 144; j++) {
      track.sample(j / 144, p, q);
      assert.ok(Number.isFinite(p.lengthSq()));
      between(q.length(), 0.99995, 1.00005, id);
    }
  }
  assert.throws(() => readTracks(new Float32Array(560)), /Incomplete/);
  assert.throws(() => contact('poppy', 'button'), /Missing contact/);
});
