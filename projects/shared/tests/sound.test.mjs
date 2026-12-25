// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSound} from '../runtime/sound.ts';

// A stand-in audio device. It records what the module asks for and plays nothing.
function param(value = 0) {
  return {value, targets: [], events: [], setTargetAtTime(v) { this.targets.push(v); this.value = v; }, setValueAtTime(...event) { this.events.push(event); }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}};
}
function node() {
  const params = Object.fromEntries(['gain', 'frequency', 'Q', 'pan', 'threshold', 'knee', 'ratio', 'attack', 'release'].map(name => [name, param(name === 'gain' ? 1 : 0)]));
  return {...params, connect: next => next, start(at = 0) { this.started = at; }, stop() {}};
}
function setup(t, {resume = async () => {}, missing = false, ...options} = {}, compose) {
  t.mock.timers.enable({apis: ['setTimeout', 'setInterval']});
  const page = new EventTarget(), contexts = [], frames = [];
  let clock = 0;
  Object.assign(page, {hidden: false});
  class Device {
    constructor() { contexts.push(this); this.state = 'suspended'; this.sampleRate = 800; this.currentTime = 0; this.nodes = []; }
    make() { const made = node(); this.nodes.push(made); return made; }
    async resume() { await resume(); this.state = 'running'; }
    async suspend() { this.state = 'suspended'; }
    createBuffer(channels, length) { const data = new Float32Array(length); return {duration: length / this.sampleRate, getChannelData: () => data}; }
  }
  for (const name of ['Gain', 'BiquadFilter', 'BufferSource', 'Oscillator', 'StereoPanner', 'DynamicsCompressor', 'Convolver'])
    Device.prototype['create' + name] = function() { return this.make(); };
  const saved = ['document', 'window', 'AudioContext'].map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  Object.defineProperties(globalThis, {
    document: {value: page, configurable: true},
    window: {value: Object.assign(new EventTarget(), {setInterval: (...a) => setInterval(...a), setTimeout: (...a) => setTimeout(...a)}), configurable: true},
    AudioContext: {value: missing ? undefined : Device, configurable: true},
  });
  t.mock.method(performance, 'now', () => clock);
  t.after(() => { for (const [name, before] of saved) before ? Object.defineProperty(globalThis, name, before) : delete globalThis[name]; });
  const button = Object.assign(new EventTarget(), {title: '', pressed: '', setAttribute(name, value) { if (name === 'aria-pressed') this.pressed = value; }});
  let wind;
  const sound = createSound(button, compose ?? (mixer => {
    wind = mixer.noise({hz: 400});
    return (now, before, seconds) => { frames.push({now, before, seconds}); wind.level(now.wind); };
  }), options);
  const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
  return {sound, button, page, contexts, frames, settle, pass(ms) { clock += ms; t.mock.timers.tick(ms); },
    async press() { button.dispatchEvent(new Event('click')); await settle(); }};
}

