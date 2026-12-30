// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {warm} from '../runtime/quality';
import {bakeSurface, buildCounter} from './counter';
import {departure, step, type Input, type Ride} from './drive';
import {clamp, dice, flour, goal, mix, music as box, route, smooth, spill, stars as places, trace} from './layout';
import {contact} from './glsl';
import {Tracks} from './tracks';
import {Pool} from './pool';
import {Car} from './car';
import {buildProps, lumps} from './props';
import {buildRoom, lampAt, surroundings} from './room';
import {Lens} from './lens';
import {Spray} from './spray';
import {View} from './view';
import {BEAT, LENGTH, listen, music, playBar, pluck, type Heard} from './sound';
import {preferred, words, type Language} from './words';
import './style.css';

const DT = 1 / 120;
const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector<E>(q)!;
const main = $('main'), canvas = $<HTMLCanvasElement>('#scene'), startButton = $<HTMLButtonElement>('#start');
const touch = matchMedia('(hover: none) and (pointer: coarse)').matches, phone = touch && Math.min(innerWidth, innerHeight) < 620;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
type State = 'loading' | 'ready' | 'drive';

let language: Language = preferred();
const say = () => words[language];
function translate() {
  const w = say(), html = document.documentElement;
  html.lang = language; document.title = `${w.title} · Wonderworks`;
  $('#name').textContent = w.name; $('h1').textContent = w.title; $('#line').textContent = w.line; $('#touch-line').textContent = w.touch;
  $('#start span').textContent = main.dataset.state === 'loading' ? w.loading : w.start;
  $('#keys').replaceChildren(...w.keys.map(([key, what]) => { const row = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = key; b.textContent = what; row.append(a, b); return row; }));
  const label = (q: string, text: string) => { const e = $(q); e.setAttribute('aria-label', text); e.title = text; };
  label('#photo', w.photo); label('#help', w.help); label('#language', w.language); label('#gas', w.gas); label('#back', w.back); label('#spring', w.boost); label('#stick', w.steer);
  canvas.setAttribute('aria-label', `${w.title}. ${w.guide}. ${w.keys.map(k => k.join(' ')).join(', ')}`);
  $('#language').textContent = {ko: 'EN', en: '日本', ja: '한국'}[language];
  $('#stay').textContent = w.view; $('#again').textContent = w.again; $('#paused').textContent = w.resume;
  labels();
}
function labels() {
  const w = say(), on = ride.auto;
  $('#auto span').textContent = on ? w.manual : w.auto;
  $('#auto').setAttribute('aria-pressed', String(on)); $('#auto').setAttribute('aria-label', on ? w.manual : w.auto);
  const loud = $('#sound').getAttribute('aria-pressed') === 'true';
  $('#sound').setAttribute('aria-label', loud ? w.mute : w.sound); $('#sound').title = loud ? w.mute : w.sound;
}
let hush = 0;
function message(text: string, seconds = 3.2) {
  const e = $('#message'); e.textContent = text; e.classList.add('on');
  clearTimeout(hush); hush = window.setTimeout(() => e.classList.remove('on'), seconds * 1000);
}

// The scene ------------------------------------------------------------------------------
let ride: Ride = departure(), past = {x: ride.x, y: ride.y, z: ride.z, yaw: ride.yaw};
$('#stars').replaceChildren(...places.map(() => document.createElement('li')));

