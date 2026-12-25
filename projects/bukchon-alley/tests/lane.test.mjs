// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { unpack } from '../src/lane.ts';
import { fieldOfView, route, stroll, views } from '../src/plan.ts';
import { glide, wayBack } from '../src/rejoin.ts';
import { side } from '../src/sound.ts';
import { BODY, height, room, step } from '../src/walk.ts';

const root = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
const packed = gunzipSync(readFileSync(new URL('src/assets/lane.bin', root)));
const lane = await unpack(new Uint8Array(packed));
const { walk } = lane;

test('the packed lane reads to its last byte with sound geometry', () => {
  assert.ok(lane.chunks.length > 10);
  for (const { name, geometry, size } of lane.chunks) {
    const { position, face, tint, sky, lamp } = geometry.attributes;
    const index = geometry.index.array;
    assert.ok(size > 0 && position.count > 0, name);
    for (const part of [face, tint, sky, lamp]) assert.equal(part.count, position.count, name);
    assert.equal(index.length % 3, 0, name);
    let most = 0;
    for (const i of index) if (i > most) most = i;
    assert.equal(most, position.count - 1, `${name} uses every vertex`);
  }
});

test('every view and the whole stroll stay clear of walls', () => {
  assert.equal(new Set(views.map((v) => v.id)).size, views.length);
  for (const v of views) assert.ok(room(walk, v.x, v.z) >= BODY - 0.03, `${v.id}: ${room(walk, v.x, v.z)}`);
  const tour = route(stroll);
  for (let s = 0; s < tour.length; s += 0.1) {
    const p = tour.at(s);
    assert.ok(room(walk, p.x, p.z) >= BODY - 0.06, `${s.toFixed(1)} s at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}: ${room(walk, p.x, p.z).toFixed(2)}`);
  }
});

test('the stroll is a loop without jumps', () => {
  const tour = route(stroll);
  assert.ok(tour.length > 60 && tour.length < 240);
  let last = tour.at(0);
  for (let s = 0.05; s <= tour.length; s += 0.05) {
    const p = tour.at(s);
    assert.ok(Math.hypot(p.x - last.x, p.z - last.z) < 0.09, `moves too fast at ${s.toFixed(2)} s`);
    const turn = ((((p.bearing - last.bearing) % 360) + 540) % 360) - 180;
    assert.ok(Math.abs(turn) < 3.2, `turns too fast at ${s.toFixed(2)} s`);
    last = p;
  }
});

test('a visitor slides along walls and never through them', () => {
  for (const v of views)
    for (let a = 0; a < 16; a++) {
      let [x, z] = [v.x, v.z];
      const dx = Math.cos((a * Math.PI) / 8) * 0.05,
        dz = Math.sin((a * Math.PI) / 8) * 0.05;
      for (let i = 0; i < 400; i++) {
        const [nx, nz] = step(walk, x, z, dx, dz);
        assert.ok(room(walk, nx, nz) >= BODY - 0.06, `${v.id} towards ${a}`);
        assert.ok(Math.abs(height(walk, nx, nz) - height(walk, x, z)) < 0.07, `${v.id} climbs a wall towards ${a}`);
        [x, z] = [nx, nz];
      }
    }
});

/** Every spot that can be reached on foot from the first view. */
function reachable() {
  const cell = (x, z) => Math.floor((z - walk.z) / walk.cell) * walk.width + Math.floor((x - walk.x) / walk.cell);
  const found = new Set([cell(views[0].x, views[0].z)]);
  for (const i of found) for (const d of [1, -1, walk.width, -walk.width]) if (walk.room[i + d] >= BODY * 100) found.add(i + d);
  return [...found].map((i) => ({ x: walk.x + ((i % walk.width) + 0.5) * walk.cell, z: walk.z + (Math.floor(i / walk.width) + 0.5) * walk.cell }));
}

