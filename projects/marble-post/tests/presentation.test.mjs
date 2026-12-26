// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import { cue as c, domino } from '../src/cues.ts';
import { readTracks, end, samples } from '../src/track.ts';
import { filmTime, simulationTime, filmLength } from '../src/clock.ts';
import { direct, follow, orbitFocus, scenes, chapter } from '../src/camera.ts';
import { soundState, compose, events } from '../src/audio.ts';
import { listen } from '../../../projects/shared/tests/mixer.mjs';

const bytes = readFileSync(new URL('../public/motion.bin', import.meta.url));
const tracks = readTracks(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4));
test('The slow-motion clock is strictly monotone, reversible and covers the entire delivery', () => {
  let last = -1;
  for (let i = 0; i <= filmLength * 144; i++) {
    const s = i / 144,
      t = simulationTime(s);
    assert.ok(t > last && Math.abs(s - filmTime(t)) < 1e-6);
    last = t;
  }
  assert.equal(simulationTime(-1), 0);
  assert.equal(last, end);
  assert.ok(filmTime(c.green) - filmTime(c.strike) > 0.6, 'The chain through the four bobs is legible');
  assert.equal(scenes.length, 14);
  for (const [i, [t]] of scenes.entries()) {
    assert.equal(chapter(t), i);
    assert.equal(chapter(t - 0.001), Math.max(0, i - 1));
  }
  assert.equal(chapter(end), scenes.length - 1);
});
test('A live orbit follows the relay without inheriting the film cuts', () => {
  const last = orbitFocus(tracks, 0, new Vector3()),
    current = new Vector3(),
    subject = new Vector3();
  for (let frame = 1; frame <= filmLength * 60; frame++) {
    const t = simulationTime(frame / 60);
    orbitFocus(tracks, t, current);
    assert.ok(current.distanceTo(last) < 1.6, 'Abrupt orbit change at ' + t);
    // The handoff blends only the gaps between touching bodies.
    if ([c.first, c.blue, c.strike, c.green].every(hit => Math.abs(hit - t) > 0.045))
      assert.deepEqual(current, follow(tracks, t, subject));
    last.copy(current);
  }
});
test('The chase target stays inside the viewport through all cuts, upright and landscape', () => {
  const target = new Vector3(),
    p = new Vector3();
  for (const ratio of [9 / 22, 390 / 844, 0.5625, 0.75, 1, 1.28, 4 / 3, 1.5, 16 / 9, 2.39]) {
    const camera = new PerspectiveCamera(35, ratio, 0.35, 2200);
    for (let i = 0; i <= end * samples; i++) {
      const t = i / samples;
      direct(camera, tracks, t, target);
      const d = target.distanceTo(camera.position);
      follow(tracks, t, p).project(camera);
      assert.ok(
        Math.abs(p.x) < 0.89 && Math.abs(p.y) < 0.65 && d > 15 && d < 120 && p.z > 0 && p.z < 1,
        'Frame at ' + t + ' aspect ' + ratio + ' projected ' + p.toArray(),
      );
    }
  }
});
test('The lifted New Year card stays inside the frame at its apex and throughout the close-up', () => {
  const target = new Vector3(),
    center = new Vector3(),
    corner = new Vector3();
  // The top edge becomes visible as it clears the mail slot in room.ts.
  const lip = 16.52 + 1.33 / 2;
  let start = Math.floor(c.button * samples);
  while (start < end * samples && tracks.letter.sample(start / samples, center).y + 6 <= lip) start++;
  assert.ok(start / samples < c.button + 0.06, 'The spring released the card');
  for (const ratio of [0.4, 9 / 22, 390 / 844, 0.5625, 0.75, 1, 1.2, 1.28, 4 / 3, 1.5, 16 / 9, 2.39, 32 / 9]) {
    const camera = new PerspectiveCamera(35, ratio, 0.35, 2200);
    for (let i = start; i <= end * samples; i++) {
      const t = i / samples;
      direct(camera, tracks, t, target);
      tracks.letter.sample(t, center);
      // The letter translates vertically on two fixed guides.
      for (const dx of [-9.6, 9.6])
        for (const dy of [-5.855, 6]) {
          corner.set(dx, dy, 0.288).add(center).project(camera);
          assert.ok(
            Math.abs(corner.x) <= 0.9 && Math.abs(corner.y) <= 0.8 && corner.z > 0 && corner.z < 1,
            'Card edge at ' + t + ' aspect ' + ratio + ' projected ' + corner.toArray(),
          );
        }
    }
  }
});

