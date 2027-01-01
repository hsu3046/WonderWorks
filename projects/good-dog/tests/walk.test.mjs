// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Walks the real skeleton over the real ground without a browser. The coat and the skin are not needed for that.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as T from 'three';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const vite = await createServer({ root, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
after(() => vite.close());
const { Noise } = await vite.ssrLoadModule('/src/env.ts'), { Land, POND } = await vite.ssrLoadModule('/src/land.ts'), { Motion } = await vite.ssrLoadModule('/src/motion.ts'), { Ball } = await vite.ssrLoadModule('/src/ball.ts');

const file = await readFile(root + 'public/dog.glb'), { nodes } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
function skeleton() {
  const made = nodes.map(({ name, translation = [0, 0, 0], rotation = [0, 0, 0, 1], scale = [1, 1, 1] }) => { const b = new T.Bone(); b.name = name; b.position.fromArray(translation); b.quaternion.fromArray(rotation); b.scale.fromArray(scale); return b; });
  nodes.forEach((n, i) => n.children?.forEach(c => made[i].add(made[c])));
  const body = new T.Group(); body.add(made[nodes.findIndex(n => n.name === 'dog')]); body.updateMatrixWorld(true);
  const bones = Object.fromEntries(made.filter(b => b.name !== 'dog' && b.name !== 'near').map(b => [b.name, b]));
  return { root: body, bones, rest: Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, b.getWorldPosition(new T.Vector3())])), blink: { value: 0 }, gaze: { value: new T.Vector2() }, coat: { uniforms: { uDrag: { value: new T.Vector3() }, uWet: { value: new T.Vector2() } } } };
}
const land = new Land(new Noise()), still = { x: 0, z: 0, run: false, lie: false }, towards = (yaw, run = false) => ({ ...still, x: Math.sin(yaw), z: Math.cos(yaw), run });
const fresh = () => new Motion(skeleton(), (x, z) => land.height(x, z), { level: POND.level, depth: (x, z) => land.depth(x, z) });
/** Runs the clock and returns the furthest that a paw slid while it was down, in millimetres. */
function go(dog, seconds, wish) {
  let slip = 0; const held = dog.legs.map(() => null), p = new T.Vector3();
  for (let i = 0; i < seconds * 60; i++) {
    dog.update(1 / 60, wish);
    dog.legs.forEach((leg, k) => { dog.dog.bones[leg.toe].getWorldPosition(p); if (!leg.down || dog.rest) held[k] = null; else if (held[k]) slip = Math.max(slip, Math.hypot(p.x - held[k].x, p.z - held[k].z)); else held[k] = p.clone(); });
  }
  for (const [name, bone] of Object.entries(dog.dog.bones)) assert.ok(bone.matrixWorld.elements.every(Number.isFinite), name + ' has a broken number');
  return slip * 1000;
}

test('paws stay where they land', () => {
  for (const [name, x, z, yaw, run, slowest, fastest] of [['walk', 0, 0, Math.PI, false, .5, .8], ['run', -20, 10, Math.PI / 2, true, 2, 4]]) {
    const dog = fresh(); dog.place(x, z, yaw); go(dog, 1.2, towards(yaw, run)); const slip = go(dog, 4, towards(yaw, run));
    assert.ok(slip < 3, `${name}: a paw slid ${slip.toFixed(2)} mm`); assert.ok(dog.speed > slowest && dog.speed < fastest, `${name}: ${dog.speed.toFixed(2)} m/s`);
    go(dog, 2, still); assert.equal(dog.speed, 0, name + ' comes to a stop');
  }
});

test('lies down and gets up again', () => {
  const dog = fresh(); dog.place(0, 0, Math.PI); go(dog, 2, { ...still, lie: true }); assert.ok(dog.rest > .99);
  assert.deepEqual([...dog.sprawl], [0, 0], 'the hind legs are folded first'); go(dog, 24, { ...still, lie: true }); assert.deepEqual([...dog.sprawl], [1, 1], 'and stretched out after a while');
  go(dog, 2, towards(0)); assert.equal(dog.rest, 0); assert.deepEqual([...dog.sprawl], [0, 0]);
});

