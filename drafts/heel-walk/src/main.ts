// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {MathUtils, PCFShadowMap, PerspectiveCamera, Vector3, WebGLRenderer, ACESFilmicToneMapping} from 'three';
import {warm} from '../runtime/quality';
import {Figure, looks} from './figure.ts';
import {early, readExtra, solve, tuned, type Walk} from './gait.ts';
import {makeSet, Trace} from './set.ts';
import './style.css';

type Kind = 'two' | 'full';
type Angle = 'front' | 'side' | 'feet';
const get = <T extends Element>(q: string): T => document.querySelector<T>(q)!;
const canvas = get<HTMLCanvasElement>('#view'), note = get<HTMLOutputElement>('#note'), desk = get<HTMLElement>('.desk'), tags = get<HTMLElement>('.tags');
const play = get<HTMLButtonElement>('#play'), compare = get<HTMLButtonElement>('#compare'), lines = get<HTMLButtonElement>('#lines');
const time = get<HTMLInputElement>('#time'), clock = get<HTMLOutputElement>('#clock'), chart = get<SVGSVGElement>('#steps');
const asked = new URLSearchParams(location.search);

const angles: Record<Angle, {yaw: number; pitch: number; height: number; tall: number}> = {
  front: {yaw: 0, pitch: .05, height: .9, tall: 2.02}, side: {yaw: -Math.PI / 2, pitch: .04, height: .9, tall: 2.02}, feet: {yaw: -1.32, pitch: .1, height: .17, tall: .62},
};
const HOLD = .9;