test('Scrubbing never depends on the direction of travel or the preceding camera position', () => {
  const camera = new PerspectiveCamera(35, 0.56, 0.35, 2200),
    target = new Vector3();
  const frame = t => {
    direct(camera, tracks, t, target);
    return [...camera.matrixWorld.elements, ...target.toArray(), camera.fov];
  };
  const frames = scenes.map(([t]) => frame(t));
  for (let i = scenes.length - 1; i >= 0; i--) assert.deepEqual(frame(scenes[i][0]), frames[i]);
});
test('Settled dominoes stay silent when the green marble hits the steel disc', () => {
  const strikes = events.filter(([, a, b]) => /tile/.test(a + b)).map(([t]) => t);
  assert.deepEqual(strikes, domino);
});
test('Metal, paper, axles and the last bell follow contact and distance', () => {
  const score = listen(compose),
    sample = soundState(tracks);
  const log = [];
  for (let i = 0; i <= filmLength * 60; i++) {
    const t = simulationTime(i / 60);
    for (const hit of score.play(sample(t))) log.push([t, hit]);
  }
  assert.equal(events.filter(e => e.some(id => /^key\d/.test(id))).length, 8);
  assert.equal(events.filter(e => e.some(id => /^tag\d/.test(id))).length, 5);
  assert.equal(events.filter(([s, a, b]) => s > c.green + 0.04 && /bob/.test(a + b)).length, 0);
  const plate = log.filter(([t]) => t >= c.drum && t < c.drum + 0.05).map(([, e]) => e);
  const resonances = plate.filter(e => e.kind === 'strike');
  assert.ok(plate.some(e => e.kind === 'burst' && e.hz > 3000 && e.attack <= 0.002));
  assert.ok(resonances.length >= 3 && resonances.some(e => e.hz >= 1200 && e.length > 0.3));
  assert.ok(resonances.every(e => e.hz > 500 && !e.to && e.length < filmTime(c.rim) - filmTime(c.drum)));
  assert.ok(log.filter(([t, e]) => t > c.scale + 0.35 && t < c.button + 0.018 && e.hz === 221).length >= 27);
  assert.equal(log.filter(([t, e]) => t > c.button - 0.01 && e.hz === 1437).length, 1);
  for (const [, h] of log) assert.ok(Math.abs(h.pan) <= 1);
  for (const instant of [8.2, c.button + 0.002, 0, c.strike, 1.22, c.scale + 0.02])
    assert.deepEqual(score.play(sample(instant)), []);
});
test('The impact dial moves one contact at a time, including five tightly spaced pendulum transfers', async () => {
  const { impacts, selection } = await import('../src/observation.ts');
  assert.equal(impacts.length, 54);
  assert.equal(selection(0).after, 0);
  assert.equal(selection(end).before, impacts.length - 1);
  for (const [i, hit] of impacts.entries()) {
    const { selected, next, before, after } = selection(hit.time);
    assert.equal(selected, i);
    assert.equal(next, i);
    assert.equal(before, i - 1);
    assert.equal(after, i === impacts.length - 1 ? -1 : i + 1);
    assert.equal(selection(Math.round(hit.time * 1e3) / 1e3).selected, i);
    assert.ok(hit.speed > 0 && Number.isFinite(hit.point.lengthSq()));
    if (i > 0) assert.ok(impacts[i - 1].time < hit.time);
  }
  const atCradle = impacts.filter(e => e.time >= c.strike && e.time <= c.green);
  assert.equal(atCradle.length, 5);
  for (let i = 1; i < atCradle.length; i++) assert.ok(atCradle[i].point.x < atCradle[i - 1].point.x);
  const rebound = impacts.find(hit => hit.time === c.drum);
  const p = tracks.jade.sample(rebound.time, new Vector3());
  assert.ok(Math.abs(rebound.point.distanceTo(p) - 1.65) < 0.025);
});
