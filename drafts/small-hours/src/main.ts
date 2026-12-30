// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {warm} from '../runtime/quality';
import {departure, step, type Input, type Ride} from './drive';
import {clamp, mix, smooth} from './place';
import {contact} from './glsl';
import {Car} from './car';
import {buildKitchen} from './kitchen';
import {buildLiving} from './lounge';
import {buildBath} from './washroom';
import {Lens} from './lens';
import {Spray} from './spray';
import {polish, type Stage} from './stage';
import {View} from './view';
import {carol, lengthOf, listen, music, playBar, voiceOf, type Heard} from './sound';
import {preferred, rooms, words, type Language, type RoomName} from './words';
import './style.css';

const DT = 1 / 120;
const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector<E>(q)!;
const main = $('main'), canvas = $<HTMLCanvasElement>('#scene'), startButton = $<HTMLButtonElement>('#start');
const touch = matchMedia('(hover: none) and (pointer: coarse)').matches, phone = touch && Math.min(innerWidth, innerHeight) < 620;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
type State = 'loading' | 'ready' | 'drive';
const builders: Record<RoomName, (renderer: T.WebGLRenderer, loader: T.TextureLoader, phone: boolean) => Stage> = {kitchen: buildKitchen, living: buildLiving, bath: buildBath};
const asked = new URLSearchParams(location.search).get('room');
let place: RoomName = rooms.find(name => name === asked) ?? 'kitchen';

let language: Language = preferred();
const say = () => words[language], here = () => say().rooms[place];
function translate() {
  const w = say(), h = here(), html = document.documentElement;
  html.lang = language; document.title = `${w.title} · Wonderworks`;
  $('#name').textContent = h.name; $('h1').textContent = w.title; $('#line').textContent = h.line; $('#touch-line').textContent = w.touch;
  $('#start span').textContent = main.dataset.state === 'loading' ? h.loading : w.start;
  $('#keys').replaceChildren(...w.keys.map(([key, what]) => { const row = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = key; b.textContent = what; row.append(a, b); return row; }));
  const label = (q: string, text: string) => { const e = $(q); e.setAttribute('aria-label', text); e.title = text; };
  label('#photo', w.photo); label('#door', w.choose); label('#help', w.help); label('#language', w.language); label('#gas', w.gas); label('#back', w.back); label('#spring', w.boost); label('#stick', w.steer);
  canvas.setAttribute('aria-label', `${w.title}. ${h.guide}. ${w.keys.map(k => k.join(' ')).join(', ')}`);
  $('#language').textContent = {ko: 'EN', en: '日本', ja: '한국'}[language];
  $('#stay').textContent = w.view; $('#again').textContent = w.again; $('#resume').textContent = w.resume; $('#next').textContent = w.rooms[following()].go; $('#hall').textContent = h.loading;
  document.querySelectorAll('.rooms').forEach(e => {
    e.setAttribute('aria-label', w.choose);
    e.querySelectorAll('button').forEach(b => { const name = b.dataset.room as RoomName; b.textContent = w.rooms[name].room; b.setAttribute('aria-pressed', String(name === place)); });
  });
  if (!$('#end').hidden) verdict();
  labels();
}
/** The room after this one. From the last one leads a way back to the first. */
const following = () => rooms[(rooms.indexOf(place) + 1) % rooms.length]!;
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
$('#stars').replaceChildren(...ride.found.map(() => document.createElement('li')));

const manager = new T.LoadingManager(), loader = new T.TextureLoader(manager), stages = new Map<RoomName, Stage>();
function build() {
  const renderer = new T.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance', stencil: false});
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NoToneMapping;
  const stage = raise(renderer, place);
  const car = new Car(), spray = new Spray(stage.loose), view = new View(stage), lens = new Lens(renderer, phone);
  return {renderer, stage, view, lens, car, spray};
}
/** Build a room the first time it is entered, and keep it. */
function raise(renderer: T.WebGLRenderer, name: RoomName) {
  let stage = stages.get(name);
  if (!stage) stages.set(name, stage = builders[name](renderer, loader, phone));
  return stage;
}
const settledDown = async () => { while (true) { const total = pending; if (!total) return; await new Promise(done => setTimeout(done, 20)); } };
let pending = 0, broken: Error | undefined;
manager.onStart = manager.onProgress = (_url, done, all) => { pending = all - done; };
manager.onLoad = () => { pending = 0; };
manager.onError = url => { broken = new Error('Could not load ' + url); };

