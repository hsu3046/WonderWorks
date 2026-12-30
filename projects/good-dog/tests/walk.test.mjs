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
const { Noise } = await vite.ssrLoadModule('/src/env.ts'), { Land, POND } = await vite.ssrLoadModule('/src/land.ts'), { Motion } = await vite.ssrLoadModule('/src/motion.ts');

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
  go(dog, 2, towards(0)); assert.equal(dog.rest, 0);
});

test('swims in the pond and does not lie down there', () => {
  assert.ok(land.depth(POND.x, POND.z) > .2, 'the middle is deep'); assert.ok(land.depth(0, 2) <= 0, 'the meadow is dry');
  const dog = fresh(); dog.place(-7.6, -1.9, Math.PI); go(dog, 3.3, towards(Math.PI)); assert.ok(dog.swim > .9 && dog.soak > .9);
  assert.ok(Math.abs(dog.at.y + .205 - POND.level) < .03, 'the back is at the surface'); go(dog, 1, { ...still, lie: true }); assert.equal(dog.rest, 0);
});