test('the walk is rejoined from anywhere without passing through a wall', () => {
  const tour = route(stroll),
    spots = reachable();
  assert.ok(spots.length > 10000);
  let round = 0;
  // In a tight gap beside the first of these, an early version pushed back and forth for ever.
  spots.unshift({ x: -4.55, z: -0.45 }, { x: -12.5, z: 0.8 });
  for (let n = 0; n < spots.length; n += n < 2 ? 1 : 7) {
    const from = { ...spots[n], bearing: n ? (n * 191) % 360 : 208 };
    const { way, clock } = wayBack(walk, tour, from);
    const name = `from ${from.x.toFixed(2)}, ${from.z.toFixed(2)} facing ${from.bearing}`;
    if (way.length > 1) round++;
    let { x, z } = from,
      seconds = 0;
    // Slow computers take long steps.
    const dt = n % 2 ? 1 / 60 : 0.1;
    const go = (to) => {
      const before = { x, z };
      [x, z] = glide(walk, before, to, dt);
      assert.ok(Math.hypot(x - before.x, z - before.z) < 0.4, `${name} jumps`);
      assert.ok(room(walk, x, z) >= BODY - 0.06, `${name} touches a wall at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    };
    for (const to of way) for (; Math.hypot(to.x - x, to.z - z) >= 0.3; seconds += dt) {
      assert.ok(seconds < 30, `${name} gets stuck at ${x.toFixed(2)}, ${z.toFixed(2)}`);
      go(to);
    }
    for (let t = 0; t < 4; t += dt) go(tour.at(clock + t));
    const p = tour.at(clock + 4);
    assert.ok(Math.hypot(p.x - x, p.z - z) < 0.6, `${name} loses the walk`);
  }
  assert.ok(round > 10, 'some spots need a way around a corner');
});

test('the whole walk can be followed step by step', () => {
  const tour = route(stroll);
  let { x, z } = tour.at(0);
  for (let t = 0; t < tour.length * 1.1; t += 1 / 30) {
    const p = tour.at(t);
    [x, z] = glide(walk, { x, z }, p, 1 / 30);
    assert.ok(room(walk, x, z) >= BODY - 0.06 && Math.hypot(p.x - x, p.z - z) < 0.6, `${t.toFixed(1)} s`);
  }
});

test('a tall window sees more height and a wide one more width', () => {
  const wide = (tall, aspect) => Math.tan((fieldOfView(tall, aspect) * Math.PI) / 360) * aspect;
  for (const v of views) {
    assert.ok(fieldOfView(v.tall, 0.46) > 40 && fieldOfView(v.tall, 0.46) < 104.01, v.id);
    assert.ok(wide(v.tall, 1.78) > wide(v.tall, 0.75), v.id);
  }
});

test('sound comes from the side it is heard on', () => {
  assert.ok(side(0, 0, 0, [3, 0]) > 0.7, 'east is on the right of someone facing north');
  assert.ok(side(0, 0, Math.PI, [3, 0]) < -0.7);
  assert.equal(side(1, 1, 0, [1, 1]), 0);
});

test('the page speaks English and names every control', () => {
  const html = read('index.html');
  assert.match(html, /<html lang="en">/);
  const files = ['index.html', ...readdirSync(new URL('src/', root)).filter((f) => /\.(ts|css)$/.test(f)).map((f) => `src/${f}`)];
  for (const file of files) assert.doesNotMatch(read(file), /\p{Script=Hangul}/u, file);
  for (const [, id] of read('src/main.ts').matchAll(/find(?:<\w+>)?\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
  for (const [tag] of html.matchAll(/<button[^>]*>/g)) assert.match(tag, /aria-label="/);
});

test('the work leaves out what it should not show', () => {
  // The number of the private house and every real shop, brand and workshop name were replaced.
  const text = readdirSync(new URL('model/', root)).filter((f) => f.endsWith('.py')).map((f) => read(`model/${f}`)).join('\n');
  assert.doesNotMatch(text, /에스원|SECOM|BEANPOLE|콩지|NaMu|홍염|Best Of Culture/i);
});
