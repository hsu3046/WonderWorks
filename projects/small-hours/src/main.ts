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
import {polish, type Building, type Stage} from './stage';
import {View} from './view';
import {letGo, winding} from './winding';
import * as loading from './loading';
import {collection, inGallery, resting, showRecording, wantsRecording} from './gallery';
import {carol, lengthOf, listen, music, playBar, voiceOf, type Heard} from './sound';
import {preferred, rooms, words, type Language, type RoomName} from './words';
import './style.css';

const DT = 1 / 120;
const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector<E>(q)!;
const main = $('main'), canvas = $<HTMLCanvasElement>('#scene'), startButton = $<HTMLButtonElement>('#start');
const touch = matchMedia('(hover: none) and (pointer: coarse)').matches, phone = touch && Math.min(innerWidth, innerHeight) < 620;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
type State = 'loading' | 'ready' | 'wind' | 'drive';
const builders: Record<RoomName, (renderer: T.WebGLRenderer, loader: T.TextureLoader, phone: boolean) => Building> = {kitchen: buildKitchen, living: buildLiving, bath: buildBath};
const asked = new URLSearchParams(location.search).get('room');
let place: RoomName = rooms.find(name => name === asked) ?? 'kitchen';

let language: Language = collection ?? preferred();
const say = () => words[language], here = () => say().rooms[place];
function translate() {
  const w = say(), h = here(), html = document.documentElement;
  html.lang = language; if (!inGallery) document.title = `${w.title} · Wonderworks`;
  $('#name').textContent = h.name; $('h1').textContent = w.title; $('#line').textContent = h.line; $('#touch-line').textContent = w.touch;
  $('#start span').textContent = w.start;
  $('#keys').replaceChildren(...w.keys.map(([key, what]) => { const row = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = key; b.textContent = what; row.append(a, b); return row; }));
  const label = (q: string, text: string) => { const e = $(q); e.setAttribute('aria-label', text); e.title = text; };
  label('#photo', w.photo); label('#door', w.choose); label('#help', w.help); label('#language', w.language); label('#gas', w.gas); label('#back', w.back); label('#spring', w.boost); label('#wind', touch ? w.wind : `${w.wind} (E)`); $('#wind span').textContent = w.wind; label('#stick', w.steer);
  canvas.setAttribute('aria-label', `${w.title}. ${h.guide}. ${w.keys.map(k => k.join(' ')).join(', ')}`);
  $('#language').textContent = {ko: 'EN', en: '日本', ja: '한국'}[language];
  $('#stay').textContent = w.view; $('#again').textContent = w.again; $('#resume').textContent = w.resume; $('#next').textContent = w.rooms[following()].go;
  document.querySelectorAll('.rooms').forEach(e => {
    e.setAttribute('aria-label', w.choose);
    e.querySelectorAll('button').forEach(b => { const name = b.dataset.room as RoomName; b.textContent = w.rooms[name].room; b.setAttribute('aria-pressed', String(name === place)); });
  });
  if (!$('#end').hidden) verdict();
  loading.label(place, w);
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

/** Take a message away early. */
function silence() { clearTimeout(hush); $('#message').classList.remove('on'); }

// The scene ------------------------------------------------------------------------------
let ride: Ride = departure(), past = {x: ride.x, y: ride.y, z: ride.z, yaw: ride.yaw};
$('#stars').replaceChildren(...ride.found.map(() => document.createElement('li')));

const manager = new T.LoadingManager(), loader = new T.TextureLoader(manager), stages = new Map<RoomName, Stage>();
function build() {
  const renderer = new T.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance', stencil: false});
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NoToneMapping;
  return renderer;
}
function furnishWith(renderer: T.WebGLRenderer, stage: Stage) {
  return {renderer, stage, view: new View(stage), lens: new Lens(renderer, phone), car: new Car(), spray: new Spray(stage.loose)};
}
/** Build a room the first time it is entered, and keep it. */
async function raise(renderer: T.WebGLRenderer, name: RoomName) {
  const ready = stages.get(name);
  if (ready) return ready;
  const building = builders[name](renderer, loader, phone);
  for (;;) {
    const part = building.next();
    if (part.done) { stages.set(name, part.value); return part.value; }
    loading.reach(part.value * BUILT); await loading.breathe();
  }
}
/** Shares of the bar: the room itself, its shaders, and the first pictures. */
const BUILT = .40, COMPILED = .90;
/** The driver compiles beside us. Count what it has finished. */
function watchCompiler(renderer: T.WebGLRenderer) {
  const old = new Set(renderer.info.programs);
  const timer = setInterval(() => {
    const fresh = (renderer.info.programs ?? []).filter(p => !old.has(p)) as unknown as {isReady(): boolean}[];
    if (fresh.length) loading.reach(BUILT + (COMPILED - BUILT) * fresh.filter(p => p.isReady()).length / fresh.length);
  }, 50);
  return () => clearInterval(timer);
}
const settledDown = async () => { while (true) { const total = pending; if (!total) return; await new Promise(done => setTimeout(done, 20)); } };
let pending = 0, broken: Error | undefined;
manager.onStart = manager.onProgress = (_url, done, all) => { pending = all - done; };
manager.onLoad = () => { pending = 0; };
manager.onError = url => { broken = new Error('Could not load ' + url); };

/** Bring the car, the camera and everything loose into a room, and draw it once out of sight. */
async function furnish(name: RoomName) {
  const {renderer, car, spray, view, lens} = world, stage = await raise(renderer, name);
  loading.reach(BUILT);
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
  const stop = watchCompiler(renderer);
  try { await warm(renderer, stage.scene, view.camera, lens.scene); } finally { stop(); }
  loading.reach(COMPILED); await loading.breathe();
  stage.rehearse();
  picture(0);
  loading.reach(.97);
}

let world: ReturnType<typeof furnishWith>;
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
/** All at once, or, with nothing left in the spring, the key. */
function spend() { if (ride.spring > .04) boostWanted = true; else reach(); }
function toggleAuto() {
  if (state !== 'drive') return;
  if (ride.auto) { takeOver(); return; }
  const {goal, road} = ride.place;
  const afresh = Math.hypot(ride.x - goal.x, ride.z - goal.z) < 12 || ride.arrived;
  if (afresh) reset();
  ride.auto = true;
  // Join the road where it is nearest.
  let best = Infinity;
  road.forEach(([x, z], i) => { const d = (x - ride.x) ** 2 + (z - ride.z) ** 2; if (d < best) { best = d; ride.mark = i; } });
  if (afresh) wind(2);
  labels(); message(touch ? say().liftTouch : say().lift, 3.4);
}
function reset() {
  ride = departure(world.stage.place); past = {x: ride.x, y: ride.y, z: ride.z, yaw: ride.yaw};
  world.stage.wipe(); world.view.reset(); tuneAt = -1; ended = wanted = false; idle = 0; $('#end').hidden = true;
  document.querySelectorAll('#stars li').forEach(e => e.classList.remove('got'));
  for (const s of world.stage.stars) s.visible = true;
}
/** Back to the start. The spring is empty there, so somebody has to wind it up. */
function restart() { reset(); labels(); wind(2); }
/** Go through a door: dark first, then the other room. */
async function enter(name: RoomName) {
  if (crossing || state === 'loading') return;
  setPaused(false);
  if (name === place) { if (state === 'drive') restart(); return; }
  crossing = true;
  const driving = state !== 'ready';
  silence(); startButton.disabled = true;
  await loading.open(name, say());
  await new Promise(done => setTimeout(done, calm ? 60 : 340));
  try { await furnish(name); } catch (error) { fail(error); return; }
  startButton.disabled = false; translate();
  await loading.close(calm ? 0 : 900);
  crossing = false; fadeIn = 0; owed = 0; last = performance.now();
  // It stood still on the way here, so it has to be wound up again.
  if (driving) wind(2);
}
let sound: ReturnType<typeof listen>;
function begin() {
  if (state !== 'ready' || crossing) return;
  sound.unlock(); wind(3);
}
/** Seconds since the hand took hold of the key, or -1, and how often it takes hold. */
let held = -1, grips = 3, teeth = 0;
/** Wound up again on the way: how full the spring still was, or -1 before a start. */
let left = -1;
/** Somebody reaches for the key of the moving car, and for how long it has stood with an empty spring. */
let wanted = false, idle = 0;
/** Stop the car first. Then the hand can turn the key. */
function reach() { if (state === 'drive' && !paused) wanted = true; }
function mind(dt: number) {
  const still = Math.abs(ride.speed) < .3 && !ride.airborne;
  // While it drives itself nobody has to ask.
  idle = still && ride.auto && !ride.arrived && ride.spring <= 0 ? idle + dt : 0;
  if (wanted && still || idle > .5) wind(ride.spring > .6 ? 1 : 2, true);
}
function wind(times: number, onTheWay = false) {
  left = onTheWay ? ride.spring : -1; wanted = false; idle = 0; main.toggleAttribute('data-rewind', onTheWay);
  state = 'wind'; main.dataset.state = state; canvas.focus({preventScroll: true});
  silence();
  held = 0; grips = calm ? 1 : times; teeth = 0; world.car.grip(); world.view.close = !calm;
}
/** Whoever cannot wait may drive off at once. */
function hurry() { if (state === 'wind' && (left < 0 || held > .5)) held = Math.max(held, letGo(grips)); }
function turnKey(dt: number) {
  const {car, view, spray} = world, hand = winding(held += dt, grips);
  car.wind(hand);
  ride.spring = hand.free ? 1 : Math.max(left, hand.spring);
  if (hand.free) {
    held = -1; view.close = false; state = 'drive'; main.dataset.state = state;
    ride.events.push({kind: 'boost', power: .6, x: ride.x, z: ride.z});
    for (const side of [-1, 1]) { car.loop(aside, side); spray.glitter(aside.x, aside.y, aside.z, 9); }
    main.removeAttribute('data-rewind');
    if (left < 0) message(here().guide, 5);
    return;
  }
  if (hand.teeth > teeth) { teeth = hand.teeth; ride.events.push({kind: 'wind', power: hand.spring, index: teeth, x: ride.x, z: ride.z}); }
  // Nobody is up at this hour. A little dust is all there is to see of the hand.
  if (hand.torque > .2 && !calm) for (const side of [-1, 1]) if (Math.random() < dt * 34) {
    car.loop(aside, side); spray.throw('gold', aside.x + (Math.random() - .5) * .3, aside.y + (Math.random() - .5) * .3, aside.z + (Math.random() - .5) * .3, (Math.random() - .5) * 3, 1 + Math.random() * 5, (Math.random() - .5) * 3, .026 + Math.random() * .026, .35 + Math.random() * .4);
  }
}
function setPaused(value: boolean) { if (state !== 'drive' || crossing) return; paused = value; $('#paused').hidden = !value; if (value) { keys.clear(); $('#resume').focus({preventScroll: true}); } else canvas.focus({preventScroll: true}); }
function photo() {
  if (state === 'loading' || crossing) return;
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
    if (state === 'wind') { if (driving.has(e.code)) keys.add(e.code); if (!e.repeat) hurry(); return; }
    if (state === 'ready') { if ((e.code === 'Enter' || e.code === 'Space') && !button) begin(); return; }
    if (state !== 'drive') return;
    if (paused) { if (e.code === 'Escape' || !button && (e.code === 'Enter' || e.code === 'Space')) setPaused(false); return; }
    if (driving.has(e.code)) { takeOver(); if (button) (e.target as HTMLElement).blur(); if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) spend(); } }
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyE') reach();
    if (e.code === 'KeyC') toggleAuto();
    if (e.code === 'KeyP') photo();
    if (e.code === 'KeyR') restart();
    if (e.code === 'Escape') setPaused(true);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  // The gallery says so whenever its settings open or close.
  const letLoose = () => { keys.clear(); pedal.gas = pedal.back = false; };
  addEventListener('blur', letLoose); document.addEventListener('study-visibility', letLoose);
  document.addEventListener('visibilitychange', () => { keys.clear(); if (document.hidden && !ride.auto) setPaused(true); });
  canvas.addEventListener('pointerdown', e => { if (held > .5) hurry(); if (drag) return; drag = {id: e.pointerId, x: e.clientX, y: e.clientY}; canvas.setPointerCapture(e.pointerId); });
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
  $('#spring').addEventListener('pointerdown', () => { takeOver(); spend(); });
  $('#wind').addEventListener('click', () => { if (state === 'wind') hurry(); else reach(); });
  startButton.addEventListener('click', begin);
  $('#auto').addEventListener('click', toggleAuto); $('#photo').addEventListener('click', photo);
  $('#help').addEventListener('click', () => message(touch ? say().touch : say().keys.map(k => k.join(' ')).join('  ·  '), 6));
  $('#language').addEventListener('click', () => { language = ({ko: 'en', en: 'ja', ja: 'ko'} as const)[language]; try { localStorage.setItem('ww-language', language); } catch { /* Only this visit, then. */ } translate(); });
  $('#again').addEventListener('click', restart); $('#stay').addEventListener('click', () => { $('#end').hidden = true; });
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
  if (paused || crossing || document.hidden || resting()) { sound.update(false, () => heard); return; }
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
  if (state === 'wind') turnKey(dt);
  input.hold = wanted || state === 'wind';
  owed = state === 'drive' || state === 'wind' ? owed + dt : 0;
  while (owed >= DT) {
    past.x = ride.x; past.y = ride.y; past.z = ride.z; past.yaw = ride.yaw;
    step(ride, input, DT); input.boost = false; owed -= DT;
    stage.follow(ride);
  }
  if (state === 'drive') mind(dt);
  gauge();
  const k = owed / DT;
  Object.assign(shown, ride, {x: mix(past.x, ride.x, k), y: mix(past.y, ride.y, k), z: mix(past.z, ride.z, k), yaw: mix(past.yaw, ride.yaw, k)});
  home += (Number(state === 'ready' || state === 'loading') - home) * (1 - Math.exp(-dt * 2.4)); if (home < .002) home = 0;
  stage.float?.(shown, time, dt);
  car.pose(shown, time, dt, stage.dark(shown.x, shown.z), state === 'wind');
  contact.car.value = [shown.x, shown.z, Math.cos(shown.yaw), Math.sin(shown.yaw)]; contact.carY.value = shown.y;
  spray.update(shown, dt);
  stage.move(shown, time, dt, tuneAt);
  for (const e of ride.events) answer(e);
  stage.stars.forEach((s, i) => { if (!s.visible) return; s.children[0]!.position.y = 2.25 + .22 * Math.sin(time * 1.7 + i); s.children[0]!.rotation.y = time * 1.1 + i; });
  if (tuneAt >= 0) { tuneAt += dt; tune(); }
  view.update(shown, dt, held, main.clientWidth / main.clientHeight, calm, smooth(0, 1, home), tuneAt >= 0);
  listenIn();
}
/** The ring round the key on the button. */
let drawn = -1;
function gauge() {
  const full = Math.round(ride.spring * 200) / 200;
  if (full === drawn) return;
  drawn = full; const e = $('#wind'); e.style.setProperty('--spring', String(full)); e.dataset.level = full <= 0 ? 'empty' : full < .2 ? 'low' : 'full';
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
  if (e.kind === 'spent' && !ride.auto) message(touch ? say().spentTouch : say().spent, 6);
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
  if (wantsRecording) { showRecording(); return; }
  main.dataset.state = state; await loading.open(place, say()); translate();
  let renderer: T.WebGLRenderer;
  try { renderer = build(); } catch (error) { if (!inGallery) throw error; console.warn('WebGL 2 is missing', error); showRecording(); return; }
  world = furnishWith(renderer, await raise(renderer, place));
  sound = listen($<HTMLButtonElement>('#sound'));
  $('#sound').addEventListener('click', () => setTimeout(labels));
  resize();
  await furnish(place);
  listenToHands();
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('test')) Object.assign(window, {hours: {
    get ride() { return ride; }, get state() { return state; }, get share() { return share; }, get place() { return place; }, get crossing() { return crossing; }, world, begin, hurry, restart, enter, toggleAuto, input, keys,
    /** Run on without waiting for the clock, then draw. */
    skip(seconds: number) { for (let i = 0; i < seconds * 60; i++) { advance(1 / 60); world.stage.paint(); } focus = world.view.focus; picture(1 / 60); },
    look(yaw: number, pitch: number) { world.view.yaw = yaw; world.view.pitch = pitch; },
    hold(value: boolean) { paused = value; },
    /** Set the car down somewhere. */
    put(x: number, z: number, yaw: number) { Object.assign(ride, {x, z, yaw, speed: 0, mark: 0}); past = {x, y: ride.y, z, yaw}; world.view.reset(); },
  }});
  state = 'ready'; main.dataset.state = state; startButton.disabled = false; translate();
  last = performance.now(); requestAnimationFrame(frame);
  await loading.close(0);
}
function fail(error: unknown) { console.error(error); state = 'loading'; main.dataset.state = 'failed'; loading.failed(say(), !!broken); }
run().catch(fail);
