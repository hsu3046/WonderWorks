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
test('the walking crowd stays within the corridor and speed limits', () => {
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

test('a rare hound replaces one arrival every three to five waves, including after a restart', () => {
  const cast = wardrobe(dice(27));
  for (let game = 0; game < 25; game++) {
    const seen = Array.from({ length: 7 }, () => new Set());
    let last = 0;
    for (let wave = 1; wave <= 40; wave++) {
      const count = plan(wave).count;
      cast.lineUp(wave, count);
      const group = Array.from({ length: count }, () => cast.next());
      const humans = group.filter(p => p.kind !== HOUND);
      assert.equal(new Set(humans.slice(0, 6).map(p => p.kind)).size, Math.min(6, humans.length));
      assert.ok(group.slice(0, 4).some(p => p.kind === DOCTOR || p.kind === 2));
      if (humans.length < count) {
        assert.equal(humans.length, count - 1);
        assert.ok(last ? wave - last >= 3 && wave - last <= 5 : wave >= 2 && wave <= 4);
        last = wave;
      }
      assert.ok(wave - last < 5);
      for (const { kind, outfit } of group) seen[kind].add(outfit.slice(0, 3).join());
    }
    for (const colours of seen) assert.equal(colours.size, 5);
  }
});

test('a sprint closes 20 metres in about two seconds without sliding planted paws', async () => {
  const { hound } = await import('./hound.ts');
  for (const fps of [24, 60, 120]) for (const speed of [1.1, 2.4]) {
    const dt = 1 / fps, eye = { x: 0, z: 10 }, anchors = new Map();
    let joints, contact, held = 0;
    const dog = hound(3, { x: 0, z: -10, speed, lane: 0 }, pose => { joints = pose; }, () => {});
    const p = dog.model.position;
    for (let frame = 1; frame <= 3 * fps; frame++) {
      const { stride } = pursue(p, eye, dog.speed, 0, dt, undefined, true);
      const distance = eye.z - p.z;
      dog.pose(dt, stride, distance);
      if (frame === fps) assert.ok(distance <= 9.8 && distance >= 8.29);
      if (distance <= 0.94) { contact = frame * dt; break; }
      if (frame < 0.4 * fps || distance < 7) continue;
      for (const k of [6, 9, 12, 15]) {
        const { y, z } = joints[k].position;
        if (y > 0.068) { anchors.delete(k); continue; }
        if (anchors.has(k)) {
          held++;
          assert.ok(Math.abs(anchors.get(k) - p.z - z) < 0.001);
        }
        anchors.set(k, p.z + z);
      }
    }
    assert.ok(held > 0 && contact >= 1.9 && contact <= 2.2);
  }
});

test('the hound gallops down the corridor, takes off before stopping and bites at contact', async () => {
  const { hound } = await import('./hound.ts');
  const { vitals } = await import('./vitals.ts');
  for (const fps of [24, 60, 120]) {
    const eye = { x: 0, z: 0 }, player = vitals();
    let joints, suspended = false, launch = false, hit = false;
    const dog = hound(3, { x: 0, z: -10, speed: 1.1, lane: 0 }, j => { joints = j; }, () => {});
    const p = dog.model.position;
    for (let i = 0; i < fps * 3; i++) {
      const { stride } = pursue(p, eye, dog.speed, 0, 1/fps, undefined, true);
      const distance = -p.z, count = distance <= 0.94 ? 1 : 0;
      dog.pose(1/fps, stride, distance, player.canWindUp(count));
      const paws = [6, 9, 12, 15].map(k => joints[k].position.y);
      if (distance > 3 && Math.min(...paws) > 0.07) suspended = true;
      if (distance > 0.94 && Math.min(...paws) > 0.115 && dog.skull().y > 1.06) launch = true;
      if (i === fps - 1) assert.ok(distance > 1.3 && distance < 1.5);
      assert.ok(distance >= 0.82 - 1e-6);
      if (player.step(1/fps, count)) {
        assert.ok(dog.skull().y > 1.25 && distance <= 0.94);
        hit = true;
      }
    }
    assert.ok(suspended && launch && hit, JSON.stringify({ fps, suspended, launch, hit }));
  }
});

test('the pounce clears the camera, lands forepaws first and keeps the next bite grounded', async () => {
  const { hound } = await import('./hound.ts');
  const { vitals } = await import('./vitals.ts');
  for (const fps of [24, 60, 120]) {
    const dt = 1 / fps, eye = { x: 0, z: 0 }, player = vitals();
    let joints, airborne = false, landed = false, hits = 0;
    const dog = hound(4, { x: 0, z: -10, speed: 2, lane: 0 }, pose => { joints = pose; }, () => {});
    const p = dog.model.position;
    for (let frame = 0; frame < 4 * fps; frame++) {
      const { stride } = pursue(p, eye, dog.speed, 0, dt, undefined, true);
      const count = -p.z <= 0.94 ? 1 : 0;
      const audible = dog.pose(dt, stride, -p.z, player.canWindUp(count));
      const head = dog.skull();
      // Leave space beyond the skull for the nose and the camera near plane.
      if (head.y > 1.2) assert.ok(head.z < -0.32);
      const front = Math.min(joints[6].position.y, joints[9].position.y);
      const rear = Math.min(joints[12].position.y, joints[15].position.y);
      if (head.y > 1.2 && rear > 0.14) airborne = true;
      if (airborne && !landed) {
        assert.ok(rear > 0.068);
        if (front <= 0.068) {
          assert.ok(audible);
          landed = true;
        } else assert.ok(!audible);
      }
      if (player.step(dt, count) && ++hits === 2) {
        assert.equal(joints[12].position.y, 0.068);
        assert.equal(joints[15].position.y, 0.068);
      }
    }
    assert.ok(landed && hits === 2);
  }
});

test('the hound walks in four beats, trots in diagonal pairs and settles when stopped', async () => {
  const { hound } = await import('./hound.ts');
  for (const fps of [24, 60, 120]) {
    let joints;
    const dog = hound(5, { x: 0, z: -6, speed: 1, lane: 0 }, (pose) => { joints = pose; }, () => {});
    const dt = 1 / fps, paws = [6, 9, 12, 15];
    for (const speed of [1.1, 2.25]) {
      const landings = [], last = new Map();
      let steps = 0;
      for (let i = 0; i < fps * 4; i++) {
        dog.model.position.z += speed * dt;
        const step = dog.pose(dt, speed, 4);
        if (i < fps) continue;
        if (step) steps++;
        assert.ok(joints.every(j => j.matrixWorld.elements.every(Number.isFinite)));
        for (const k of paws) {
          const p = joints[k].position.clone().add(dog.model.position);
          assert.ok(p.y >= 0.068);
          const prev = last.get(k);
          if (prev && p.y === 0.068) {
            if (prev.y > p.y) landings.push(k);
            else assert.ok(prev.distanceTo(p) < 0.001, 'a planted paw stays in place');
          }
          last.set(k, p);
        }
        if (speed > 2) {
          for (const [front, hind] of [[6, 15], [9, 12]]) {
            assert.equal(last.get(front).y > 0.068, last.get(hind).y > 0.068);
          }
        }
      }
      if (speed < 2) {
        const order = [12, 6, 15, 9];
        assert.ok(landings.length >= 12);
        for (let i = 1; i < landings.length; i++)
          assert.equal(landings[i], order[(order.indexOf(landings[i - 1]) + 1) % 4]);
        assert.ok(steps >= 6 && steps <= 7);
      } else assert.ok(steps >= 10 && steps <= 11);
    }
    for (let i = 0; i < fps; i++) assert.equal(dog.pose(dt, 0, 3), false);
    for (const k of paws) assert.ok(Math.abs(joints[k].position.y - 0.068) < 0.0001);
  }
});

test('the hound snaps with the blow, lands between bites and falls only once', async () => {
  const { hound } = await import('./hound.ts');
  const { vitals } = await import('./vitals.ts');
  const { Vector3 } = await import('three');
  for (const fps of [24, 60, 120]) {
    let joints, hits = 0, thuds = 0;
    const dog = hound(5, { x: 0, z: -0.85, speed: 1, lane: 0 }, (pose) => { joints = pose; }, () => {});
    const player = vitals();
    for (let i = 0; i < fps * 2; i++) {
      dog.pose(1 / fps, 0, 0.85, player.canWindUp(1));
      if (player.step(1 / fps, 1)) {
        assert.ok(dog.skull().y > 1.27);
        hits++;
      }
      if (i > fps * 0.55 && i < fps * 1.6)
        for (const k of [6, 9, 12, 15]) assert.equal(joints[k].position.y, 0.068);
    }
    assert.equal(hits, 2);
    const before = dog.skull();
    dog.drop(new Vector3(), new Vector3(0, 0, -1), false);
    for (let i = 0; i < fps * 3.5; i++) {
      const step = dog.fall(1 / fps);
      if (step.thud) thuds++;
      if (step.still) break;
    }
    assert.equal(thuds, 1);
    assert.ok(before.y > 0.9 && dog.skull().y < 0.42 && dog.skull().y > 0.085);
    assert.ok(dog.fall(0).still);
  }
});

test('turning in place steps around the spine, then holds all four paws still', async () => {
  const { hound } = await import('./hound.ts');
  let joints;
  const dog = hound(3, { x: 0, z: 0, speed: 1, lane: 0 }, (pose) => { joints = pose; }, () => {});
  const lifted = new Set(), paws = [6, 9, 12, 15];
  for (let i = 0; i <= 90; i++) {
    dog.model.rotation.y = i * Math.PI / 180;
    dog.pose(1 / 60, 0, 3);
    for (const k of paws) if (joints[k].position.y > 0.09) lifted.add(k);
  }
  assert.equal(lifted.size, 4);
  for (let i = 0; i < 60; i++) dog.pose(1 / 60, 0, 3);
  const stopped = paws.map(k => joints[k].position.clone());
  for (let i = 0; i < 60; i++) {
    assert.equal(dog.pose(1 / 60, 0, 3), false);
    paws.forEach((k, index) => assert.ok(joints[k].position.distanceTo(stopped[index]) < 0.001));
  }
});

test('a lethal hit preserves the gallop or leap, then gravity settles the limbs and head', async () => {
  const { hound } = await import('./hound.ts');
  const { Vector3 } = await import('three');
  const eye = { x: 0, z: 0 };
  for (const fps of [24, 60, 120]) for (const airborne of [false, true]) {
    let joints, thuds = 0, still = false;
    const dog = hound(4, { x: 0, z: -10, speed: 1.15, lane: 0 }, pose => { joints = pose; }, () => {});
    const p = dog.model.position, dt = 1 / fps;
    for (let i = 0; i < fps * 3; i++) {
      const { stride } = pursue(p, eye, dog.speed, 0, dt, undefined, true);
      dog.pose(dt, stride, -p.z);
      if (airborne ? dog.skull().y > 1.34 : p.z >= -5) break;
    }
    assert.equal(dog.skull().y > 1.3, airborne);
    const at = new Vector3(0, 0.7, p.z), start = joints.map(j => j.matrixWorld.clone());
    dog.drop(at, new Vector3(0.25, 0, -1), airborne);
    dog.fall(0);
    for (const [i, node] of joints.entries())
      assert.ok(node.matrixWorld.elements.every((n, k) => Math.abs(n - start[i].elements[k]) < 1e-6));
    let travelled = 0;
    for (let i = 0; !still && i < fps * 3.5; i++) {
      const result = dog.fall(dt);
      still = result.still;
      if (result.thud) thuds++;
      travelled = Math.max(travelled, joints[0].position.z);
      assert.ok(joints.every(j => j.matrixWorld.elements.every(Number.isFinite)));
    }
    if (!airborne) assert.ok(travelled > 0.35, 'a sprint carries through impact');
    assert.ok(still && dog.skull().y < 0.36 && joints[0].position.y < 0.32);
    assert.equal(thuds, 1);
  }
});
