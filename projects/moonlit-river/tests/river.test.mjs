// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {CELL, COLUMNS, LENGTH, ROWS, WIDTH, across, behind, fall, ground, half, middle, sandbar, surface} from '../src/land.ts';
import {Matrix4, PerspectiveCamera, Texture, Vector2, Vector4} from 'three';
import {Hand} from '../src/hand.ts';
import {Light} from '../src/light.ts';
import {Picture} from '../src/picture.ts';
import {Skin} from '../src/skin.ts';
import {PLACES, View} from '../src/view.ts';
import {Water} from '../src/water.ts';
import work from '../work.ts';

const ROWS_ACROSS = 224;
const steps = (low, high, by) => Array.from({length: Math.floor((high - low) / by) + 1}, (_, i) => low + i * by);

test('the grid covers the valley with square cells', () => {
  assert.ok(Math.abs(COLUMNS * CELL - LENGTH) < 1e-6);
  assert.ok(Math.abs(ROWS * CELL - WIDTH) < 1e-6);
});
test('the river runs downhill along its whole length', () => {
  // A quiet reach may be level, or a finger's width higher where the water backs up.
  for (const x of steps(-37, 36, 1)) assert.ok(fall(x + 1) < fall(x) + .02, 'climbs at ' + x);
  assert.ok(fall(-37) - fall(37) > 1);
});
test('the channel is deep enough to carry water and its banks keep it in', () => {
  for (const x of steps(-36, 36, 1)) {
    assert.ok(ground(x, middle(x)) < surface(x) - .25, 'too shallow at ' + x);
    assert.ok(ground(x, middle(x) + half(x) + 4) > surface(x) + .5, 'open to the forest at ' + x);
    assert.ok(ground(x, middle(x) - half(x) - behind(x) - 5) > surface(x) + .5, 'open to the near bank at ' + x);
    assert.ok(Math.abs(middle(x)) + half(x) < WIDTH / 2, 'leaves the grid at ' + x);
  }
});
test('the sandbar stands above the water on the near side', () => {
  let dry = 0;
  for (const x of steps(2, 20, 1)) for (const z of steps(-14, -5, .5)) if (sandbar(x, z) > .5) {
    assert.ok(across(x, z) < 0);
    if (ground(x, z) > surface(x)) dry++;
  }
  assert.ok(dry > 60, 'only ' + dry + ' dry places');
});
test('the ground has no cliffs that the mesh would show as steps', () => {
  for (const x of steps(-34, 34, .5)) for (const z of steps(-17, 16, .25))
    assert.ok(Math.abs(ground(x, z + .25) - ground(x, z)) < .62, 'cliff at ' + x + ', ' + z);
});
test('every slider and button the page needs is there, with a name', async () => {
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8'), main = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8');
  for (const [, id] of main.matchAll(/\{id: '(\w+)'/g)) {
    assert.match(page, new RegExp(`<output for="${id}">`));
    assert.match(page, new RegExp(`<input id="${id}" type="range"`));
  }
  for (const id of ['sound', 'pause', 'reset', 'settings-toggle']) assert.match(page, new RegExp(`<button id="${id}" type="button"`));
});
test('the work names its inspiration', () => {
  assert.equal(work.attribution.name, '@sunset_evm');
  assert.equal(new URL(work.attribution.url).protocol, 'https:');
});
test('a viewpoint taken at once shows what travelling there shows', () => {
  // One of them opens wider than the others.
  assert.ok(new Set(Object.values(PLACES).map(place => place.wide)).size > 1);
  for (const place of Object.keys(PLACES)) {
    const jump = new View(() => []), trip = new View(() => []);
    for (const view of [jump, trip]) view.size(1600, 900);
    jump.go(place, true);
    jump.update(0);
    trip.go(place);
    for (let i = 0; i < 900; i++) trip.update(1 / 60);
    assert.ok(Math.abs(jump.camera.fov - trip.camera.fov) < .05, `${place} opens to ${jump.camera.fov} degrees, not ${trip.camera.fov}`);
    assert.ok(jump.camera.position.distanceTo(trip.camera.position) < .05, place);
    const [sharp, moved] = [jump, trip].map(view => view.camera.projectionMatrix.elements[5]);
    assert.ok(Math.abs(sharp - moved) < .005, place + ' keeps an old projection');
  }
});
/** A canvas that only passes events on, in a window of 800 by 600. */
function canvas() {
  Object.assign(globalThis, {innerWidth: 800, innerHeight: 600});
  const target = Object.assign(new EventTarget(), {style: {}, setPointerCapture() {}, getBoundingClientRect: () => ({left: 0, top: 0, width: 800, height: 600})});
  const point = (type, clientX, clientY, pointerId = 1) => target.dispatchEvent(Object.assign(new Event(type), {clientX, clientY, pointerId, button: 0}));
  return {target, point};
}
/** The hand over the middle of the river, with a rock under the pointer or only water. */
function hand(rock) {
  const {target, point} = canvas(), camera = new PerspectiveCamera(42, 800 / 600, .1, 200), settled = [], touches = [];
  camera.position.set(0, 14, middle(0) - 10);
  camera.lookAt(0, 0, middle(0));
  camera.updateMatrixWorld();
  const world = {
    stones: {strike: () => rock ? {rock, far: 12} : null, move(stone, x, z) { Object.assign(stone, {x, z}); return true; }},
    river: {touch(...touch) { touches.push(touch); }},
    settleRocks(done) { settled.push({done, x: rock.x}); },
  };
  const view = {camera, moved: false};
  return {point, settled, touches, view, hand: new Hand(target, world, view, () => true)};
}
test('a rock let go before the next frame settles where it was dropped', () => {
  for (const frames of [0, 1, 3]) {
    const rock = {x: 0, z: middle(0), size: .6}, {point, settled, view, hand: h} = hand(rock);
    point('pointerdown', 400, 300);
    point('pointermove', 430, 300);
    for (let i = 0; i < frames; i++) h.update(1 / 60);
    point('pointermove', 470, 300);
    view.moved = false;
    point('pointerup', 470, 300);
    assert.deepEqual(settled.at(-1), {done: true, x: rock.x}, frames + ' frames');
    assert.ok(view.moved);
    assert.equal(h.knocks, 1);
    const count = settled.length;
    h.update(1 / 60);
    assert.equal(settled.length, count, 'nothing is left to settle');
  }
});
test('a rock that was only touched stays as it was', () => {
  const {point, settled, hand: h} = hand({x: 0, z: middle(0), size: .6});
  point('pointerdown', 400, 300);
  h.update(1 / 60);
  point('pointerup', 400, 300);
  assert.equal(settled.length + h.knocks, 0);
});
test('a tap or a flick between two frames still moves the water', () => {
  for (const flick of [0, 60]) {
    const {point, touches, hand: h} = hand(null);
    point('pointerdown', 400, 300);
    if (flick) point('pointermove', 400 + flick, 300);
    point('pointerup', 400 + flick, 300);
    for (let i = 0; i < 60; i++) h.update(1 / 60);
    const pressed = touches.filter(touch => touch[3] > 0);
    assert.ok(pressed.length > 4 && pressed[0][3] > 2, 'the tap never reached the water');
    assert.equal(pressed.some(touch => Math.hypot(touch[4], touch[5]) > 1), flick > 0, 'only a flick pushes');
    assert.equal(touches.at(-1)[3], 0, 'and then the hand is gone');
    assert.equal(h.sweep, 0);
  }
});
test('the shadow map is as fine as the device takes, and no larger', () => {
  for (const [most, size] of [[16384, 4096], [4096, 4096], [2048, 2048]]) {
    const {image} = new Light(most).uniforms.tShadow.value;
    assert.deepEqual([image.width, image.height], [size, size]);
  }
});
test('the water never draws into the picture it looks through, with or without samples', () => {
  for (const counts of [[8, 4, 2], [2], []]) {
    const own = {tSolid: {value: null}, tDepth: {value: null}, uProject: {value: new Matrix4()}, uUnproject: {value: new Matrix4()}, uScreen: {value: new Vector2()}};
    const gl = {RENDERBUFFER: 'buffer', SAMPLES: 'samples', RGBA16F: 'half', RGBA8: 'byte', getInternalformatParameter: (_, format) => Int32Array.from(format === 'half' ? counts : [4])};
    let target = null, joined = null, shown = null;
    const renderer = {
      getContext: () => gl, clear() {}, setRenderTarget(next) { target = next; },
      render(scene) {
        assert.deepEqual([target.width, target.height], [640, 360]);
        if (target.samples) assert.ok(counts.includes(target.samples), `asks for ${target.samples} samples of [${counts}]`);
        if (scene !== picture.wet) return;
        joined = target;
        if (target.samples) return;
        assert.notEqual(own.tSolid.value, target.texture, 'reads the colours it draws');
        assert.notEqual(own.tDepth.value, target.depthTexture, 'reads the depth it draws');
        assert.ok(scene.children[0].visible && scene.children[0].material.depthWrite, 'the solid things come along');
      },
    };
    const picture = new Picture(renderer, {draw(material, into) { if (!into) shown = material.uniforms.t.value; }}, {own});
    picture.size(640, 360);
    picture.draw(new PerspectiveCamera(), 0);
    assert.equal(shown, joined.texture, 'the finished picture has the water in it');
    picture.dispose();
  }
});
test('foam and short waves run at the same pace on a slow and a fast screen', () => {
  for (const rate of [30, 60, 90, 120, 144]) {
    const drawn = new Map();
    const passes = {draw: (material, target) => { assert.ok(target); drawn.set(material, (drawn.get(material) ?? 0) + 1); }};
    const skin = new Skin(passes, {uniforms: {}, hand: {value: new Vector4()}}, new Texture());
    for (let i = 0; i < rate * 2; i++) skin.update(1 / rate, i / rate);
    const [steps] = drawn.values();
    assert.ok(Math.abs(steps - 120) <= 1, `${steps} steps in two seconds at ${rate} pictures a second`);
    // A picture that comes late must not be followed by a burst that makes the next one late too.
    const before = steps;
    skin.update(2, 4);
    assert.ok([...drawn.values()][0] - before <= 4);
    // Nor may a paused river move.
    const paused = [...drawn.values()][0];
    skin.update(0, 4);
    assert.equal([...drawn.values()][0], paused);
  }
});
test('beyond the solved river the short waves come from inside it, without a jump', () => {
  const {position, probe, twin} = new Water(new Texture(), new Texture(), {}).mesh.geometry.attributes, inside = LENGTH / 2;
  let beyond = 0, repeated = 0;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    assert.ok(Math.abs(twin.getX(i)) < inside && Math.abs(twin.getY(i)) < WIDTH / 2, `reads outside the river at ${x}`);
    if (Math.abs(x) < inside - 2) {
      assert.ok(Math.abs(twin.getX(i) - x) < 1e-4 && Math.abs(twin.getY(i) - position.getZ(i)) < 1e-4);
    } else if (Math.abs(probe.getX(i) - x) > .5) beyond++;
    const next = i + ROWS_ACROSS;
    if (next < position.count && Math.abs(x) > inside + 1 && x * position.getX(next) > 0) {
      const went = Math.abs(twin.getX(next) - twin.getX(i)), far = Math.abs(position.getX(next) - x);
      assert.ok(went <= far + 1e-3, `jumps at ${x}`);
      if (went < far * .5) repeated++;
    }
  }
  assert.ok(beyond > 1000);
  // One column read again and again is what drew rings. Only where the way back begins may two be alike.
  assert.ok(repeated <= ROWS_ACROSS * 2, repeated + ' repeated');
});