test('turns on the spot to what it looks at', () => {
  for (const side of [-1, 1]) {
    const dog = fresh(); dog.place(0, 0, Math.PI); go(dog, .5, still); dog.gaze = new T.Vector3(side * 3, .1, 1); const slip = go(dog, 3, still);
    const off = Math.atan2(dog.gaze.x, dog.gaze.z) - dog.yaw; assert.ok(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < .5, 'it faces the place'); assert.ok(Math.hypot(dog.at.x, dog.at.z) < .01, 'it stays there'); assert.ok(slip < 4, `a paw slid ${slip.toFixed(2)} mm`);
  }
});

test('a front paw scrapes three times from the outside in, reaches the ball and comes back', () => {
  const dog = fresh(); dog.place(0, 0, Math.PI); go(dog, .5, still); const ball = new T.Vector3(.01, land.height(.01, -.225) + .037, -.225); dog.gaze = ball; dog.tap(ball);
  let taps = 0, near = 9, wide = 0, side = 0; const across = () => { const p = dog.dog.bones[dog.legs.find(l => l.front && l.side === Math.sign(-dog.inward.x * Math.cos(dog.yaw) + dog.inward.y * Math.sin(dog.yaw))).toe].getWorldPosition(new T.Vector3()); return -(p.x - ball.x) * dog.inward.x - (p.z - ball.z) * dog.inward.y; }; for (let i = 0; i < 120; i++) { dog.update(1 / 60, still); wide = Math.max(wide, across()); if (dog.tapped) { taps++; side = Math.max(side, across()); for (const l of dog.legs) if (l.front) near = Math.min(near, dog.dog.bones[l.toe].getWorldPosition(new T.Vector3()).distanceTo(ball)); } assert.ok(Math.max(...dog.legs.map(l => l.stretch)) < .012, 'no leg is pulled long'); }
  assert.equal(taps, 3); assert.ok(wide > .065 && side < wide - .015 && side > .02, `from ${wide.toFixed(3)} to ${side.toFixed(3)} m beside the ball`); assert.ok(near < .065, `the paw stays ${near.toFixed(3)} m away`); assert.ok(Math.max(...dog.probe().map(p => Math.abs(p.low))) < .012, 'all paws stand again');
});

test('a thrown ball lands where it should, comes to rest, and floats', () => {
  const blocks = [{ x: 6, z: 6, r: .3, tall: 9 }]; let splashes = 0; const ball = new Ball(land, { add() {} }, blocks, () => splashes++);
  const fly = (x, z) => { const to = new T.Vector3(x, Math.max(land.height(x, z), land.depth(x, z) > 0 ? POND.level : -99), z); ball.toss(new T.Vector3(0, 1, 2), to); let first = null; for (let i = 0; i < 900 && !ball.calm; i++) { const down = ball.go.y < -1; ball.update(1 / 60, null); if (down && ball.go.y > 0 && !first) first = ball.at.clone(); } assert.ok(ball.calm, 'it comes to rest'); return Math.hypot(first.x - x, first.z - z); };
  assert.ok(fly(1, -5) < .35); assert.ok(ball.at.y > land.height(ball.at.x, ball.at.z)); assert.equal(splashes, 0);
  for (const [x, z] of [[1, -5], [-20, 10], [12, -12], [25, 5]]) { fly(x, z); const was = ball.at.clone(); for (let i = 0; i < 600; i++) ball.update(1 / 60, null); assert.equal(was.distanceTo(ball.at), 0, 'it stays where it came to rest'); }
  fly(POND.x, POND.z); assert.ok(splashes > 0); assert.ok(Math.abs(ball.at.y - POND.level) < .04, 'it floats');
  ball.at.set(6, 0, 12); const way = { x: 0, z: 0 }; ball.way(new T.Vector3(6.05, 0, 5), way); assert.ok(Math.abs(way.x) > .2, 'it runs round a tree');
});

test('swims in the pond and does not lie down there', () => {
  assert.ok(land.depth(POND.x, POND.z) > .2, 'the middle is deep'); assert.ok(land.depth(0, 2) <= 0, 'the meadow is dry');
  const dog = fresh(); dog.place(-7.6, -1.9, Math.PI); go(dog, 3.3, towards(Math.PI)); assert.ok(dog.swim > .9 && dog.soak > .9);
  assert.ok(Math.abs(dog.at.y + .205 - POND.level) < .03, 'the back is at the surface'); go(dog, 1, { ...still, lie: true }); assert.equal(dog.rest, 0);
});
