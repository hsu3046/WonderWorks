// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { defaultState } from '../src/state.ts';
import { weddingTemplates } from '../src/templates.ts';
import { hand, moved, turned, turnRate } from '../src/turn.ts';

// Execute the actual handlers with small host doubles; no GPU or browser needed.
function compiled(name) {
  return stripTypeScriptTypes(readFileSync(new URL(`../src/${name}.ts`, import.meta.url), 'utf8'), { mode: 'transform' });
}
const renderer = compiled('renderer');
const handlers = 'turned, turnRate, hand, performance';
function handler(name, next) {
  const body = renderer.slice(renderer.indexOf(`    ${name} = `) + name.length + 7, renderer.indexOf(`    ${next} = `));
  return new Function(handlers, `return (${body.trim().replace(/;$/, '')});`);
}
const down = handler('down', 'move'), move = handler('move', 'up'), up = handler('up', 'cancel');
let now = 0;
const bind = (make, host) => make.call(host, turned, turnRate, hand, { now: () => now });
function stage(captured = new Set()) {
  const host = { gestures: new Set(), pointer: null, hit: e => e.hit ?? true, cardWidth: () => 600, invalidate() {}, reduced: { matches: false },
    host: { setPointerCapture: id => captured.add(id), hasPointerCapture: id => captured.has(id), releasePointerCapture: id => captured.delete(id) },
    motion: { pose: { yaw: 0, lean: 0 }, speed: { yaw: 0, lean: 0 } }, goal: null, opened: false, toggles: 0, setOpen(next) { this.opened = next; this.toggles++; } };
  const send = (handle, x, y, time, more = {}) => { now = time; handle({ pointerId: 1, button: 0, pointerType: 'mouse', clientX: x, clientY: y, timeStamp: time, ...more }); };
  const [d, m, u] = [down, move, up].map(make => bind(make, host));
  return { host, down: (...a) => send(d, ...a), move: (...a) => send(m, ...a), up: (...a) => send(u, ...a) };
}

test('a touch released outside does not poison the next card gesture', () => {
  const captured = new Set(), card = stage(captured);
  card.down(0, 0, 0, { pointerId: 1, hit: false }); card.up(900, 900, 40, { pointerId: 1 });
  assert.equal(card.host.gestures.size, 0);
  assert.equal(captured.size, 0);
  card.down(4, 5, 100, { pointerId: 2 });
  assert.equal(card.host.pointer.id, 2);
  card.down(8, 9, 120, { pointerId: 3 });
  assert.equal(card.host.pointer, null);
  assert.deepEqual([...captured], [2, 3]);
});

test('a drag that starts beside the card turns it, but only a tap on the card opens it', () => {
  const card = stage();
  card.down(0, 0, 0, { hit: false }); card.up(0, 0, 50);
  assert.equal(card.host.toggles, 0);
  card.down(0, 0, 100, { hit: false }); card.move(10, 0, 116); card.move(110, 0, 132);
  assert.ok(Math.abs(card.host.goal.yaw - (110 - 6) * turnRate(600)) < 1e-9);
  card.up(110, 0, 400);
  assert.equal(card.host.toggles, 0);
  card.down(0, 0, 500); card.up(1, 1, 560);
  assert.equal(card.host.toggles, 1);
});

test('a flick keeps turning, a drag that is held still does not, and a press catches the card', () => {
  const card = stage(), host = card.host;
  const run = ms => { for (let t = 0; t < ms; t += 16) host.motion = moved(host.motion, host.goal, hand, .016); };
  const drag = () => { card.down(0, 0, 0); for (let i = 1; i <= 10; i++) { card.move(i * 12, 0, i * 16); run(16); } };
  drag(); run(400); card.up(120, 0, 560); const held = host.motion.pose.yaw; run(2000);
  assert.ok(Math.abs(host.motion.pose.yaw - held) < .01, 'stays where it was held');
  drag(); card.up(120, 0, 162); assert.equal(host.goal, null); const let_go = host.motion.pose.yaw; run(3000);
  assert.ok(host.motion.pose.yaw - let_go > .7, `${host.motion.pose.yaw - let_go}`);
  drag(); card.up(120, 0, 162); run(100); card.down(0, 0, 300);
  assert.equal(host.goal, host.motion.pose); const caught = host.goal.yaw; run(600);
  assert.ok(Math.abs(host.motion.pose.yaw - caught) < .01);
  host.reduced.matches = true; card.move(60, 0, 310); const calm = host.goal; card.up(60, 0, 312);
  assert.equal(host.goal, calm, 'no coasting with reduced motion');
});