function build() {
  const renderer = new T.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance', stencil: false});
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NoToneMapping;
  const manager = new T.LoadingManager(), loader = new T.TextureLoader(manager);
  const loaded = new Promise<void>((done, fail) => { manager.onLoad = done; manager.onError = url => fail(new Error('Could not load ' + url)); });
  const scene = new T.Scene(), view = new View(), lens = new Lens(renderer, phone);
  scene.background = new T.Color(0x070504);
  scene.environment = surroundings(renderer);
  scene.environmentIntensity = .50;
  const surface = bakeSurface();
  const tracks = new Tracks(renderer, Math.min(renderer.capabilities.maxTextureSize, phone ? 2048 : 4096));
  const room = buildRoom(phone ? 1536 : 3072), props = buildProps(loader), car = new Car();
  const counter = buildCounter(surface, tracks.target.texture, loader, phone ? .32 : .19);
  const pool = new Pool(renderer, surface, tracks.target.texture, phone ? .34 : .5);
  const spray = new Spray((x, z, power) => pool.ring(x, z, power), (x, z, r) => tracks.spot(x, z, r));
  const env = scene.environment;
  for (const o of [room.group, props.group, car.group]) o.traverse(part => {
    if (!(part instanceof T.Mesh)) return;
    const m = part.material as T.MeshStandardMaterial;
    // Metal shows nothing but its surroundings, so it needs them brighter than the rest.
    if (m.isMeshStandardMaterial && m.metalness > .7) { m.envMap = env; m.envMapIntensity = 1.55; }
  });
  scene.add(lumps(flour, dice(23)), room.group, props.group, counter, pool.mesh, car.group, car.scarf.mesh, spray.group);

  // The lamp lights the whole counter, but its shadows are only drawn sharply where one looks.
  const shadow = room.lamp.shadow, aim = new T.Object3D(), base = Object.getPrototypeOf(Object.getPrototypeOf(shadow)) as T.LightShadow;
  shadow.updateMatrices = light => {
    aim.updateMatrixWorld();
    const eye = shadow.camera as T.PerspectiveCamera, distance = lampAt.distanceTo(aim.position);
    eye.fov = 2 * Math.atan(50 / distance) * 180 / Math.PI; eye.aspect = 1; eye.near = Math.max(8, distance - 95); eye.far = distance + 120;
    eye.updateProjectionMatrix();
    base.updateMatrices.call(shadow, Object.assign(Object.create(light) as T.SpotLight, {target: aim}));
  };
  return {renderer, scene, view, lens, tracks, room, props, car, pool, spray, aim, loaded, counter};
}

let world: ReturnType<typeof build>;
let state: State = 'loading', time = 0, share = 1, home = 1, tuneAt = -1, lid = 0, played = 0, paused = false, ended = false;
const size = new T.Vector2();
function resize() {
  const {renderer, lens} = world, w = main.clientWidth, h = main.clientHeight;
  const most = phone ? 1.25e6 : 2.6e6, ratio = Math.min(devicePixelRatio, 2, Math.sqrt(most / (w * h))) * share;
  renderer.setPixelRatio(1);
  size.set(Math.round(w * ratio), Math.round(h * ratio));
  renderer.setSize(size.x, size.y, false);
  lens.resize(size.x, size.y);
}