async function start(): Promise<void> {
  const renderer = new WebGLRenderer({canvas, antialias: true});
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  const {scene, sun} = makeSet(renderer), camera = new PerspectiveCamera(24, 1, .05, 40);
  const look = looks(), actors = {tuned: new Figure(look.tuned), early: new Figure(look.early)};
  scene.add(actors.tuned, actors.early);

  const solved = new Map<string, {walk: Walk; trace: Trace}>();
  const take = (who: 'tuned' | 'early', kind: Kind): {walk: Walk; trace: Trace} => {
    const key = who + kind; let found = solved.get(key);
    if (!found) {
      const walk = solve((who === 'tuned' ? tuned : early)(kind)), trace = new Trace(walk, who === 'tuned' ? 0xb01c1a : 0x39424d);
      scene.add(trace); solved.set(key, found = {walk, trace});
    }
    return found;
  };

  const state = {
    t: Number(asked.get('t')) || 0, speed: Number(asked.get('speed')) || 1, kind: (asked.get('walk') === 'full' ? 'full' : 'two') as Kind,
    paused: asked.has('t') || matchMedia('(prefers-reduced-motion: reduce)').matches, compare: asked.has('compare'), lines: asked.has('bones'),
    yaw: 0, pitch: 0, height: 0, tall: 0, zoom: 1,
  };
  let goal: (typeof angles)[Angle] = angles.front, travelling = false, pending = 0, last = 0;
  const length = (): number => take('tuned', state.kind).walk.plan.duration;

  function face(angle: Angle, now = false): void {
    // Take the short way round.
    const {yaw} = angles[angle];
    goal = {...angles[angle], yaw: state.yaw + MathUtils.euclideanModulo(yaw - state.yaw + Math.PI, Math.PI * 2) - Math.PI};
    state.zoom = 1; travelling = !now;
    if (now) Object.assign(state, goal);
    wake();
  }
  const target = new Vector3();
  function shoot(who: 'tuned' | 'early', x: number, width: number, height: number): void {
    const {walk, trace} = take(who, state.kind);
    for (const [name, actor] of Object.entries(actors)) actor.visible = name === who;
    for (const [key, item] of solved) item.trace.visible = key === who + state.kind;
    actors[who].show(walk, state.t); trace.show(state.t, state.lines);
    target.set(readExtra(walk, 'followX', state.t) * .4, state.height, readExtra(walk, 'followZ', state.t));
    camera.aspect = width / height;
    // The desk covers the bottom, so aim a little lower than the middle of the free part.
    const free = Math.max(.45, 1 - (desk.offsetHeight + 24) / height), top = state.height > .5 ? .03 : 0;
    const tall = Math.max(state.tall / free, (state.tall > 1 ? .8 : .62) / camera.aspect) / state.zoom;
    const far = tall / 2 / Math.tan(MathUtils.degToRad(camera.fov / 2)), c = Math.cos(state.pitch);
    camera.position.set(Math.sin(state.yaw) * c, Math.sin(state.pitch), Math.cos(state.yaw) * c).multiplyScalar(far).add(target);
    camera.position.y = Math.max(.03, camera.position.y); camera.lookAt(target);
    camera.setViewOffset(width, height, 0, height * ((1 - free) / 2 - top), width, height);
    sun.target.position.set(target.x, .9, target.z); sun.position.set(target.x - 1.9, 3.9, target.z + 2.3);
    renderer.setViewport(x, 0, width, height); renderer.setScissor(x, 0, width, height);
    renderer.render(scene, camera);
  }
  function draw(): void {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setScissorTest(state.compare);
    if (state.compare) { const half = Math.floor(w / 2); shoot('early', 0, half, h); shoot('tuned', half, w - half, h); } else shoot('tuned', 0, w, h);
  }
  function frame(now: number): void {
    pending = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    if (!state.paused) { state.t += dt * state.speed; if (state.t > length() + HOLD) state.t = 0; }
    if (travelling) {
      const k = 1 - Math.exp(-dt * 7);
      for (const key of ['yaw', 'pitch', 'height', 'tall'] as const) state[key] += (goal[key] - state[key]) * k;
      if (Math.abs(goal.yaw - state.yaw) + Math.abs(goal.tall - state.tall) + Math.abs(goal.pitch - state.pitch) < .002) { Object.assign(state, goal); travelling = false; }
    }
    draw();
    const shown = Math.min(state.t, length());
    if (document.activeElement !== time || !state.paused) time.value = String(shown);
    clock.textContent = `${shown.toFixed(2)} s`;
    if (!state.paused || travelling) wake(); else last = 0;
  }
  function wake(): void { if (!pending && !document.hidden) pending = requestAnimationFrame(frame); }

  function drawChart(): void {
    const {walk} = take('tuned', state.kind), {duration, plants} = walk.plan, {roll, plan} = walk.style;
    time.max = String(duration); chart.setAttribute('viewBox', `0 0 ${duration} 44`);
    const bar = (name: string, a: number, b: number, y: number): string => {
      const from = Math.max(0, a), to = Math.min(duration, b); return to > from ? `<rect class="${name}" x="${from.toFixed(3)}" width="${(to - from).toFixed(3)}" y="${y}" height="14"/>` : '';
    };
    chart.innerHTML = plants.map((list, side) => {
      const y = side ? 26 : 4;
      return bar('lane', 0, duration, y) + list.map(p => {
        const rolled = p.reach ? p.from + roll : 0, rise = p.to - plan.overlap - .2;
        return bar('heel', p.from, rolled, y) + bar('flat', rolled, rise, y) + bar('ball', rise, p.to, y);
      }).join('');
    }).join('');
  }
  function sync(): void {
    play.textContent = state.paused ? 'Play' : 'Pause';
    compare.setAttribute('aria-pressed', String(state.compare)); lines.setAttribute('aria-pressed', String(state.lines)); tags.hidden = !state.compare;
    last = 0; wake();
  }
  function choose<T extends string>(id: string, options: readonly (readonly [T, string])[], first: T, pick: (value: T) => void): void {
    const set = get<HTMLFieldSetElement>('#' + id);
    for (const [value, text] of options) {
      const label = document.createElement('label'), input = document.createElement('input'), span = document.createElement('span');
      input.type = 'radio'; input.name = id; input.value = value; input.checked = value === first; span.textContent = text;
      // Pressing the chosen view again returns to it after the camera was moved.
      input.onclick = () => pick(value); input.onchange = () => pick(value);
      label.append(input, span); set.append(label);
    }
  }
  const toggle = (): void => { if (state.paused && state.t >= length()) state.t = 0; state.paused = !state.paused; sync(); };
  play.onclick = toggle;
  compare.onclick = () => { state.compare = !state.compare; sync(); };
  lines.onclick = () => { state.lines = !state.lines; sync(); };
  time.oninput = () => { state.t = time.valueAsNumber; state.paused = true; sync(); };
  choose('speed', [['1', '1×'], ['0.5', '½×'], ['0.25', '¼×']], String(state.speed), v => { state.speed = Number(v); });
  choose('angle', [['front', 'Front'], ['side', 'Side'], ['feet', 'Shoes']], (asked.get('view') ?? 'front') as Angle, v => face(v));
  choose('walk', [['two', 'Two steps'], ['full', '8 seconds']], state.kind, v => { if (v !== state.kind) { state.kind = v; state.t = 0; drawChart(); wake(); } });

  // One finger or the mouse walks round the figure, two fingers or the wheel come closer.
  const held = new Map<number, {x: number; y: number}>();
  const orbit = (dx: number, dy: number): void => { travelling = false; state.yaw -= dx; state.pitch = MathUtils.clamp(state.pitch + dy, -.12, 1.25); wake(); };
  const closer = (k: number): void => { state.zoom = MathUtils.clamp(state.zoom * k, .6, 5); wake(); };
  canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); held.set(e.pointerId, {x: e.clientX, y: e.clientY}); };
  canvas.onpointermove = e => {
    const was = held.get(e.pointerId); if (!was) return;
    const other = [...held].find(([id]) => id !== e.pointerId)?.[1];
    if (other) closer(Math.hypot(e.clientX - other.x, e.clientY - other.y) / Math.max(20, Math.hypot(was.x - other.x, was.y - other.y)));
    else orbit((e.clientX - was.x) * .006, (e.clientY - was.y) * .005);
    held.set(e.pointerId, {x: e.clientX, y: e.clientY});
  };
  canvas.onpointerup = canvas.onpointercancel = e => { held.delete(e.pointerId); };
  canvas.addEventListener('wheel', e => { e.preventDefault(); closer(Math.exp(-e.deltaY * .0012)); }, {passive: false});
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const typing = e.target instanceof HTMLInputElement, pressed = e.target instanceof HTMLButtonElement;
    const frameStep = (d: number): void => { state.t = MathUtils.clamp(state.t + d / 60, 0, length()); state.paused = true; sync(); };
    if (e.code === 'Space' && !pressed) { if (!e.repeat) toggle(); }
    else if (e.code === 'Comma') frameStep(-1); else if (e.code === 'Period') frameStep(1);
    else if (e.code === 'KeyC') compare.click(); else if (e.code === 'KeyB') lines.click();
    else if (typing) return;
    else if (e.key === 'ArrowLeft') orbit(-.08, 0); else if (e.key === 'ArrowRight') orbit(.08, 0);
    else if (e.key === 'ArrowUp') orbit(0, .05); else if (e.key === 'ArrowDown') orbit(0, -.05);
    else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) { cancelAnimationFrame(pending); pending = 0; } else wake(); });
  new ResizeObserver(() => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); wake();
  }).observe(get('#scene'));

  desk.hidden = false; drawChart();
  face((asked.get('view') ?? 'front') as Angle, true);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  take('early', state.kind);
  actors.early.show(take('early', state.kind).walk, 0); actors.tuned.show(take('tuned', state.kind).walk, 0);
  await warm(renderer, scene, camera);
  note.hidden = true; sync();
  if (import.meta.env.DEV) Object.assign(window, {walkState: state, walkWake: wake});
}
start().catch((error: unknown) => {
  note.hidden = false; note.textContent = 'This walk needs WebGL 2. Check that it is enabled, then reload.'; console.error(error);
});