test('a touch that starts downwards is left to the page', () => {
  const card = stage();
  card.down(0, 0, 0, { pointerType: 'touch' }); card.move(4, 12, 16, { pointerType: 'touch' }); card.move(90, 14, 32, { pointerType: 'touch' });
  assert.equal(card.host.pointer, null);
  assert.deepEqual(card.host.goal, { yaw: 0, lean: 0 });
});

const main = compiled('main');
const initSource = main.slice(main.indexOf('async function init()'), main.indexOf('void init();'));
function pendingRestore({ hash = '#card=test', kept = null, original = null, ...changes } = {}) {
  let resolve;
  const image = new Promise(done => { resolve = done; });
  const restored = { ...defaultState(), template: 'wedding-celestial', letter: 'Original' };
  const env = { location: { hash }, picture: null, stopped: false, draft: { stop() { env.stopped = true; }, load: () => kept, save() {}, keptPicture: async () => original },
    importImage: async () => 'original photo', generation: 0, artworkRevision: 0, state: defaultState(), source: 'initial',
    decodeCard: () => restored, sync() {}, document: { body: { classList: { add() {} } } }, message() {},
    weddingTemplates: [{ id: 'wedding-celestial', file: 'cover.png' }], templateArtwork: () => image,
    thumbnail() {}, loadImage: async () => ({}), templateUrl: x => x, previewUrl: x => x, stage: {}, renderer: null,
    element: () => ({}), saveButton: {}, errorMessage: e => { throw e; },
    CardRenderer: class { update(state, source) { env.rendered = { letter: state.letter, source }; } }, ...changes };
  const run = new Function('env', `with (env) { return (${initSource})(); }`)(env);
  return { env, resolve, run };
}
test('editing the letter during shared artwork decoding survives restoration', async () => {
  const { env, resolve, run } = pendingRestore();
  assert.equal(env.state.letter, 'Original');
  env.state.letter = 'New words';
  resolve('shared cover'); await run;
  assert.deepEqual(env.rendered, { letter: 'New words', source: 'shared cover' });
});
test('a first visit opens Garden vows, or the drawn sample when the cover cannot load', async () => {
  const visit = async cover => {
    const files = [], { env, run } = pendingRestore({ hash: '', source: 'drawn sample', errorMessage() {},
      weddingTemplates, templateArtwork: async file => { files.push(file); return cover(); } });
    await run; return { env, files };
  };
  const { env, files } = await visit(() => 'garden cover');
  assert.deepEqual(files, ['wedding-garden.png']);
  assert.equal(env.rendered.source, 'garden cover'); assert.equal(env.state.template, 'wedding-garden');
  const { env: failed } = await visit(() => { throw new Error('offline'); });
  assert.equal(failed.rendered.source, 'drawn sample');
  assert.equal(failed.state.template, undefined, 'the settings and the picture must agree');
});
test('a shared card leaves the card being made in this browser alone', async () => {
  const { env, resolve, run } = pendingRestore({ kept: { card: { ...defaultState(), letter: 'Mine' }, picture: null } });
  resolve('shared cover'); await run;
  assert.equal(env.stopped, true);
  assert.equal(env.state.letter, 'Original');
});
test('a card in progress reopens with its original photo, or its link-sized copy without one', async () => {
  const card = { ...defaultState(), template: undefined, letter: 'Mine', image: 'data:image/jpeg;base64,YWJj' };
  for (const original of [new Blob(['photo'], { type: 'image/png' }), null]) {
    const { env, run } = pendingRestore({ hash: '', original, kept: { card, picture: 'photo-1' } });
    Object.assign(env, { loadImage: async () => ({ naturalWidth: 4, naturalHeight: 3 }), canvas: () => 'copy', context: () => ({ drawImage() {} }) });
    await run;
    assert.equal(env.stopped, false);
    assert.deepEqual(env.rendered, { letter: 'Mine', source: original ? 'original photo' : 'copy' });
  }
});
test('a newer picture selection wins over pending shared artwork decoding', async () => {
  const { env, resolve, run } = pendingRestore();
  env.generation++; env.artworkRevision++; env.source = 'new upload'; env.state = { ...env.state, template: undefined, image: 'new image' };
  resolve('old shared cover'); await run;
  assert.equal(env.rendered.source, 'new upload');
  assert.equal(env.state.image, 'new image');
});


