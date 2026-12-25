// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import {edgeSamples, samplesFor, smoothEdges, warm} from '../runtime/quality.ts';

const device = (counts, hdr = true) => ({
  extensions: {has: name => hdr && name === 'EXT_color_buffer_float'},
  getContext: () => ({RENDERBUFFER: 'rb', RGBA16F: 'half', RGBA8: 'byte', SAMPLES: 's',
    getInternalformatParameter: (_, format) => Int32Array.from(counts[format] ?? [])}),
});

test('uses four samples on a wide screen and none on a phone', () => {
  const gpu = device({half: [8, 4, 2]});
  assert.equal(edgeSamples(gpu, 1280), 4);
  assert.equal(edgeSamples(gpu, 390), 0);
});

test('asks about the buffer format the device really uses', () => {
  assert.equal(edgeSamples(device({half: [], byte: [4]}), 1280), 0);
  assert.equal(edgeSamples(device({half: [], byte: [4]}, false), 1280), 4);
  assert.equal(edgeSamples(device({half: [2]}), 1280), 2);
});

test('counts the samples of one format, whatever the screen', () => {
  const gpu = device({half: [8, 4, 2], byte: [2]}, false);
  assert.deepEqual([samplesFor(gpu, 'RGBA16F'), samplesFor(gpu, 'RGBA8')], [4, 2]);
  assert.equal(samplesFor(device({}), 'RGBA16F'), 0);
  assert.equal(samplesFor({getContext: () => ({})}, 'RGBA16F'), 0);
});

test('draws every frame into the smoothed buffer, even after an odd number of swaps', () => {
  const plain = {samples: 0}, scene = {samples: 0}, drawn = [];
  const composer = {renderTarget1: plain, renderTarget2: scene, readBuffer: scene, writeBuffer: plain,
    render(delta) {
      drawn.push([this.readBuffer, delta]);
      [this.readBuffer, this.writeBuffer] = [this.writeBuffer, this.readBuffer];
    }};
  smoothEdges(composer, 4);
  composer.render(.1);
  composer.render(.2);
  assert.deepEqual(drawn.map(([buffer]) => buffer === scene), [true, true]);
  assert.deepEqual(drawn.map(([, delta]) => delta), [.1, .2]);
  assert.deepEqual([scene.samples, plain.samples], [4, 0]);
});

test('leaves the composer alone when the device cannot smooth', () => {
  const render = () => {}, composer = {renderTarget1: {}, renderTarget2: {}, render};
  smoothEdges(composer, 0);
  assert.equal(composer.render, render);
});

function stage({needsUpdate = false, pending = 0, fail = false} = {}) {
  const log = [];
  let target = 'screen';
  const gl = {SYNC_GPU_COMMANDS_COMPLETE: 1, SYNC_STATUS: 2, SIGNALED: 3, isContextLost: () => false, flush() {},
    fenceSync: () => (log.push('fence'), {}), deleteSync() {},
    getSyncParameter: () => pending-- > 0 ? 0 : 3};
  const program = name => ({getUniforms: () => log.push('ask ' + name), getAttributes() {}});
  const renderer = {
    shadowMap: {needsUpdate}, info: {programs: [program('a'), program('b')]}, getContext: () => gl,
    getRenderTarget: () => target, setRenderTarget: next => { target = next; },
    compileAsync: async () => { log.push('compile ' + target); if (fail) throw new Error('no shaders'); },
    render: () => { log.push('draw ' + target + (renderer.shadowMap.needsUpdate ? ' with shadows' : '')); },
  };
  return {renderer, log, target: () => target};
}

test('prepares for the buffer the scene is drawn into, then restores the renderer', async () => {
  const {renderer, log, target} = stage({pending: 2});
  await warm(renderer, 'scene', 'camera', 'buffer');
  // Every program answers before the first draw keeps the GPU busy.
  assert.deepEqual(log, ['compile buffer', 'ask a', 'ask b', 'draw buffer with shadows', 'fence']);
  assert.equal(target(), 'screen');
  assert.equal(renderer.shadowMap.needsUpdate, false);
});

test('keeps a requested shadow update for the first real frame', async () => {
  const {renderer} = stage({needsUpdate: true});
  await warm(renderer, 'scene', 'camera');
  assert.equal(renderer.shadowMap.needsUpdate, true);
});

test('restores the renderer when compilation fails', async () => {
  const {renderer, target} = stage({fail: true});
  await assert.rejects(warm(renderer, 'scene', 'camera', 'buffer'), /no shaders/);
  assert.equal(target(), 'screen');
});
