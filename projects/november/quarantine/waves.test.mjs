// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { assault, plan } from './waves.ts';
import { CLOSE, END, keepInside, ROOM, visible, ways } from './ward.ts';
import { pursue, separateCrowd, turns } from './crowd.ts';
import { wardrobe, HOUND, DOCTOR } from './wardrobe.ts';

const changed = (wave, usual) => ['count', 'speed', 'hits', 'entries'].filter((key) => wave[key] !== usual[key]);

test('each wave of a round raises one thing, and the last one brings a crowd that hurries', () => {
  for (const round of [0, 1, 2, 3]) {
    const [usual, more, ambush, faster, tougher, all] = [1, 2, 3, 4, 5, 6].map((i) => plan(round * 6 + i));
    assert.deepEqual(changed(more, usual), ['count']);
    assert.ok(more.count >= usual.count + 3);
    assert.deepEqual(changed(ambush, usual), ['entries']);
    if (round < 3) assert.deepEqual(changed(faster, usual), ['speed']);
    assert.ok(faster.speed > usual.speed * 1.4);
    assert.deepEqual(changed(tougher, usual), ['hits']);
    assert.deepEqual(changed(all, usual), ['count', 'speed', 'entries']);
  }
});
test('the first wave is the easiest and every round starts higher than the one before', () => {
  const first = plan(1);
  assert.deepEqual([first.count, first.hits, first.entries], [4, 2, 'mixed']);
  for (let wave = 1; wave <= 40; wave++) {
    const now = plan(wave), later = plan(wave + 6);
    assert.equal(now.entries, later.entries);
    for (const key of ['count', 'speed', 'hits']) assert.ok(later[key] >= now[key], `${key} of wave ${wave + 6}`);
    assert.ok(now.count >= first.count && now.speed >= first.speed && now.hits >= first.hits);
  }
});
test('no wave overfills the corridor or outruns the player', () => {
  for (const wave of [17, 30, 95, 500]) {
    const { count, speed, hits } = plan(wave);
    assert.ok(count <= 18 && speed <= 2.4 && hits <= 6);
  }
});
test('the first round keeps its head counts and hit points, with passages in play from the start', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((wave) => plan(wave).count), [4, 7, 4, 4, 4, 8]);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((wave) => plan(wave).hits), [2, 2, 2, 2, 3, 2]);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((wave) => plan(wave).entries), ['mixed', 'mixed', 'ways', 'mixed', 'mixed', 'both']);
});
test('the screen says how many shots a body takes and what a new round brings', () => {
  for (const wave of [7, 13, 19, 25]) {
    const now = plan(wave), before = plan(wave - 6);
    assert.ok(now.count > before.count && now.speed > before.speed);
    assert.equal(/tougher/.test(now.note), now.hits > before.hits);
  }
  for (const wave of [5, 11, 17]) assert.match(plan(wave).note, new RegExp('^' + plan(wave).hits + ' shots'));
});

const dice = (seed) => () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const start = { x: 0, z: -5.6, angle: 0.045 };
const entrance = ({ z }) => Math.abs(z) > END ? Math.sign(z) * END :
  ways.reduce((best, door) => Math.abs(z - door) < Math.abs(z - best) ? door : best);

test('a rush starts together at separate doors, then waits on game time and checks the new player position', () => {
  for (const n of [1, 2, 3, 4, 5, 6, 12, 21, 30, 95]) {
    for (let seed = 0; seed < 60; seed++) {
      const rng = dice(seed), wave = assault(n, rng);
      let total = 0;
      for (let i = 0; wave.pending; i++) {
        assert.ok(i < wave.count);
        const eye = i === 0 ? start : { x: 4.44 * rng() - 2.22, z: (i % 2 ? -1 : 1) * 22.3, angle: Math.PI * rng() };
        let group = wave.enter(0, eye);
        if (i) {
          assert.equal(group.length, 0);
          for (let frame = 0; !group.length && frame < 150; frame++) group = wave.enter(1 / 60, eye);
        }
        assert.ok(group.length >= (i === 0 ? 2 : 1) && group.length <= 4);
        assert.equal(new Set(group.map(entrance)).size, group.length);
        if (wave.entries === 'ways') assert.ok(group.every((p) => Math.abs(p.z) < END));
        if (!i && wave.entries === 'both') {
          assert.ok(group.some((p) => p.z < -END) && group.some((p) => p.z > END));
          assert.ok(group.some((p) => Math.abs(p.z) < END));
        }
        for (const p of group) {
          assert.ok(!visible(eye, p) && !keepInside({ ...p }));
          assert.ok(Math.hypot(p.x - eye.x, p.z - eye.z) >= CLOSE);
          if (Math.abs(p.z) < END) assert.ok(p.x > ROOM && Math.abs(entrance(p) - eye.z) > 3);
          assert.ok(p.speed > 0 && p.speed <= 2.4);
        }
        total += group.length;
        assert.equal(wave.pending, wave.count - total);
        assert.deepEqual(wave.enter(0, eye), []);
      }
      assert.equal(total, wave.count);
      assert.deepEqual(wave.enter(10, start), []);
    }
  }
});

