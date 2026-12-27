// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {LinearSRGBColorSpace, WebGLRenderer} from 'three';
import {load} from './assets';
import {Hand} from './hand';
import {clamp, smooth} from './land';
import {createGlenSound} from './sound';
import {PLACES, View, type Place} from './view';
import {World} from './world';
import {Reveal} from '../../shared/runtime/reveal';
import {chartOptions, charts} from './charts';

const get = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = get<HTMLCanvasElement>('world'), ui = get('ui'), loading = get('loading'), settings = get('settings'), pause = get<HTMLButtonElement>('pause');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let lost = false;
function fail(text: string, cause?: unknown): void {
  if (cause) console.error(cause);
  // Once the graphics connection is gone, whatever was still loading fails as well. The first cause is the one to read.
  if (lost) return;
  loading.hidden = true;
  const error = get('error');
  error.textContent = text;
  error.hidden = false;
}
const nextFrame = () => new Promise<void>(resolve => { setTimeout(resolve); });

/** Eight plain directions as seen from the hilltop. 0 degrees points right and 90 towards the visitor. */
const directions = ['To the right', 'Right, towards you', 'Towards you', 'Left, towards you', 'To the left', 'Left, up the glen', 'Up the glen', 'Right, up the glen'];
const clock = (hour: number): string => `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.round(hour % 1 * 60)).padStart(2, '0')}`;

interface Setting { id: string; read: (world: World) => number; write: (world: World, value: number) => void; say: (value: number) => string; sun?: boolean }
const list: Setting[] = [
  {id: 'hour', read: w => w.light.hour, write: (w, v) => { w.light.hour = v; }, say: clock, sun: true},
  {id: 'amount', read: w => w.fog.amount * 100, write: (w, v) => { w.fog.amount = v / 100; }, say: v => `${v}%`},
  {id: 'level', read: w => w.fog.level, write: (w, v) => { w.fog.level = v; }, say: v => `${v} m`},
  {id: 'wind', read: w => w.wind.speed, write: (w, v) => { w.wind.speed = v; }, say: v => `${v.toFixed(1)} m/s`},
  {id: 'heading', read: w => w.wind.heading * 180 / Math.PI, write: (w, v) => { w.wind.heading = v * Math.PI / 180; }, say: v => directions[Math.round(v / 45) % 8]!},
];

