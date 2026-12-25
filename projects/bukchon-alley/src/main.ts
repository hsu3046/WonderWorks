// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { MathUtils, PerspectiveCamera, Vector2, Vector3, WebGLRenderer, NoToneMapping } from 'three';
import { settled } from '../../shared/runtime/quality';
import { darkroom } from './finish';
import { clockText, DUSK, FIRST, LAST, light, setClock } from './light';
import { EYE, fieldOfView, route, stroll, views, type Pose } from './plan';
import { glide, wayBack } from './rejoin';
import { createLaneSound } from './sound';
import { height, room, step } from './walk';
import { buildWorld } from './world';

const find = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const canvas = find<HTMLCanvasElement>('view');
const loading = find('loading'),
  status = find('status');
const bar = find('bar'),
  settings = find('settings'),
  veil = find('veil');
const play = find<HTMLButtonElement>('play'),
  more = find<HTMLButtonElement>('more');
const time = find<HTMLInputElement>('time');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const query = new URLSearchParams(location.search);
const { clamp, degToRad, radToDeg } = MathUtils;
const paused = () => document.hidden || document.querySelector<HTMLDialogElement>('#ww-guide')?.open === true;

let stopped = false;
/** Say what went wrong. Files still on their way must not write over it. */
function stop(message: string) {
  if (stopped) return;
  stopped = true;
  loading.hidden = false;
  loading.classList.remove('gone');
  // The gallery covers its loading screen with a picture and lifts it for this class.
  loading.classList.add('error');
  status.textContent = message;
}