test('the opening varies in size, passage and timing while the same seed replays the same rush', () => {
  const run = (seed) => {
    const wave = assault(1, dice(seed)), group = wave.enter(0, start);
    assert.ok(group.some((p) => p.z < -END) && group.some((p) => Math.abs(p.z) < END));
    assert.ok(group.every((p) => p.z < start.z));
    let frames = 0;
    while (wave.pending && frames < 180) { wave.enter(1 / 60, start); frames++; }
    assert.ok(frames > 60 && frames < 150);
    return { group, frames };
  };
  const runs = Array.from({ length: 60 }, (_, n) => run(n));
  assert.deepEqual(run(7), runs[7]);
  assert.equal(new Set(runs.map(({ group }) => group.length)).size, 2);
  assert.ok(new Set(runs.flatMap(({ group }) => group.map(entrance))).size >= 3);
  assert.ok(new Set(runs.map(({ frames }) => frames)).size > 10);
});

test('the first wave comes into sight together and closes in from across the corridor', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const wave = assault(1, dice(seed)), bodies = [];
    let firstContact = Infinity, spread = 0;
    for (let frame = 0; frame < 15 * 30; frame++) {
      bodies.push(...wave.enter(frame ? 1 / 30 : 0, start));
      const { first, behind } = turns(bodies, start);
      for (const p of bodies) {
        if (pursue(p, start, p.speed, p.lane, 1 / 30, behind.get(p)).attacking) firstContact = Math.min(firstContact, frame / 30);
      }
      separateCrowd(bodies, [start], first);
      const seen = bodies.filter((p) => visible(start, p));
      // The swing doors are a few steps behind the corridor.
      if (frame === 120) assert.ok(seen.length >= 2);
      if (frame < 150) spread = Math.max(spread, Math.max(...seen.map(p => p.x)) - Math.min(...seen.map(p => p.x)));
    }
    assert.ok(spread > 1 && firstContact > 4 && firstContact < 14, JSON.stringify({ seed, spread, firstContact }));
  }
});

test('all seven silhouettes rotate through five outfits each and stay distinct within a rush', () => {
  const cast = wardrobe(dice(27)), seen = Array.from({ length: 7 }, () => new Set());
  for (let wave = 1; wave <= 5; wave++) {
    cast.lineUp();
    const group = Array.from({ length: 7 }, () => cast.next());
    assert.equal(new Set(group.map((p) => p.kind)).size, 7);
    assert.ok(group.slice(0, 4).some(p => p.kind === HOUND));
    assert.ok(group.slice(0, 4).some(p => p.kind === DOCTOR || p.kind === 2));
    for (const { kind, outfit } of group) seen[kind].add(outfit.slice(0, 3).join());
  }
  for (const colours of seen) assert.equal(colours.size, 5);
});

test('the hound plants opposite pairs by distance and lands only once when killed', async () => {
  const { hound } = await import('./hound.ts');
  const { Vector3 } = await import('three');
  for (const fps of [24, 60, 120]) {
    let joints, hits = 0, thuds = 0;
    const dog = hound(5, { x: 0, z: -6, speed: 1, lane: 0 }, (pose) => { joints = pose; }, () => {});
    for (let i = 0; i < fps * 4; i++) {
      dog.model.position.z += 1 / fps;
      if (dog.pose(1 / fps, 1, 4)) hits++;
      assert.equal(joints.length, 18);
      assert.ok(joints.every(j => j.matrixWorld.elements.every(Number.isFinite)));
      for (const [fore, hind] of [[6, 15], [9, 12]]) {
        assert.equal(joints[fore].position.y, joints[hind].position.y);
        assert.ok(joints[fore].position.y >= 0.054);
      }
    }
    assert.ok(hits === 8 || hits === 9);
    for (let i = 0; i < fps * 2; i++) assert.equal(dog.pose(1 / fps, 1, 0.85), false);
    const before = dog.skull();
    dog.drop(new Vector3(), new Vector3(0, 0, -1), false);
    for (let i = 0; i < fps; i++) if (dog.fall(1 / fps).thud) thuds++;
    assert.equal(thuds, 1);
    assert.ok(before.y > 0.9 && dog.skull().y < 0.42 && dog.skull().y > 0.1);
    assert.ok(dog.fall(0).still);
  }
});