async function start(): Promise<void> {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance'});
  } catch (cause) {
    fail('This scene needs WebGL 2. Try another browser or device.', cause);
    return;
  }
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) {
    fail('This device cannot run the fog. Try a newer browser or device.');
    return;
  }
  renderer.extensions.has('OES_texture_float_linear');
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.autoClear = false;
  let playing = !calm.matches, frame = 0, last = 0, stale = true, turned = false, settling = true;
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    fail('The graphics connection was lost. Reload the page to bring the glen back.');
    lost = true;
  });

  const assets = await load();
  if (lost) return;
  const world = new World(renderer, assets), view = new View(world.land), {camera} = view;
  const hand = new Hand(canvas, world, view, () => playing);
  const sound = createGlenSound(get<HTMLButtonElement>('sound'));

  function size(): void {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(3.2e6 / (innerWidth * innerHeight)), renderer.capabilities.maxTextureSize / Math.max(innerWidth, innerHeight)));
    renderer.setSize(innerWidth, innerHeight, false);
    world.picture.size(canvas.width, canvas.height);
    view.size(innerWidth, innerHeight);
  }
  addEventListener('resize', size);
  size();

  const original = list.map(item => item.read(world));
  function put(item: Setting, value: number): void {
    const input = get<HTMLInputElement>(item.id);
    input.value = String(value);
    settings.querySelector<HTMLOutputElement>(`output[for="${item.id}"]`)!.value = item.say(input.valueAsNumber);
    item.write(world, input.valueAsNumber);
    if (item.sun) turned = true;
    if (!playing) { world.wind.settle(); world.fog.jump(); }
    stale = true;
  }
  list.forEach((item, i) => {
    get(item.id).addEventListener('input', event => put(item, (event.target as HTMLInputElement).valueAsNumber));
    put(item, original[i]!);
  });

  const reveal = world.picture.over = new Reveal(chartOptions(world), charts(world), ui, settings, settings.querySelector('.actions')!, () => {
    stale = true;
    if (world.picture.over?.on) get('hint').classList.add('seen');
  });
  function play(value: boolean): void {
    playing = value;
    pause.textContent = playing ? 'Pause' : 'Resume';
  }
  play(playing);
  pause.addEventListener('click', () => play(!playing));
  // In the gallery the shared panel may already have taken the buttons' row out of #ui.
  const nav = document.querySelector('nav[aria-label="Camera viewpoints"]')!;
  function go(place: Place): void {
    view.go(place, calm.matches);
    for (const button of nav.children) button.setAttribute('aria-pressed', String((button as HTMLElement).dataset.view === place));
  }
  for (const [place, {name}] of Object.entries(PLACES)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.view = place;
    button.textContent = name;
    button.addEventListener('click', () => go(place as Place));
    nav.append(button);
  }
  go('hilltop');
  function reset(): void {
    list.forEach((item, i) => put(item, original[i]!));
    reveal.reset();
    world.wind.settle();
    world.fog.settle();
    for (let i = 0; i < 90; i++) world.fog.update(1 / 12);
    go('hilltop');
    stale = true;
  }
  get('reset').addEventListener('click', reset);
  get('settings-toggle').addEventListener('click', event => {
    settings.hidden = !settings.hidden;
    (event.currentTarget as HTMLElement).setAttribute('aria-expanded', String(!settings.hidden));
  });
  canvas.addEventListener('pointerdown', () => get('hint').classList.add('seen'), {once: true});
  addEventListener('keydown', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || (event.target as Element).closest('input,button,a')) return;
    const turn: Record<string, [number, number]> = {ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08]};
    const places = Object.keys(PLACES) as Place[], number = Number(event.key);
    if (event.key === ' ') { if (!event.repeat) play(!playing); }
    else if (turn[event.key]) view.turn(...turn[event.key]!);
    else if (event.key === '+' || event.key === '=') view.zoom(.9);
    else if (event.key === '-') view.zoom(1.11);
    else if (event.key === 'r' || event.key === 'R') reset();
    else if (places[number - 1]) go(places[number - 1]!);
    else return;
    event.preventDefault();
  });

  function hear() {
    const {x, y, z} = camera.position, above = y - world.land.map(x, z), {trees} = world.plants;
    let near = Infinity;
    for (const tree of trees) near = Math.min(near, Math.hypot(tree.x - x, tree.z - z, y - world.land.map(tree.x, tree.z) - tree.tall / 2));
    return {
      wind: world.wind.now * world.wind.gust(x, z) * (1 + .4 * smooth(5, 60, above)), high: smooth(4, 60, above), muffled: smooth(0, 12, world.inside(camera.position)),
      trees: clamp(1.15 - near / 90), song: smooth(-4, 3, world.light.height) * (1 - .75 * smooth(12, 40, world.light.height)), sweep: hand.sweep, side: hand.side,
    };
  }
  canvas.addEventListener('ww-redraw', () => { stale = true; });
  function tick(now: number): void {
    frame = requestAnimationFrame(tick);
    const passed = Math.min(.05, Math.max(0, (now - last) / 1000)), seconds = playing ? passed : 0;
    last = now;
    view.update(passed);
    hand.update(seconds);
    if (turned) { world.relight(); turned = false; stale = true; }
    sound.update(playing, hear);
    const fresh = playing || stale || view.moved;
    // A still picture keeps gathering light for a moment, then rests.
    if (!fresh && !settling) return;
    stale = view.moved = false;
    world.update(seconds);
    settling = world.draw(camera, fresh);
  }
  function sync(): void {
    cancelAnimationFrame(frame);
    if (document.hidden || lost) return;
    last = performance.now();
    stale = true;
    frame = requestAnimationFrame(tick);
  }

  // Let the fog run behind the curtain until it has found its way round the hills.
  const pixel = new Uint8Array(4);
  for (let i = 0; i < 240; i++) {
    world.update(1 / 12);
    if (i % 12) continue;
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    await nextFrame();
    if (lost) return;
  }
  view.update(0);
  await world.prepare(camera);
  if (lost) return;
  world.draw(camera, true);
  ui.hidden = false;
  loading.classList.add('done');
  setTimeout(() => { loading.hidden = true; }, 1000);
  setTimeout(() => get('hint').classList.add('seen'), 9000);
  document.addEventListener('visibilitychange', sync);
  addEventListener('pageshow', sync);
  document.body.dataset.ready = '';
  if (import.meta.env.DEV) Object.assign(window, {glen: {world, view, hand, renderer}});
  sync();
  await reveal.prepare(renderer);
}
start().catch((cause: unknown) => fail('The glen could not be loaded. Check your connection and reload the page.', cause));
