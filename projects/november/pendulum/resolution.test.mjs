// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderRatio, resolutionController } from '../public/pendulum-runtime/resolution.js';

test('Pendulum limits pixel load during baking and on large displays', () => {
  for (const [w, h, dpr] of [[390, 844, 3], [1280, 800, 2], [3840, 2160, 1]]) {
    const pixels = (mode, baking = false) => w*h*renderRatio(w, h, dpr, 10, mode, baking, 1)**2;
    assert.ok(pixels('auto', true) <= 960001);
    assert.ok(pixels('auto') <= 1750001);
    assert.ok(pixels('fast') <= 900001);
    assert.equal(pixels('native'), w*h*dpr*dpr);
  }
  assert.equal(renderRatio(1280, 800, 2, 1.5, 'native', true, .6), 1.5);
});

test('Pendulum ignores a spike, reduces sustained load and recovers gradually', () => {
  const controller = resolutionController();
  const simulate = (count, ms) => {
    for (let i = 0; i < count; i++) controller.sample(ms);
  };
  simulate(16, 16.7);
  controller.sample(500);
  simulate(40, 16.7);
  assert.equal(controller.scale, 1);
  simulate(150, 42);
  assert.equal(controller.scale, .55);
  simulate(240, 16.7);
  assert.equal(controller.scale, .55);
  simulate(140, 16.7);
  assert.ok(controller.scale > .55 && controller.scale < .65);
  controller.reset(true);
  assert.equal(controller.scale, 1);
});

test('Default lighting matches the packed records and rejects stale geometry', async () => {
  const { readFile } = await import('node:fs/promises');
  const { gunzipSync } = await import('node:zlib');
  const { unpackLight } = await import('../public/pendulum-runtime/light-cache.js');
  const bytes = gunzipSync(await readFile(new URL('../public/pendulum-runtime/nave-light.bin', import.meta.url)));
  const count = 1235998, key = 3936493015;
  assert.equal(unpackLight(bytes, count, key + 1), null);
  assert.equal(unpackLight(bytes.subarray(0, -1), count, key), null);
  const light = unpackLight(bytes, count, key);
  assert.equal(light.length, count * 4);
  assert.ok(light.some(value => value > 200));
});

test('Light export preserves bright and dim colours and leaves custom bakes live', async () => {
  const { exportLight, unpackLight, loadLight } = await import('../public/pendulum-runtime/light-cache.js');
  const values = [0, .01, .3, 0, 400, 2, 150, 0, 1, 220, 2, 0];
  const packed = await exportLight({ stats: { key: 42 }, readLight: () => values });
  const bytes = await new Response(packed.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const result = unpackLight(new Uint8Array(bytes), 3, 42);
  values.forEach((v, i) => assert.ok(Math.abs(result[i] - v) <= .016 * (v + .25)));
  for (const query of ['lod=1', 'edge=4', 'iterations=0', 'points=2', 'smooth=0', 'view=light', 'bake=live']) {
    assert.equal(await loadLight(new URLSearchParams(query)), null);
  }
});