// Hands ----------------------------------------------------------------------------------
const keys = new Set<string>(), input: Input = {gas: false, back: false, turn: 0, boost: false}, pedal = {gas: false, back: false, steer: 0};
let boostWanted = false, drag: {id: number; x: number; y: number} | undefined;
const driving = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']);
function takeOver() { if (ride.auto) { ride.auto = false; labels(); } }
function hands(dt: number) {
  const {view} = world, down = (c: string) => Number(keys.has(c));
  input.gas = keys.has('KeyW') || pedal.gas;
  input.back = keys.has('KeyS') || pedal.back;
  const sideways = down('KeyD') - down('KeyA');
  // The thumb gives an angle, keys give a push.
  input.turn = pedal.steer || touch && drag === undefined && !sideways ? clamp((pedal.steer * .56 - ride.steer) * 8, -1, 1) * Number(pedal.steer !== 0) : sideways;
  input.boost = boostWanted; boostWanted = false;
  const x = down('ArrowRight') - down('ArrowLeft'), y = down('ArrowUp') - down('ArrowDown');
  if (x || y) view.turn(x * dt * 1.9, -y * dt * 1.0);
  return !!(x || y || drag);
}
function toggleAuto() {
  if (state !== 'drive') return;
  if (ride.auto) { takeOver(); return; }
  if (Math.hypot(ride.x - goal.x, ride.z - goal.z) < 12 || ride.arrived) restart(false);
  ride.auto = true;
  // Join the road where it is nearest.
  const line = trace(route); let best = Infinity;
  line.forEach(([x, z], i) => { const d = (x - ride.x) ** 2 + (z - ride.z) ** 2; if (d < best) { best = d; ride.mark = i; } });
  labels(); message(touch ? say().liftTouch : say().lift, 3.4);
}
function restart(tell = true) {
  ride = departure(); past = {x: ride.x, y: ride.y, z: ride.z, yaw: ride.yaw};
  world.tracks.wipe(); world.view.reset(); tuneAt = -1; ended = false; $('#end').hidden = true;
  document.querySelectorAll('#stars li').forEach(e => e.classList.remove('got'));
  for (const s of world.props.stars) s.visible = true;
  labels(); if (tell) message(say().guide, 4);
}
let sound: ReturnType<typeof listen>;
function begin() {
  if (state !== 'ready') return;
  state = 'drive'; main.dataset.state = state; canvas.focus({preventScroll: true});
  sound.unlock();
  ride.events.push({kind: 'boost', power: .6, x: ride.x, z: ride.z});
  message(say().guide, 5);
}
function setPaused(value: boolean) { if (state !== 'drive') return; paused = value; $('#paused').hidden = !value; if (value) keys.clear(); }
function photo() {
  if (state !== 'drive') return;
  picture(0);
  canvas.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'small-hours.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000); message(say().saved, 1.8);
  }, 'image/png');
}
function listenToHands() {
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const button = e.target instanceof HTMLButtonElement;
    if (e.code.startsWith('Arrow') || e.code === 'Space' && !button) e.preventDefault();
    if (state === 'ready') { if ((e.code === 'Enter' || e.code === 'Space') && !button) begin(); return; }
    if (state !== 'drive') return;
    if (paused && (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space')) { setPaused(false); return; }
    if (driving.has(e.code)) { takeOver(); if (button) (e.target as HTMLElement).blur(); if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) boostWanted = true; } }
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyC') toggleAuto();
    if (e.code === 'KeyP') photo();
    if (e.code === 'KeyR') restart();
    if (e.code === 'Escape') setPaused(true);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); pedal.gas = pedal.back = false; });
  document.addEventListener('visibilitychange', () => { keys.clear(); if (document.hidden && !ride.auto) setPaused(true); });
  canvas.addEventListener('pointerdown', e => { if (drag) return; drag = {id: e.pointerId, x: e.clientX, y: e.clientY}; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    world.view.turn((e.clientX - drag.x) * .0052, (e.clientY - drag.y) * .0036); drag.x = e.clientX; drag.y = e.clientY;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(type, e => { if (drag?.id === e.pointerId) drag = undefined; });
  const stick = $('#stick'), knob = $('#stick i'); let from: {id: number; x: number} | undefined;
  stick.addEventListener('pointerdown', e => { from = {id: e.pointerId, x: e.clientX}; stick.setPointerCapture(e.pointerId); takeOver(); });
  stick.addEventListener('pointermove', e => { if (from?.id !== e.pointerId) return; const x = clamp((e.clientX - from.x) / 52, -1, 1); pedal.steer = Math.sign(x) * Math.abs(x) ** 1.35; knob.style.setProperty('--x', x * 34 + 'px'); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) stick.addEventListener(type, () => { from = undefined; pedal.steer = 0; knob.style.setProperty('--x', '0'); });
  for (const name of ['gas', 'back'] as const) {
    const b = $('#' + name);
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); pedal[name] = true; b.classList.add('down'); takeOver(); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(type, () => { pedal[name] = false; b.classList.remove('down'); });
  }
  $('#spring').addEventListener('pointerdown', () => { takeOver(); boostWanted = true; });
  startButton.addEventListener('click', begin);
  $('#auto').addEventListener('click', toggleAuto); $('#photo').addEventListener('click', photo);
  $('#help').addEventListener('click', () => message(touch ? say().touch : say().keys.map(k => k.join(' ')).join('  ·  '), 6));
  $('#language').addEventListener('click', () => { language = ({ko: 'en', en: 'ja', ja: 'ko'} as const)[language]; try { localStorage.setItem('ww-language', language); } catch { /* Only this visit, then. */ } translate(); });
  $('#again').addEventListener('click', () => restart()); $('#stay').addEventListener('click', () => { $('#end').hidden = true; });
  $('#paused').addEventListener('click', () => setPaused(false));
  addEventListener('resize', resize);
}

// Every frame ------------------------------------------------------------------------------
const shown: Ride = {...ride}, heard: Heard = {speed: 0, boost: 0, air: false, steer: 0, pan: 0, wood: 1, flour: 0, coffee: 0, cloth: 0, board: 0, distance: 0, events: [], tune: 0};
let owed = 0;
function picture(dt: number) {
  const {scene, view, lens, pool, props, tracks, spray, aim} = world;
  tracks.paint();
  const sight = view.camera.getWorldDirection(forward);
  aim.position.set(ride.x + sight.x * 26, 0, clamp(ride.z + sight.z * 26, -42, 42));
  pool.reflect(scene, view.camera, [world.counter, spray.group, props.clear[0]!], size);
  // Pull focus gently, as a hand would.
  focus += (view.focus - focus) * (dt ? 1 - Math.exp(-dt * 7) : 1);
  const near = smooth(0, 1, clamp(1 - (ride.x + 145) / 90, 0, 1));
  lens.render(scene, view.camera, focus, .030 * mix(1, 1.25, home), time, fadeIn, mix(1.0, 1.55, near) * mix(1, 1.12, smooth(70, 140, ride.x)));
}
const forward = new T.Vector3();
let focus = 14, fadeIn = 0;

function frame(now: number) {
  requestAnimationFrame(frame);
  const raw = Math.min(.1, (now - last) / 1000); last = now;
  if (paused || document.hidden) { sound.update(false, () => heard); return; }
  adapt(raw);
  const dt = Math.min(raw, .05);
  advance(dt);
  picture(dt);
}
let last = performance.now();
/** Move everything on by `dt` seconds. Tests call it too. */
function advance(dt: number) {
  const {view, tracks, room, props, car, pool, spray} = world;
  time += dt;
  fadeIn = Math.min(1, fadeIn + dt * 1.1);
  const held = hands(dt);
  ride.events.length = 0;
  owed = state === 'drive' ? owed + dt : 0;
  while (owed >= DT) {
    past.x = ride.x; past.y = ride.y; past.z = ride.z; past.yaw = ride.yaw;
    step(ride, input, DT); input.boost = false; owed -= DT;
    tracks.follow(ride);
  }
  const k = owed / DT;
  Object.assign(shown, ride, {x: mix(past.x, ride.x, k), y: mix(past.y, ride.y, k), z: mix(past.z, ride.z, k), yaw: mix(past.yaw, ride.yaw, k)});
  home += ((state === 'drive' ? 0 : 1) - home) * (1 - Math.exp(-dt * 2.4)); if (home < .002) home = 0;
  const far = Math.hypot(shown.x - lampAt.x, lampAt.y, shown.z - lampAt.z), dark = clamp(1.25 - 1.25 * (lampAt.y / far) ** 2.1, .10, 1);
  car.pose(shown, time, dt, dark);
  contact.car.value = [shown.x, shown.z, Math.cos(shown.yaw), Math.sin(shown.yaw)]; contact.carY.value = shown.y;
  spray.update(shown, dt);
  pool.flow(shown, dt);
  room.snow(time);
  for (const e of ride.events) answer(e);
  props.stars.forEach((s, i) => { if (!s.visible) return; s.children[0]!.position.y = 2.25 + .22 * Math.sin(time * 1.7 + i); s.children[0]!.rotation.y = time * 1.1 + i; });
  // The music box wakes when the car comes home.
  lid += ((tuneAt >= 0 ? 1 : .30) - lid) * (1 - Math.exp(-dt * 1.6));
  props.box.lid.rotation.z = -lid * 1.72; props.box.glow.intensity = 7 + 70 * (tuneAt >= 0 ? Math.min(1, tuneAt * .8) : 0);
  if (tuneAt >= 0) { tuneAt += dt; tune(); if (tuneAt < LENGTH + 1) { props.box.drum.rotation.z -= dt * 6.283 / LENGTH; props.box.dancer.rotation.y += dt * 1.5; } }
  view.update(shown, dt, held, main.clientWidth / main.clientHeight, calm, smooth(0, 1, home), tuneAt >= 0 ? box : undefined);
  listenIn();
}
function tune() {
  if (played >= 12) { if (!ended && tuneAt > LENGTH + .8) finish(); return; }
  const bar = Math.floor(tuneAt / (BEAT * 3));
  while (played <= bar && played < 12) {
    if (music.mixer) { if (ride.found[played]) playBar(music.mixer, played, 1.3); else for (let i = 0; i < 3; i++) pluck(music.mixer, -36, .05, i * BEAT); }
    played++;
  }
}
function finish() {
  ended = true; const n = ride.found.filter(Boolean).length, w = say();
  $('#end h2').textContent = n === 12 ? w.all : w.done; $('#end p').textContent = n === 12 ? w.stars(12) : w.some(n); $('#end').hidden = false;
}
function answer(e: Ride['events'][number]) {
  const {view, props, spray} = world;
  if (e.kind === 'star') {
    props.stars[e.index!]!.visible = false; spray.glitter(e.x, 2.6, e.z);
    document.querySelectorAll('#stars li')[e.index!]?.classList.add('got');
  }
  if (e.kind === 'bump') view.shake(e.power * .8);
  if (e.kind === 'land') view.shake(e.power * .6);
  if (e.kind === 'arrive') { tuneAt = 0; played = 0; spray.glitter(goal.x + 5, 6, goal.z, 60); message(say().done, 4); labels(); }
}
function listenIn() {
  const share = {wood: 0, flour: 0, coffee: 0, cloth: 0, board: 0};
  for (const w of ride.wheels) { const m = w.matter; share[m === 'flour' || m === 'coffee' || m === 'cloth' || m === 'board' ? m : m === 'dough' ? 'cloth' : m === 'biscuit' ? 'board' : 'wood'] += .25; }
  Object.assign(heard, share, {speed: state === 'drive' ? Math.abs(ride.speed) : 0, boost: ride.boost, air: ride.airborne, steer: ride.steer, distance: ride.distance, events: ride.events.slice(), pan: 0});
  sound.update(!paused, () => ({...heard}));
}

/** Fewer pixels before a stutter. Down quickly, up slowly. */
let sum = 0, frames = 0, good = 0;
function adapt(dt: number) {
  sum += dt; if (++frames < 60) return;
  const mean = sum / frames; sum = frames = 0;
  if (mean > .0225 && share > .6) { share = Math.max(.6, share * .88); good = 0; resize(); }
  else if (mean < .0175) { if (++good > 8 && share < 1) { share = Math.min(1, share * 1.06); good = 0; resize(); } } else good = 0;
}

async function run() {
  main.dataset.state = state; translate();
  await new Promise(done => setTimeout(done, 30));
  world = build();
  sound = listen($<HTMLButtonElement>('#sound'));
  $('#sound').addEventListener('click', () => setTimeout(labels));
  resize();
  await world.loaded;
  world.view.update(ride, 0, false, main.clientWidth / main.clientHeight, calm, 1);
  world.car.pose(ride, 0, 0, 1);
  world.tracks.paint();
  await warm(world.renderer, world.scene, world.view.camera, world.lens.scene);
  // Draw one rut and one wave out of sight, so that the first real ones do not wait for the driver.
  const scout = departure();
  for (let i = 0; i < 40; i++) { step(scout, {gas: true, back: false, turn: 0, boost: false}, DT); world.tracks.follow(scout); }
  world.tracks.paint(); world.tracks.wipe();
  world.pool.ring(spill.x, spill.z, 0); world.pool.flow(ride, 1 / 60);
  listenToHands();
  state = 'ready'; main.dataset.state = state; startButton.disabled = false; translate();
  last = performance.now(); requestAnimationFrame(frame);
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('test')) Object.assign(window, {hours: {
    get ride() { return ride; }, get state() { return state; }, get share() { return share; }, world, begin, restart, toggleAuto, input, keys,
    /** Run on without waiting for the clock, then draw. */
    skip(seconds: number) { for (let i = 0; i < seconds * 60; i++) { advance(1 / 60); world.tracks.paint(); } picture(1 / 60); },
    look(yaw: number, pitch: number) { world.view.yaw = yaw; world.view.pitch = pitch; },
    hold(value: boolean) { paused = value; },
  }});
}
run().catch(error => { console.error(error); main.dataset.state = 'failed'; $('#start').hidden = true; $('#line').textContent = say().failed; $('h1').textContent = say().title; });