/** Bring the car, the camera and everything loose into a room, and draw it once out of sight. */
async function furnish(name: RoomName) {
  const {renderer, car, spray, view, lens} = world, stage = raise(renderer, name);
  await settledDown();
  if (broken) throw broken;
  place = name; world.stage = view.stage = stage; spray.loose = stage.loose; spray.settle();
  polish(car.group, stage.scene.environment!);
  stage.scene.add(car.group, car.scarf.mesh, spray.group);
  car.corks.visible = !!stage.corks;
  reset();
  view.update(ride, 0, false, main.clientWidth / main.clientHeight, calm, home, false);
  car.pose(ride, 0, 0, 1); spray.update(ride, 0); stage.move(ride, time, 0, -1);
  stage.paint();
  await warm(renderer, stage.scene, view.camera, lens.scene);
  stage.rehearse();
}

let world: ReturnType<typeof build>;
let state: State = 'loading', time = 0, share = 1, home = 1, tuneAt = -1, played = 0, paused = false, ended = false, crossing = false;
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
  const {goal, road} = ride.place;
  if (Math.hypot(ride.x - goal.x, ride.z - goal.z) < 12 || ride.arrived) restart(false);
  ride.auto = true;
  // Join the road where it is nearest.
  let best = Infinity;
  road.forEach(([x, z], i) => { const d = (x - ride.x) ** 2 + (z - ride.z) ** 2; if (d < best) { best = d; ride.mark = i; } });
  labels(); message(touch ? say().liftTouch : say().lift, 3.4);
}
function reset() {
  ride = departure(world.stage.place); past = {x: ride.x, y: ride.y, z: ride.z, yaw: ride.yaw};
  world.stage.wipe(); world.view.reset(); tuneAt = -1; ended = false; $('#end').hidden = true;
  document.querySelectorAll('#stars li').forEach(e => e.classList.remove('got'));
  for (const s of world.stage.stars) s.visible = true;
}
function restart(tell = true) { reset(); labels(); if (tell) message(here().guide, 4); }
/** Go through a door: dark first, then the other room. */
async function enter(name: RoomName) {
  if (crossing || state === 'loading') return;
  setPaused(false);
  if (name === place) { if (state === 'drive') restart(); return; }
  crossing = true;
  const before = state, veil = $('#hall');
  veil.textContent = say().rooms[name].loading; veil.classList.add('on');
  startButton.disabled = true;
  await new Promise(done => setTimeout(done, calm ? 60 : 480));
  try { await furnish(name); } catch (error) { fail(error); return; }
  state = before; startButton.disabled = false; crossing = false; fadeIn = 0; owed = 0; last = performance.now();
  translate(); veil.classList.remove('on');
  if (state === 'drive') { message(here().guide, 5); canvas.focus({preventScroll: true}); }
}
let sound: ReturnType<typeof listen>;
function begin() {
  if (state !== 'ready' || crossing) return;
  state = 'drive'; main.dataset.state = state; canvas.focus({preventScroll: true});
  sound.unlock();
  ride.events.push({kind: 'boost', power: .6, x: ride.x, z: ride.z});
  message(here().guide, 5);
}
function setPaused(value: boolean) { if (state !== 'drive' || crossing) return; paused = value; $('#paused').hidden = !value; if (value) { keys.clear(); $('#resume').focus({preventScroll: true}); } else canvas.focus({preventScroll: true}); }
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
    if (paused) { if (e.code === 'Escape' || !button && (e.code === 'Enter' || e.code === 'Space')) setPaused(false); return; }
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
  $('#resume').addEventListener('click', () => setPaused(false)); $('#door').addEventListener('click', () => setPaused(true));
  $('#paused').addEventListener('click', e => { if (e.target === e.currentTarget) setPaused(false); });
  $('#next').addEventListener('click', () => void enter(following()));
  document.querySelectorAll<HTMLButtonElement>('.rooms button').forEach(b => b.addEventListener('click', () => void enter(b.dataset.room as RoomName)));
  addEventListener('resize', resize);
}