test('a work stays silent and reads nothing until its button is pressed', async t => {
  const {sound, button, contexts, press, frames} = setup(t);
  sound.update(true, () => assert.fail('A silent work read its scene'));
  assert.equal(button.pressed, 'false'); assert.equal(contexts.length, 0);
  await press();
  assert.equal(button.pressed, 'true'); assert.equal(contexts.length, 1); assert.equal(contexts[0].state, 'running');
  sound.update(true, () => ({wind: .2})); assert.equal(frames.length, 1);
});
test('turning sound on never replays what the visitor missed', async t => {
  const {sound, press, frames, pass} = setup(t);
  await press();
  sound.update(true, () => ({wind: .1, hits: 9})); pass(16); sound.update(true, () => ({wind: .1, hits: 10}));
  assert.deepEqual(frames.map(f => [f.before.hits, f.now.hits]), [[9, 9], [9, 10]]);
  assert.equal(frames[0].seconds, 0); assert.equal(frames[1].seconds, .016);
  // The same holds after a pause.
  sound.update(false, () => assert.fail('A paused work read its scene'));
  sound.update(true, () => ({wind: .1, hits: 14}));
  assert.equal(frames.at(-1).before.hits, 14);
});
test('a hidden page rests the device and wakes it again only if sound is still on', async t => {
  const {press, page, contexts, settle, pass} = setup(t);
  await press();
  page.hidden = true; page.dispatchEvent(new Event('visibilitychange')); pass(300); await settle();
  assert.equal(contexts[0].state, 'suspended');
  page.hidden = false; page.dispatchEvent(new Event('visibilitychange')); await settle();
  assert.equal(contexts[0].state, 'running');
  await press(); pass(300); await settle();
  page.dispatchEvent(new Event('visibilitychange')); await settle();
  assert.equal(contexts[0].state, 'suspended'); assert.equal(contexts.length, 1);
});
test('changes that overlap while the device wakes leave nothing running once the sound is off', async t => {
  const waking = [], {sound, press, page, contexts, settle, pass} = setup(t, {resume: () => new Promise(done => waking.push(done))});
  await press(); page.dispatchEvent(new Event('visibilitychange')); await settle();
  assert.equal(waking.length, 2);
  for (const done of waking) done();
  await settle(); await settle();
  sound.update(true, () => ({wind: .1})); await press();
  const asked = () => contexts[0].nodes.reduce((sum, {gain}) => sum + gain.targets.length, 0), before = asked();
  pass(60000); await settle();
  assert.equal(asked(), before);
});
test('layers fade when a paused scene stops drawing', async t => {
  const {sound, press, contexts, pass} = setup(t);
  await press();
  sound.update(true, () => ({wind: .3}));
  const layers = () => contexts[0].nodes.filter(n => n.gain.targets.length).map(n => n.gain.value);
  assert.ok(layers().includes(1)); pass(2000); assert.ok(!layers().includes(1));
});
test('a long hit stops with its scene and rings on when the scene plays again', async t => {
  let mixer;
  const {sound, press, contexts, settle, pass} = setup(t, {}, made => { mixer = made; return () => {}; });
  const play = async () => { sound.update(true, () => ({})); await settle(); };
  await press(); await play();
  mixer.strike({hz: 110, level: .5, length: 11});
  const [device] = contexts, out = () => device.nodes[0].gain.value;
  assert.equal(out(), .8);
  // Some works keep drawing while they are paused.
  sound.update(false, () => ({})); pass(100); sound.update(false, () => ({})); pass(200); await settle();
  assert.equal(out(), 0); assert.equal(device.state, 'suspended');
  await play(); assert.equal(device.state, 'running'); assert.equal(out(), .8);
  // Others stop drawing.
  pass(2000); pass(300); await settle(); assert.equal(device.state, 'suspended');
  await play(); assert.equal(device.state, 'running');
  // Turned off while paused, it stays off.
  sound.update(false, () => ({})); await press(); pass(300); await settle(); await play();
  assert.equal(device.state, 'suspended');
});
test('a browser without audio returns the button to off and says why', async t => {
  const warn = t.mock.method(console, 'warn', () => {});
  const {button, press} = setup(t, {missing: true});
  await press();
  assert.equal(button.pressed, 'false'); assert.match(button.title, /unavailable/); assert.equal(warn.mock.callCount(), 1);
});
test('a device that refuses to start returns the button to off', async t => {
  t.mock.method(console, 'warn', () => {});
  const {button, press} = setup(t, {resume: async () => { throw new Error('Busy'); }});
  await press();
  assert.equal(button.pressed, 'false');
});
test('a hit starts silent at the same instant as its source, even if the clock moves on', async t => {
  let mixer;
  const {contexts, press} = setup(t, {}, made => { mixer = made; return () => {}; });
  await press();
  const context = contexts[0], first = context.nodes.length;
  let clock = 4;
  Object.defineProperty(context, 'currentTime', {get: () => clock += .003});
  for (const hit of [() => mixer.strike({hz: 440, level: .2, length: .1}), () => mixer.burst({hz: 900, level: .2, length: .1, delay: .5})]) {
    const from = context.nodes.length;
    hit();
    const nodes = context.nodes.slice(from), source = nodes.find(n => n.started !== undefined), gain = nodes.find(n => n.gain.events.length);
    assert.deepEqual(gain.gain.events[0], [0, source.started]);
    // A gain is fully open until its first event.
    assert.equal(gain.gain.value, 0);
  }
  assert.ok(context.nodes.length > first);
});
test('a work that draws on demand hears the first change after a rest', async t => {
  const {sound, press, frames, pass, contexts, page, settle} = setup(t, {onDemand: true});
  let lid = 0;
  const frame = () => sound.update(true, () => ({wind: 0, lid}));
  // It drew before the speaker was pressed, and again long after.
  frame(); await press();
  pass(9000); lid = 1; frame();
  assert.deepEqual([frames.at(-1).before.lid, frames.at(-1).now.lid], [0, 1]);
  assert.ok(frames.at(-1).seconds <= .1);
  pass(9000); lid = 2; frame();
  assert.deepEqual([frames.at(-1).before.lid, frames.at(-1).now.lid], [1, 2]);
  // A change made behind an open guide shows, and sounds, once the guide closes.
  page.hidden = true; page.dispatchEvent(new Event('visibilitychange')); pass(300); await settle();
  lid = 3; page.hidden = false; page.dispatchEvent(new Event('visibilitychange')); await settle(); frame();
  assert.deepEqual([frames.at(-1).before.lid, frames.at(-1).now.lid], [2, 3]);
  // What happened while the sound was off stays unheard.
  await press(); lid = 7; frame(); await press(); frame();
  assert.equal(frames.at(-1).before.lid, 7); assert.equal(contexts.length, 1);
});