async function start() {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stop('The graphics connection was lost. Reload the page to go on.');
  });
  // Every wide-range picture here is made of half floats, so either extension will do.
  if (!['EXT_color_buffer_float', 'EXT_color_buffer_half_float'].some((name) => renderer.extensions.has(name)))
    throw new Error('This device cannot draw into a wide-range picture.');
  renderer.toneMapping = NoToneMapping;
  // Every pass covers the whole picture, so clearing colours first would be wasted.
  renderer.info.autoReset = false;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const camera = new PerspectiveCamera(60, 1, 0.06, 420);
  const render = darkroom(renderer, camera);
  setClock(DUSK);
  const { scene, mirror, pixels, walk } = await buildWorld(renderer, render.samples, Math.min(innerWidth, innerHeight) <= 650, (share) => {
    if (!stopped) status.textContent = share < 1 ? `Loading the lane… ${Math.round(share * 100)}%` : 'Lighting the lane…';
  });
  // The graphics connection can be lost while the files are on their way.
  if (stopped) return;

  let x = 0,
    z = 0,
    lift = 0,
    yaw = 0,
    pitch = 0,
    tall = 71,
    zoom = 1;
  let index = 0,
    changed = true,
    frozen = false,
    before = 0,
    drawn = 0,
    walked = 0;
  let playing = false,
    clock = 0;
  let goal: { x: number; z: number } | null = null;
  /** What is left of the way back to the walk. The clock waits meanwhile. */
  let way: Pose[] = [];
  const speed = new Vector2();
  const tour = route(stroll);
  const keys = new Set<string>();
  const pointers = new Map<number, Vector2>();
  let tap: { at: Vector2; when: number } | null = null;
  let spread = 0,
    cover = 0;

  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight);
    const most = coarse ? 3.2e6 : 6e6;
    const ratio = Math.min(2, devicePixelRatio, Math.sqrt(most / (w * h)), renderer.capabilities.maxTextureSize / Math.max(w, h));
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(pixels.value);
    camera.aspect = w / h;
    changed = true;
  }
  function aim() {
    camera.position.set(x, height(walk, x, z) + EYE + lift, z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    camera.fov = radToDeg(2 * Math.atan(Math.tan(degToRad(fieldOfView(tall, camera.aspect)) / 2) / zoom));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function name(text: string) {
    find('name').textContent = text;
  }
  /** Join the walk from here, around whatever stands in between. */
  function join() {
    ({ way, clock } = wayBack(walk, tour, { x, z, bearing: -radToDeg(yaw) }));
    goal = null;
    speed.set(0, 0);
  }
  /** Stand at the chosen view, whether at once or behind the cover. */
  function stand() {
    clearTimeout(cover);
    veil.classList.remove('cover');
    const v = views[index];
    ({ x, z, tall } = v);
    yaw = -degToRad(v.bearing);
    pitch = degToRad(v.tilt);
    zoom = 1;
    speed.set(0, 0);
    goal = null;
    // The walk may have been started while the picture was covered, from the place just left.
    if (playing) join();
    name(v.name);
    for (const button of find('views').children) button.setAttribute('aria-pressed', String(button === find('views').children[index]));
    changed = true;
  }
  function go(next: number) {
    setPlaying(false);
    clearTimeout(cover);
    index = (next + views.length) % views.length;
    if (still.matches) return stand();
    veil.classList.add('cover');
    cover = window.setTimeout(stand, 190);
  }
  function setPlaying(on: boolean) {
    if (playing === on) return;
    playing = on;
    play.setAttribute('aria-pressed', String(on));
    play.ariaLabel = on ? 'Pause the walk' : 'Play the walk';
    play.title = `${play.ariaLabel} (Space)`;
    if (on) join();
    changed = true;
  }
  function follow(p: Pose, dt: number) {
    const k = 1 - Math.exp(-dt * 2.2);
    const was = [x, z];
    [x, z] = glide(walk, { x, z }, p, dt);
    walked += Math.hypot(x - was[0], z - was[1]);
    const turn = -degToRad(p.bearing) - yaw;
    yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
    pitch += (degToRad(p.tilt) - pitch) * k;
    tall += (74 - tall) * k * 0.6;
    zoom += (1 - zoom) * k;
  }
  function setMinutes(minutes: number) {
    setClock(minutes);
    time.value = String(minutes);
    const text = clockText(minutes);
    find('hour').textContent = text;
    time.setAttribute('aria-valuetext', text);
    mirror.renew();
    changed = true;
  }
  function open(on: boolean) {
    settings.hidden = !on;
    more.setAttribute('aria-expanded', String(on));
  }

  const held = (...names: string[]) => Number(names.some((n) => keys.has(n)));
  function move(dt: number): boolean {
    const side = held('KeyD') - held('KeyA'),
      ahead = held('KeyW') - held('KeyS');
    const want = new Vector2();
    if (side || ahead) {
      goal = null;
      want.set(side * Math.cos(yaw) - ahead * Math.sin(yaw), -side * Math.sin(yaw) - ahead * Math.cos(yaw));
      want.normalize().multiplyScalar(held('ShiftLeft', 'ShiftRight') ? 3.2 : 1.55);
    } else if (goal) {
      want.set(goal.x - x, goal.z - z);
      const far = want.length();
      if (far < 0.05) goal = null;
      want.normalize().multiplyScalar(Math.min(1.7, far * 2.4));
    }
    speed.lerp(want, 1 - Math.exp(-dt * 7));
    if (speed.length() < 0.012 && !want.lengthSq()) {
      speed.set(0, 0);
      return false;
    }
    const [nx, nz] = step(walk, x, z, speed.x * dt, speed.y * dt);
    const real = Math.hypot(nx - x, nz - z);
    if (goal && real < speed.length() * dt * 0.08) goal = null;
    walked += real;
    x = nx;
    z = nz;
    return true;
  }
  const sound = createLaneSound(find<HTMLButtonElement>('sound'));
  function frame(now: number) {
    requestAnimationFrame(frame);
    const dt = before ? Math.min(0.1, (now - before) / 1000) : 0;
    before = now;
    if (stopped || frozen || paused()) {
      before = 0;
      return;
    }
    const turn = held('ArrowLeft') - held('ArrowRight'),
      nod = held('ArrowUp') - held('ArrowDown');
    if (turn || nod) {
      yaw += turn * dt * 1.1;
      pitch = clamp(pitch + nod * dt * 0.8, -1.35, 1.35);
      changed = true;
    }
    if (playing) {
      if (!way.length) clock += dt;
      follow(way[0] ?? tour.at(clock), dt);
      if (way.length && Math.hypot(way[0].x - x, way[0].z - z) < 0.3) way.shift();
      changed = true;
    } else if (move(dt)) changed = true;
    if (!still.matches) light.time.value += dt;
    // A gentle rise and fall with each step.
    lift = still.matches ? 0 : Math.sin((walked / 0.68) * Math.PI * 2) * 0.008 * Math.min(1, speed.length() + +playing * 0.6);
    sound.update(true, () => ({ time: light.time.value, x, z, yaw, steps: walked, night: light.night.value }));
    if (mirror.tick()) changed = true;
    // Only the juniper moves while nobody does; thirty pictures a second are enough for it.
    if (!changed && (still.matches || now - drawn < 32)) return;
    drawn = now;
    changed = false;
    aim();
    render(scene);
  }

  const point = (e: PointerEvent) => new Vector2(e.clientX, e.clientY);
  const gap = () => {
    const [a, b] = [...pointers.values()];
    return a && b ? a.distanceTo(b) : 0;
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (!settings.hidden && more.offsetParent) open(false);
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, point(e));
    tap = pointers.size === 1 ? { at: point(e), when: e.timeStamp } : null;
    spread = gap();
  });
  canvas.addEventListener('pointermove', (e) => {
    const from = pointers.get(e.pointerId);
    if (!from) return;
    const to = point(e);
    if (tap && tap.at.distanceTo(to) < 5) return;
    if (tap) setPlaying(false);
    tap = null;
    pointers.set(e.pointerId, to);
    if (pointers.size === 2) {
      const next = gap();
      if (spread > 4) zoom = clamp((zoom * next) / spread, 0.8, 4);
      spread = next;
    } else {
      const k = (2 * Math.tan(degToRad(camera.fov) / 2)) / canvas.clientHeight;
      yaw += (to.x - from.x) * k;
      pitch = clamp(pitch + (to.y - from.y) * k, -1.35, 1.35);
    }
    changed = true;
  });
  const ray = new Vector3();
  function release(e: PointerEvent) {
    if (!pointers.delete(e.pointerId)) return;
    spread = gap();
    if (!tap || e.type !== 'pointerup' || e.timeStamp - tap.when > 350) return;
    tap = null;
    setPlaying(false);
    // March along the ray until it meets the ground.
    ray.set((e.clientX / canvas.clientWidth) * 2 - 1, 1 - (e.clientY / canvas.clientHeight) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    for (let d = 0.6; d < 26; d += 0.05) {
      const px = camera.position.x + ray.x * d,
        pz = camera.position.z + ray.z * d;
      if (camera.position.y + ray.y * d > height(walk, px, pz)) continue;
      if (room(walk, px, pz) > 0.1) goal = { x: px, z: pz };
      break;
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(type, release);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom = clamp(zoom * Math.exp(-e.deltaY * (e.deltaMode ? 0.04 : 0.0015)), 0.8, 4);
      changed = true;
    },
    { passive: false },
  );
  const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement && e.code !== 'Space' && !/^Key/.test(e.code);
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
    if (/^(Key[WASD]|Arrow\w+|Shift\w+)$/.test(e.code)) {
      keys.add(e.code);
      if (!e.code.startsWith('Shift')) setPlaying(false);
      if (e.code.startsWith('Arrow')) e.preventDefault();
    } else if (e.repeat) return;
    else if (e.code === 'Space') {
      if (e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      setPlaying(!playing);
    } else if (e.code === 'KeyR') {
      setPlaying(false);
      stand();
    } else if (e.code === 'KeyM') find('sound').click();
    else if (e.code === 'KeyH') document.body.classList.toggle('quiet');
    else if (/^Digit\d$/.test(e.code)) go((Number(e.code[5]) + 9) % 10);
    else if (e.code === 'Escape') {
      if (more.offsetParent) open(false);
      document.body.classList.remove('quiet');
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  for (const type of ['visibilitychange', 'study-visibility'])
    document.addEventListener(type, () => {
      keys.clear();
      changed = true;
    });
  new ResizeObserver(resize).observe(canvas);
  still.addEventListener('change', () => (changed = true));

  views.forEach((v, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = v.name;
    button.dataset.view = v.id;
    button.addEventListener('click', () => go(i));
    find('views').append(button);
  });
  play.addEventListener('click', () => setPlaying(!playing));
  find('prev').addEventListener('click', () => go(index - 1));
  find('next').addEventListener('click', () => go(index + 1));
  more.addEventListener('click', () => open(!!settings.hidden));
  time.min = String(FIRST);
  time.max = String(LAST);
  time.addEventListener('input', () => setMinutes(time.valueAsNumber));

  resize();
  index = Math.max(0, views.findIndex((v) => v.id === query.get('view')));
  stand();
  const minutes = Number(query.get('time') ?? DUSK);
  setMinutes(Number.isFinite(minutes) ? clamp(minutes, FIRST, LAST) : DUSK);
  aim();
  await render.prepare(scene);
  if (stopped) return;
  // Twice, so that windows in the picture mirror something too.
  mirror.now();
  mirror.now();
  render(scene);
  await settled(renderer.getContext() as WebGL2RenderingContext);
  if (stopped) return;
  bar.hidden = false;
  loading.classList.add('gone');
  // The gallery shows its speaker once this is closed for good, so close it after the fade.
  setTimeout(() => {
    if (!stopped) loading.hidden = true;
  }, 500);
  document.body.dataset.ready = '';
  if (import.meta.env.DEV)
    Object.assign(window, {
      lane: {
        renderer,
        scene,
        light,
        /** Where the visitor stands, for checks in development. */
        pose: () => ({ x, z, yaw, pitch, fov: camera.fov, playing, clock, room: room(walk, x, z) }),
        /** Match a photograph: a solved camera in the model's own axes. */
        photo(R: number[][], C: number[], f: number, h: number, minutes: number) {
          setMinutes(minutes);
          mirror.now();
          frozen = true;
          resize();
          camera.position.set(C[0], C[2], -C[1]);
          const turn = (r: number[]) => new Vector3(r[0], r[2], -r[1]);
          camera.matrixAutoUpdate = false;
          camera.matrixWorldAutoUpdate = false;
          camera.matrixWorld.makeBasis(turn(R[0]), turn(R[1]).negate(), turn(R[2]).negate()).setPosition(camera.position);
          camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
          camera.fov = radToDeg(2 * Math.atan(h / 2 / f));
          camera.updateProjectionMatrix();
          render(scene);
        },
      },
    });
  requestAnimationFrame(frame);
}

start().catch((error: unknown) => {
  console.error(error);
  stop('The lane could not be opened. Reload in a recent version of Chrome, Safari, Edge or Firefox.');
});
