// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {LinearSRGBColorSpace, Vector3, WebGLRenderer} from 'three';
import {load} from './assets';
import {across, half} from './land';
import {Hand} from './hand';
import {createRiverSound} from './sound';
import {PLACES, View, type Place} from './view';
import {World} from './world';
import {Reveal} from '../../shared/runtime/reveal';
import {chartOptions, charts} from './charts';

const get = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = get<HTMLCanvasElement>('world'), ui = get('ui'), loading = get('loading'), settings = get('settings'), pause = get<HTMLButtonElement>('pause');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const RAPID = new Vector3(-6, 0, 0);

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
/** Steps of 1/60 s that a freshly filled river needs until the rocks have shaped it. */
const SHAPING = 300, BATCH = 12;
const nextFrame = () => new Promise<void>(resolve => { setTimeout(resolve); });

/** Eight plain directions. 0 degrees points down the river and 90 at the forest. */
const directions = ['Downstream', 'Downstream, to the trees', 'To the trees', 'Upstream, to the trees', 'Upstream', 'Upstream, to the sand', 'To the sand', 'Downstream, to the sand'];
const standing = ['Downstream', 'Downstream, over the trees', 'Over the trees', 'Upstream, over the trees', 'Upstream', 'Upstream, over the sand', 'Over the sand', 'Downstream, over the sand'];
const eighth = (degrees: number): number => Math.round(degrees / 45) % 8;
const faces = (lit: number): string => lit > 96 ? 'Full' : lit > 58 ? 'Gibbous' : lit > 42 ? 'Half' : 'Crescent';

interface Setting { id: string; read: (world: World) => number; write: (world: World, value: number) => void; say: (value: number) => string; moon?: boolean }
const list: Setting[] = [
  {id: 'wind', read: w => w.wind.speed, write: (w, v) => { w.wind.speed = v; }, say: v => `${v.toFixed(1)} m/s`},
  {id: 'heading', read: w => w.wind.heading * 180 / Math.PI, write: (w, v) => { w.wind.heading = v * Math.PI / 180; }, say: v => directions[eighth(v)]!},
  {id: 'current', read: w => w.river.current * 100, write: (w, v) => { w.river.current = v / 100; }, say: v => `${v}%`},
  {id: 'height', read: w => w.light.height, write: (w, v) => { w.light.height = v; }, say: v => `${v}°`, moon: true},
  {id: 'bearing', read: w => w.light.bearing, write: (w, v) => { w.light.bearing = v; }, say: v => standing[eighth(v)]!, moon: true},
  {id: 'phase', read: w => w.light.phase * 100, write: (w, v) => { w.light.phase = v / 100; }, say: v => faces(v), moon: true},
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
    fail('This device cannot run the water. Try a newer browser or device.');
    return;
  }
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.autoClear = false;
  let playing = !calm.matches, frame = 0, last = 0, stale = true, turned = false, unshaped = 0;
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    fail('The graphics connection was lost. Reload the page to bring the river back.');
    lost = true;
  });

  const assets = await load();
  if (lost) return;
  const world = new World(renderer, assets), view = new View(() => world.stones.rocks), {camera} = view;
  const hand = new Hand(canvas, world, view, () => playing);
  const sound = createRiverSound(get<HTMLButtonElement>('sound'));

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
    if (item.moon) turned = true;
    if (!playing) world.wind.settle();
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
    unshaped = 0;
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
  go('overlook');
  function reset(): void {
    list.forEach((item, i) => put(item, original[i]!));
    reveal.reset();
    world.stones.reset();
    world.settleRocks(true);
    world.river.fill();
    if (!playing) unshaped = SHAPING;
    go('overlook');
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

  const heading = new Vector3();
  function hear() {
    camera.getWorldDirection(heading);
    const away = RAPID.clone().sub(camera.position), {x, y, z} = camera.position, side = (Math.abs(across(x, z)) - 1) * half(x);
    return {
      wind: world.wind.now * world.wind.gust(x, z), current: world.river.current, rapid: away.length(),
      rapidSide: Math.max(-1, Math.min(1, (away.z * heading.x - away.x * heading.z) / (Math.hypot(away.x, away.z) * Math.hypot(heading.x, heading.z) + .01))),
      water: Math.hypot(Math.max(0, side), y + .3), strokes: hand.strokes, sweep: hand.sweep, knocks: hand.knocks, side: hand.side,
    };
  }
  canvas.addEventListener('ww-redraw', () => { stale = true; });
  function tick(now: number): void {
    frame = requestAnimationFrame(tick);
    const passed = Math.min(.05, Math.max(0, (now - last) / 1000)), seconds = playing ? passed : 0;
    last = now;
    if (unshaped) {
      // Reset while paused: hold the last picture until the new river looks like one, as at the start.
      for (let i = 0; i < BATCH; i++) world.update(1 / 60);
      unshaped = Math.max(0, unshaped - BATCH);
      if (unshaped) return;
      stale = true;
    }
    view.update(passed);
    hand.update(seconds);
    if (turned) { world.relight(); turned = false; }
    sound.update(playing, hear);
    if (!playing && !stale && !view.moved) return;
    stale = view.moved = false;
    world.update(seconds);
    world.draw(camera);
  }
  function sync(): void {
    cancelAnimationFrame(frame);
    if (document.hidden || lost) return;
    last = performance.now();
    stale = true;
    frame = requestAnimationFrame(tick);
  }

  // Run the river behind the curtain until the rocks have shaped it.
  const pixel = new Uint8Array(4);
  for (let i = 0; i < SHAPING; i++) {
    world.update(1 / 60);
    if (i % BATCH) continue;
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    await nextFrame();
    if (lost) return;
  }
  view.update(0);
  await world.prepare(camera);
  if (lost) return;
  world.draw(camera);
  ui.hidden = false;
  loading.classList.add('done');
  setTimeout(() => { loading.hidden = true; }, 1000);
  setTimeout(() => get('hint').classList.add('seen'), 9000);
  document.addEventListener('visibilitychange', sync);
  addEventListener('pageshow', sync);
  document.body.dataset.ready = '';
  if (import.meta.env.DEV) Object.assign(window, {river: {world, view, hand, renderer}});
  sync();
  await reveal.prepare(renderer);
}
start().catch((cause: unknown) => fail('The river could not be loaded. Check your connection and reload the page.', cause));