// Every frame ------------------------------------------------------------------------------
const shown: Ride = {...ride}, heard: Heard = {speed: 0, boost: 0, air: false, steer: 0, pan: 0, wood: 1, flour: 0, coffee: 0, cloth: 0, board: 0, pile: 0, tall: 0, sea: 0, salt: 0, comb: 0, distance: 0, events: [], tune: carol, fire: 0, fireSide: 0, cat: 0, catSide: 0, train: 0, trainSide: 0, tide: 0, fall: 0, fallSide: 0, horn: 0, hornSide: 0};
let owed = 0;
function picture(dt: number) {
  const {stage, view, lens, spray} = world;
  stage.paint();
  stage.draw(ride, {camera: view.camera, sight: view.camera.getWorldDirection(forward), size, hidden: [spray.group]});
  // Pull focus gently, as a hand would.
  focus += (view.focus - focus) * (dt ? 1 - Math.exp(-dt * 7) : 1);
  lens.render(stage.scene, view.camera, focus, .030 * view.iris * mix(1, 1.25, home), time, fadeIn, stage.exposure(ride));
}
const forward = new T.Vector3();
let focus = 14, fadeIn = 0;

function frame(now: number) {
  requestAnimationFrame(frame);
  const raw = Math.min(.1, (now - last) / 1000); last = now;
  if (paused || crossing || document.hidden) { sound.update(false, () => heard); return; }
  adapt(raw);
  const dt = Math.min(raw, .05);
  advance(dt);
  picture(dt);
}
let last = performance.now();
/** Move everything on by `dt` seconds. Tests call it too. */
function advance(dt: number) {
  const {view, stage, car, spray} = world;
  time += dt;
  fadeIn = Math.min(1, fadeIn + dt * 1.1);
  const held = hands(dt);
  ride.events.length = 0;
  owed = state === 'drive' ? owed + dt : 0;
  while (owed >= DT) {
    past.x = ride.x; past.y = ride.y; past.z = ride.z; past.yaw = ride.yaw;
    step(ride, input, DT); input.boost = false; owed -= DT;
    stage.follow(ride);
  }
  const k = owed / DT;
  Object.assign(shown, ride, {x: mix(past.x, ride.x, k), y: mix(past.y, ride.y, k), z: mix(past.z, ride.z, k), yaw: mix(past.yaw, ride.yaw, k)});
  home += ((state === 'drive' ? 0 : 1) - home) * (1 - Math.exp(-dt * 2.4)); if (home < .002) home = 0;
  stage.float?.(shown, time, dt);
  car.pose(shown, time, dt, stage.dark(shown.x, shown.z));
  contact.car.value = [shown.x, shown.z, Math.cos(shown.yaw), Math.sin(shown.yaw)]; contact.carY.value = shown.y;
  spray.update(shown, dt);
  stage.move(shown, time, dt, tuneAt);
  for (const e of ride.events) answer(e);
  stage.stars.forEach((s, i) => { if (!s.visible) return; s.children[0]!.position.y = 2.25 + .22 * Math.sin(time * 1.7 + i); s.children[0]!.rotation.y = time * 1.1 + i; });
  if (tuneAt >= 0) { tuneAt += dt; tune(); }
  view.update(shown, dt, held, main.clientWidth / main.clientHeight, calm, smooth(0, 1, home), tuneAt >= 0);
  listenIn();
}
function tune() {
  const {tune: song} = world.stage, bar = song.count * song.beat;
  if (played >= 12) { if (!ended && tuneAt > lengthOf(song) + .8) finish(); return; }
  while (played <= tuneAt / bar && played < 12) {
    // A bar whose star was left behind is only counted.
    if (music.mixer) { if (ride.found[played]) playBar(music.mixer, song, played, 1.3); else for (let i = 0; i < song.count; i++) voiceOf(song)(music.mixer, song.voice === 'comb' ? -36 : 24, .05, i * song.beat); }
    played++;
  }
}
function verdict() {
  const n = ride.found.filter(Boolean).length, w = say(), h = here();
  $('#end h2').textContent = n === 12 ? h.all : h.done; $('#end p').textContent = n === 12 ? w.stars(12) : h.some(n);
}
function finish() { ended = true; verdict(); $('#end').hidden = false; }
function answer(e: Ride['events'][number]) {
  const {view, stage, spray} = world;
  if (e.kind === 'star') {
    const star = stage.stars[e.index!]!; star.visible = false; spray.glitter(e.x, star.position.y + 2.6, e.z);
    document.querySelectorAll('#stars li')[e.index!]?.classList.add('got');
  }
  if (e.kind === 'bump') view.shake(e.power * .8);
  if (e.kind === 'land' || e.kind === 'splash') view.shake(e.power * .6);
  if (e.kind === 'arrive') { tuneAt = 0; played = 0; spray.glitter(mix(e.x, stage.show.x, .4), 6, mix(e.z, stage.show.z, .4), 60); message(here().done, 4); labels(); }
}
function listenIn() {
  const {stage, view} = world, ground = {wood: 0, flour: 0, coffee: 0, cloth: 0, board: 0, pile: 0, tall: 0, sea: 0, salt: 0, comb: 0};
  for (const w of ride.wheels) {
    const m = w.matter;
    ground[m === 'flour' || m === 'coffee' || m === 'cloth' || m === 'board' || m === 'pile' || m === 'sea' || m === 'salt' ? m : m === 'horn' ? 'comb' : m === 'dough' || m === 'soap' ? 'cloth' : m === 'biscuit' ? 'board' : 'wood'] += .25;
    if (m === 'pile') ground.tall += w.depth / 4;
  }
  // On which side of the picture something is heard, and how near.
  const {camera} = view, right = aside.setFromMatrixColumn(camera.matrixWorld, 0);
  const from = (at: {x: number; z: number; reach: number} | undefined) => {
    if (!at) return [0, 0] as const;
    const x = at.x - ride.x, z = at.z - ride.z, d = Math.hypot(x, z);
    return [1 / (1 + (d / at.reach) ** 2), clamp((x * right.x + z * right.z) / Math.max(12, d), -1, 1)] as const;
  };
  const [fire, fireSide] = from(stage.voices?.fire), [cat, catSide] = from(stage.voices?.cat), [train, trainSide] = from(tuneAt >= 0 ? stage.voices?.train : undefined), [fall, fallSide] = from(stage.voices?.fall), [horn, hornSide] = from(stage.voices?.horn);
  Object.assign(heard, ground, {speed: state === 'drive' ? Math.abs(ride.speed) : 0, boost: ride.boost, air: ride.airborne, steer: ride.steer, distance: ride.distance, events: ride.events.slice(), pan: 0, tune: stage.tune, fire, fireSide, cat, catSide, train, trainSide, tide: Number(place === 'bath'), fall, fallSide, horn, hornSide});
  sound.update(!paused, () => ({...heard}));
}
const aside = new T.Vector3();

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
  await furnish(place);
  listenToHands();
  state = 'ready'; main.dataset.state = state; startButton.disabled = false; translate();
  last = performance.now(); requestAnimationFrame(frame);
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('test')) Object.assign(window, {hours: {
    get ride() { return ride; }, get state() { return state; }, get share() { return share; }, get place() { return place; }, get crossing() { return crossing; }, world, begin, restart, enter, toggleAuto, input, keys,
    /** Run on without waiting for the clock, then draw. */
    skip(seconds: number) { for (let i = 0; i < seconds * 60; i++) { advance(1 / 60); world.stage.paint(); } focus = world.view.focus; picture(1 / 60); },
    look(yaw: number, pitch: number) { world.view.yaw = yaw; world.view.pitch = pitch; },
    hold(value: boolean) { paused = value; },
    /** Set the car down somewhere. */
    put(x: number, z: number, yaw: number) { Object.assign(ride, {x, z, yaw, speed: 0, mark: 0}); past = {x, y: ride.y, z, yaw}; world.view.reset(); },
  }});
}
function fail(error: unknown) { console.error(error); state = 'loading'; main.dataset.state = 'failed'; $('#start').hidden = true; $('#hall').classList.remove('on'); $('#line').textContent = say().failed; $('h1').textContent = say().title; }
run().catch(fail);
