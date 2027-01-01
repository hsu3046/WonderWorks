// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCue, createSound, createTrack, workOutput} from '../runtime/sound.ts';

// A stand-in audio device. It records what the module asks for and plays nothing.
function param(value = 0) {
  return {value, targets: [], events: [], curves: [], setValueCurveAtTime(...curve) { this.curves.push(curve); },
    setTargetAtTime(v) { this.targets.push(v); this.value = v; }, setValueAtTime(...event) { this.events.push(event); }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}};
}
function node() {
  const params = Object.fromEntries(['gain', 'frequency', 'Q', 'pan', 'threshold', 'knee', 'ratio', 'attack', 'release', 'playbackRate'].map(name => [name, param(name === 'gain' || name === 'playbackRate' ? 1 : 0)]));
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

test('studio cues play once per action, even after long rests, without replaying muted actions', async t => {
  const {page, contexts, settle, pass} = setup(t);
  const button = Object.assign(new EventTarget(), {setAttribute(name, value) { this[name] = value; }});
  page.createElement = () => button;
  page.body = {dataset: {wwWork: 'foil'}, append(el) { assert.equal(el, button); }};
  const played = [];
  const cue = createCue('#save', (mix, opening) => {
    played.push(opening);
    mix.burst({hz: 1400, length: .16, level: .2});
  });
  const toggle = async () => { button.dispatchEvent(new Event('click')); await settle(); };
  assert.equal(button.hidden, true);
  cue(false);
  assert.equal(contexts.length, 0);
  await toggle();
  cue(true);
  pass(5000);
  cue(false);
  await toggle();
  cue(true);
  pass(1000);
  await toggle();
  assert.deepEqual(played, [true, false]);
  cue(false);
  assert.deepEqual(played, [true, false, false]);
  assert.equal(contexts.length, 1);
});

test('gallery level starts at the saved volume, fades to silence and detaches on disposal', t => {
  const {page} = setup(t);
  const slider = Object.assign(new EventTarget(), {valueAsNumber: 38});
  const destination = {};
  const ramps = [];
  const gain = {value: 1, cancelScheduledValues() {}, setValueAtTime() {},
    linearRampToValueAtTime(level, time) { ramps.push([level, time]); }};
  const ctx = {destination, currentTime: 1, createGain: () => ({
    gain, connect(output) { assert.equal(output, destination); },
  })};
  page.getElementById = () => null;
  assert.equal(workOutput(ctx), destination);
  page.getElementById = id => id === 'ww-volume' ? slider : null;
  const controller = new AbortController();
  assert.equal(workOutput(ctx, controller.signal).gain.value, .38);
  slider.valueAsNumber = 0;
  slider.dispatchEvent(new Event('input'));
  controller.abort();
  slider.valueAsNumber = 100;
  slider.dispatchEvent(new Event('input'));
  assert.deepEqual(ramps, [[0, 1.025]]);
});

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

/** A device whose clock the test turns, with a recording that arrives when the test says so. */
function recording(t, {status = 200} = {}) {
  const sources = [], context = {currentTime: 10, decodeAudioData: async () => ({duration: 100})};
  const make = extra => ({...node(), disconnect() {}, ...extra});
  Object.assign(context, {createGain: () => make(), createBiquadFilter: () => make(), createBufferSource() {
    const made = make({stops: [], start(at, from) { this.started = at; this.from = from; }, stop(at) { this.stops.push(at); }});
    sources.push(made);
    return made;
  }});
  let arrive;
  t.mock.method(globalThis, 'fetch', () => new Promise(done => { arrive = () => done({ok: status === 200, status, statusText: '', arrayBuffer: async () => new ArrayBuffer(8)}); }));
  const track = createTrack(context, node(), 'theme.mp3');
  return {track, context, sources, async arrive() { arrive(); for (let i = 0; i < 9; i++) await Promise.resolve(); }};
}
const calm = {from: 0, loop: [2, 10]}, storm = {from: 10, loop: [14, 30]};
test('music that is still loading starts with the part the scene has reached by then', async t => {
  const {track, sources, arrive} = recording(t);
  track.play(calm); track.play(storm);
  assert.equal(sources.length, 0);
  await arrive();
  assert.equal(sources.length, 1);
  assert.deepEqual([sources[0].started, sources[0].from, sources[0].loop, sources[0].loopStart, sources[0].loopEnd], [10, 10, true, 14, 30]);
  track.play(storm);
  assert.equal(sources.length, 1, 'Asking again restarted the music');
});
test('a change of music waits for the bar line, or lets the old part leave first', async t => {
  const {track, context, sources, arrive} = recording(t);
  track.play(calm); await arrive();
  context.currentTime = 15;
  track.play(storm, {bar: 2});
  assert.equal(sources[1].started, 16); assert.ok(sources[0].stops[0] > 16 && sources[0].stops[0] < 16.1);
  // The calm part returns before the storm began, so the storm is never heard.
  track.play(calm, {bar: 2});
  assert.deepEqual(sources[1].stops, [15]); assert.equal(sources[2].started, 16);
  context.currentTime = 20;
  track.play(storm, {fade: 3, delay: 2});
  assert.equal(sources[3].started, 22); assert.ok(Math.abs(sources[2].stops[0] - 23.02) < 1e-9);
});
/** A mixer on a device that keeps the sources it makes, with recordings that arrive or fail. */
async function recorded(t, {status = 200} = {}, use) {
  t.mock.method(globalThis, 'fetch', async url => ({ok: status === 200, status, statusText: '', arrayBuffer: async () => url}));
  let mixer;
  const {contexts, press, settle} = setup(t, {room: 1}, made => { mixer = made; return () => {}; });
  globalThis.AudioContext.prototype.decodeAudioData = async bytes => ({name: bytes, duration: 100});
  await press();
  const made = use(mixer), from = contexts[0].nodes.length;
  return {made, context: contexts[0], loaded: async () => { await settle(); await settle(); }, played: () => contexts[0].nodes.slice(from).filter(n => n.started !== undefined), nodes: contexts[0].nodes};
}
test('a shuffled playlist crossfades once per song on the audio clock, including between rounds', async t => {
  const urls = ['a', 'b', 'c', 'd'];
  const {made, context, loaded, played, nodes} = await recorded(t, {}, mixer => mixer.playlist(urls));
  made.play();
  await loaded();
  context.currentTime = 89;
  made.play();
  await loaded();
  assert.equal(played().length, 1);
  for (let i = 0; i < 11; i++) {
    context.currentTime = 90 + 96 * i;
    made.play();
    made.play();
    await loaded();
  }
  const songs = played().map(n => n.buffer.name);
  assert.equal(songs.length, 12);
  for (let i = 0; i < songs.length; i += 4) assert.deepEqual(songs.slice(i, i + 4).sort(), urls);
  assert.ok(songs.every((name, i) => name !== songs[i - 1]));
  const curves = nodes.flatMap(n => n.gain.curves);
  for (let i = 1; i < songs.length; i++) {
    const start = i * 96;
    assert.equal(played()[i].started, start);
    const pair = curves.filter(([, at, duration]) => at === start && duration === 4);
    assert.equal(pair.length, 2);
    const [[out], [into]] = pair;
    assert.deepEqual([out[0], out.at(-1), into[0], into.at(-1)], [1, 0, 0, 1]);
    assert.ok(out.every((v, j) => Math.abs(v ** 2 + into[j] ** 2 - 1) < 1e-6));
  }
});
test('a playlist skips unavailable recordings and stops fetching when none remain', async t => {
  const warned = t.mock.method(console, 'warn', () => {});
  const {made, loaded, played} = await recorded(t, {status: 404}, mixer => mixer.playlist(['a', 'b']));
  for (let i = 0; i < 6; i++) { made.play(); await loaded(); }
  assert.equal(warned.mock.callCount(), 2);
  assert.equal(played().length, 0);
});
test('a recorded loop is ready once it has loaded, and repeats at the length it was given', async t => {
  const {made, loaded, nodes} = await recorded(t, {}, mixer => mixer.loop('wheels.m4a', 6.5));
  assert.equal(made.ready, false);
  await loaded();
  assert.equal(made.ready, true);
  const [source] = nodes.filter(n => n.loopEnd);
  assert.deepEqual([source.loop, source.loopEnd, source.buffer.name], [true, 6.5, 'wheels.m4a']);
  made.level(.4); made.speed(1.1);
  assert.equal(source.playbackRate.value, 1.1);
});
test('takes stand aside until they have loaded, and never repeat one twice in a row', async t => {
  const {made, loaded, played} = await recorded(t, {}, mixer => mixer.takes('a.m4a', 'b.m4a', 'c.m4a'));
  assert.equal(made({level: .5}), false);
  await loaded();
  for (let i = 0; i < 40; i++) assert.equal(made({level: .5, echo: .3, delay: .1}), true);
  const names = played().map(n => n.buffer.name);
  assert.equal(names.length, 40); assert.equal(new Set(names).size, 3);
  assert.ok(names.every((name, i) => name !== names[i - 1]));
  assert.ok(played().every(n => n.started === .1 && Math.abs(n.playbackRate.value - 1) <= .03));
});
test('a recording that cannot be loaded leaves the work to the sounds made in code', async t => {
  const warned = t.mock.method(console, 'warn', () => {}), {made: [loop, take], loaded} = await recorded(t, {status: 404}, mixer => [mixer.loop('x.m4a', 1), mixer.takes('y.m4a')]);
  await loaded();
  assert.equal(loop.ready, false); assert.equal(take({level: 1}), false); assert.equal(warned.mock.callCount(), 2);
});
test('a work goes on without music that cannot be loaded', async t => {
  const warned = t.mock.method(console, 'warn', () => {}), {track, sources, arrive} = recording(t, {status: 404});
  track.play(calm); await arrive();
  track.play(storm); track.level(.4);
  assert.equal(sources.length, 0); assert.equal(warned.mock.callCount(), 1);
});