test('failed or still-pending replacements retain the successfully restored artwork', async () => {
  const { env, resolve, run } = pendingRestore();
  env.generation++; // A rejected upload or pending template did not commit an image.
  resolve('shared cover'); await run;
  assert.equal(env.rendered.source, 'shared cover');
  assert.equal(env.state.template, 'wedding-celestial');
});

test('an uploaded photo gets a lighter touch of foil, unless the foil was already chosen', async () => {
  const start = main.indexOf('async function acceptPicture('), accept = main.slice(start, main.indexOf("choices('shape-options'", start));
  const upload = async settings => {
    const env = { generation: 0, artworkRevision: 0, picture: null, source: 'cover', state: { ...defaultState(), ...settings }, weddingTemplates,
      importImage: async () => 'photo', shareImage: () => 'data:image/jpeg;base64,YWJj', keepOriginal: async () => {}, file: {}, element: () => ({ setAttribute() {} }),
      message() {}, sync() {}, thumbnail() {}, changed() {}, errorMessage: error => { throw error; } };
    await new Function('env', `with (env) { ${accept} return acceptPicture(new Blob()); }`)(env);
    assert.equal(env.source, 'photo'); assert.equal(env.state.template, undefined);
    return [env.state.mode, env.state.amount];
  };
  assert.deepEqual(await upload({}), [0, 16]);
  assert.deepEqual(await upload({ amount: 30 }), [1, 30]);
  assert.deepEqual(await upload({ mode: 2 }), [2, 50]);
});

// Exercise the real template and swatch callbacks while template decoding is delayed.
test('same-value and away/back selections override pending template presets', async () => {
  const start = main.indexOf("button.addEventListener('click', async ");
  const end = main.indexOf("element('upload').addEventListener", start);
  const handlerSource = main.slice(start, end).trim().replace(/}$/, '');
  const swatchesSource = main.slice(main.indexOf('function swatches('), main.indexOf('function sync('));
  for (const indices of [[0], [1, 0]]) {
    let resolve, pending, select;
    const controls = [];
    const env = { generation: 0, artworkRevision: 0, source: 'old', state: defaultState(),
      settingRevisions: { foil: 0, paper: 0, amount: 0, shape: 0, mode: 0, border: 0 },
      template: { id: 'wedding-garden', name: 'Garden vows', file: 'cover', foil: 2, paper: 1, amount: 24 },
      button: { addEventListener: (_, callback) => { select = callback; } },
      element: () => ({ setAttribute() {}, append(button) { controls.push(button); } }),
      document: { createElement: () => ({ dataset: {}, style: { setProperty() {} }, setAttribute() {}, append() {}, addEventListener(_, fn) { this.click = fn; } }) },
      templateArtwork: () => new Promise(done => { resolve = done; }),
      message() {}, thumbnail() {}, sync() {}, changed() {}, dropOriginal() {}, renderer: null, errorMessage: e => { throw e; } };
    new Function('env', `with(env) { ${handlerSource} ${swatchesSource}; swatches('foil', 'foil', [{name:'Gold',colour:'#000'}, {name:'Silver',colour:'#fff'}]); }`)(env);
    pending = select();
    for (const index of indices) controls[index].click();
    resolve('garden'); await pending;
    assert.equal(env.state.foil, 0);
    assert.equal(env.state.paper, 1, 'untouched settings still receive the preset');
    assert.equal(env.source, 'garden');
  }
});
