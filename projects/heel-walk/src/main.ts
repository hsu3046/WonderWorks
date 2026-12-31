// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {ACESFilmicToneMapping, HalfFloatType, MathUtils, PCFShadowMap, PerspectiveCamera, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget} from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {smoothEdges, warm} from '../runtime/quality';
import {early, HOLD, readExtra, solve, tuned, type Walk} from './gait.ts';
import {makeMusic} from './music.ts';
import {inGallery, showRecording, wanted} from './recording.ts';
import {Rig} from './rig.ts';
import {makeRule, Trace} from './set.ts';
import {simulate, type Soft} from './soft.ts';
import {Stage} from './stage.ts';
import {Walker} from './walker.ts';
import './style.css';

type Kind = 'two' | 'full';
type Who = 'tuned' | 'early';
type Angle = 'front' | 'side' | 'back' | 'feet';
type View = Angle | 'show';
interface Take {walk: Walk; trace: Trace; soft?: Soft; work?: Promise<void>}
const get = <T extends Element>(q: string): T => document.querySelector<T>(q)!;
const canvas = get<HTMLCanvasElement>('#view'), note = get<HTMLOutputElement>('#note'), desk = get<HTMLElement>('.desk'), tags = get<HTMLElement>('.tags');
const play = get<HTMLButtonElement>('#play'), compare = get<HTMLButtonElement>('#compare'), lines = get<HTMLButtonElement>('#lines'), sound = get<HTMLButtonElement>('#sound');
const time = get<HTMLInputElement>('#time'), clock = get<HTMLOutputElement>('#clock'), chart = get<SVGSVGElement>('#steps');
const asked = new URLSearchParams(location.search);

const angles: Record<Angle, {yaw: number; pitch: number; height: number; tall: number}> = {
  front: {yaw: 0, pitch: .05, height: .9, tall: 2.02}, side: {yaw: -Math.PI / 2, pitch: .04, height: .9, tall: 2.02}, back: {yaw: Math.PI - .5, pitch: .06, height: .9, tall: 2.02}, feet: {yaw: -1.32, pitch: .1, height: .17, tall: .62},
};

/** The cuts of the show, as parts of one round: from where each picture starts to where it ends. A round has twenty beats, and every cut falls on one. */
const shots: readonly {until: number; from: (typeof angles)[Angle]; to: (typeof angles)[Angle]}[] = [
  {until: .2, from: {yaw: 0, pitch: .02, height: 1.02, tall: 2.95}, to: {yaw: 0, pitch: .03, height: .96, tall: 2.35}},
  {until: .4, from: {yaw: -1.5, pitch: .08, height: .18, tall: .72}, to: {yaw: -1.02, pitch: .1, height: .15, tall: .52}},
  {until: .5, from: {yaw: -1.86, pitch: .02, height: .95, tall: 2.3}, to: {yaw: -1.42, pitch: .03, height: .94, tall: 2.05}},
  {until: .6, from: {yaw: 2.5, pitch: .05, height: .98, tall: 2.35}, to: {yaw: 2.74, pitch: .07, height: .98, tall: 2.5}},
  {until: 1, from: {yaw: .34, pitch: .02, height: .92, tall: 2.5}, to: {yaw: 0, pitch: .03, height: .93, tall: 2.08}},
];

let drawing = false;
async function start(): Promise<void> {
  const renderer = new WebGLRenderer({canvas}); drawing = true;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, stage = new Stage(renderer, still), {scene} = stage, camera = new PerspectiveCamera(24, 1, .05, 60), rule = makeRule();
  stage.see(camera); scene.add(rule);
  const walker = await Walker.load(new URL('./walker.glb', document.baseURI).href);
  scene.add(walker);

  const solved = new Map<string, Take>();
  const take = (who: Who, kind: Kind): Take => {
    const key = who + kind; let found = solved.get(key);
    if (!found) {
      const walk = solve((who === 'tuned' ? tuned : early)(kind)), trace = new Trace(walk, who === 'tuned' ? 0xff3a2c : 0xc9d2da);
      scene.add(trace); solved.set(key, found = {walk, trace});
    }
    return found;
  };
  // Cloth and hair take about a second. The work is cut into slices so that the page stays alive, one walk after the other.
  let queue = Promise.resolve();
  const dress = (who: Who, kind: Kind, tell?: (done: number) => void): Promise<void> => {
    const it = take(who, kind);
    return it.work ??= queue = queue.then(async () => {
      const work = simulate(it.walk, new Rig());
      for (let from = performance.now(), step = work.next(); ; step = work.next()) {
        if (step.done) { it.soft = step.value; return; }
        if (performance.now() - from > 12) { tell?.(step.value); await new Promise(next => { setTimeout(next); }); from = performance.now(); }
      }
    });
  };

  const state = {
    t: Number(asked.get('t')) || 0, speed: Number(asked.get('speed')) || 1, kind: (asked.get('walk') === 'two' ? 'two' : 'full') as Kind,
    paused: asked.has('t') || still, compare: asked.has('compare'), lines: asked.has('bones'),
    yaw: 0, pitch: 0, height: 0, tall: 0, zoom: 1,
  };
  let goal: (typeof angles)[Angle] = angles.front, travelling = false, directed = false, pending = 0, last = 0;
  const length = (): number => take('tuned', state.kind).walk.plan.duration;

  function face(view: View, now = false): void {
    directed = view === 'show'; if (directed) { travelling = false; state.zoom = 1; wake(); return; }
    const angle = view as Angle;
    // Take the short way round.
    const {yaw} = angles[angle];
    goal = {...angles[angle], yaw: state.yaw + MathUtils.euclideanModulo(yaw - state.yaw + Math.PI, Math.PI * 2) - Math.PI};
    state.zoom = 1; travelling = !now;
    if (now) Object.assign(state, goal);
    wake();
  }
  const target = new Vector3();
  // Lights spill a little into the picture around them. Both halves of a comparison pass through the same buffers.
  const composer = new EffectComposer(renderer, new WebGLRenderTarget(4, 4, {type: HalfFloatType})), size = new Vector2();
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new Vector2(4, 4), .16, .42, 1.05)); composer.addPass(new OutputPass()); smoothEdges(composer);
  function fit(width: number, height: number): void {
    if (size.x === width && size.y === height) return;
    size.set(width, height); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(width, height); stage.size(width * renderer.getPixelRatio(), height * renderer.getPixelRatio());
  }
  function shoot(who: Who, x: number, width: number, height: number): void {
    const {walk, trace, soft} = take(who, state.kind); if (!soft) return;
    for (const [key, item] of solved) item.trace.visible = key === who + state.kind;
    walker.show(walk, soft, state.t); trace.show(state.t, state.lines);
    // Shoes reach further ahead of the hips than behind them.
    const ahead = .1 * MathUtils.clamp((.5 - state.height) / .3, 0, 1);
    target.set(readExtra(walk, 'followX', state.t) * .4, state.height, readExtra(walk, 'followZ', state.t) + ahead);
    camera.aspect = width / height;
    // The desk covers the bottom, so aim a little lower than the middle of the free part.
    const free = Math.max(.45, 1 - (desk.offsetHeight + 24) / height), top = state.height > .5 ? .03 : 0;
    const tall = Math.max(state.tall * (tags.hidden ? 1 : 1.07) / free, state.tall > 1 ? .8 / camera.aspect : Math.max(.72 / camera.aspect, Math.min(.98 / camera.aspect, 1.3))) / state.zoom;
    const far = tall / 2 / Math.tan(MathUtils.degToRad(camera.fov / 2)), c = Math.cos(state.pitch);
    camera.position.set(Math.sin(state.yaw) * c, Math.sin(state.pitch), Math.cos(state.yaw) * c).multiplyScalar(far).add(target);
    camera.position.y = Math.max(.03, camera.position.y); camera.lookAt(target);
    camera.setViewOffset(width, height, 0, height * ((1 - free) / 2 - top), width, height);
    rule.visible = state.lines; stage.light(walk, state.t, state.lines); fit(width, height); stage.draw(renderer, camera, far);
    renderer.setViewport(x, 0, width, height); renderer.setScissor(x, 0, width, height); composer.render();
  }
  /** In the show the time alone decides where the camera is. */
  function direct(): void {
    const part = state.t / (length() + HOLD), at = shots.findIndex(shot => part < shot.until), shot = shots.at(at)!, begin = at > 0 ? shots[at - 1]!.until : 0;
    const k = MathUtils.smootherstep((part - begin) / (shot.until - begin), -.35, 1.2);
    for (const key of ['yaw', 'pitch', 'height', 'tall'] as const) state[key] = MathUtils.lerp(shot.from[key], shot.to[key], k);
  }
  function draw(): void {
    if (directed) direct();
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const both = state.compare && !!take('early', state.kind).soft; tags.hidden = !both;
    renderer.setScissorTest(both);
    if (both) { const half = Math.floor(w / 2); shoot('early', 0, half, h); shoot('tuned', w - half, half, h); } else shoot('tuned', 0, w, h);
  }
  function frame(now: number): void {
    pending = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    if (!take('tuned', state.kind).soft) return;
    music.update(!state.paused);
    // A round lasts whole bars, so the next one starts on the beat as well.
    if (!state.paused) { state.t += dt * state.speed + music.lead(state.t, dt, state.speed); const round = length() + HOLD; if (state.t > round) state.t -= round; }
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
  // Nothing moves behind another tab or behind the settings of the gallery. A pause made by hand stays a pause.
  const resting = (): boolean => document.hidden || !!document.querySelector('dialog[open]');
  const music = makeMusic(sound, new URL('./set-the-shape.m4a', document.baseURI).href, resting, () => {
    note.hidden = false; note.textContent = 'The music could not be loaded. The walk goes on without it.'; setTimeout(() => { note.hidden = true; }, 5000);
  });
  function wake(): void { if (!pending && !resting()) pending = requestAnimationFrame(frame); }

  function drawChart(): void {
    const {walk} = take('tuned', state.kind), {duration, plants} = walk.plan, {roll, rise: early, plan} = walk.style;
    time.max = String(duration); chart.setAttribute('viewBox', `0 0 ${duration} 44`);
    const bar = (name: string, a: number, b: number, y: number): string => {
      const from = Math.max(0, a), to = Math.min(duration, b); return to > from ? `<rect class="${name}" x="${from.toFixed(3)}" width="${(to - from).toFixed(3)}" y="${y}" height="14"/>` : '';
    };
    chart.innerHTML = plants.map((list, side) => {
      const y = side ? 26 : 4;
      return bar('lane', 0, duration, y) + list.map(p => {
        const rolled = p.reach ? p.from + roll : 0, rise = p.to - plan.overlap - early;
        return bar('heel', p.from, rolled, y) + bar('flat', rolled, rise, y) + bar('ball', rise, p.to, y);
      }).join('');
    }).join('');
  }
  function sync(): void {
    play.textContent = state.paused ? 'Play' : 'Pause';
    compare.setAttribute('aria-pressed', String(state.compare)); lines.setAttribute('aria-pressed', String(state.lines));
    void ready(); last = 0; wake();
  }
  /** Work out what the present choice needs, and say so while it takes time. */
  async function ready(): Promise<void> {
    const {kind} = state, needed: Who[] = state.compare ? ['tuned', 'early'] : ['tuned'];
    for (const who of needed) if (!take(who, kind).soft) { note.hidden = false; note.textContent = 'Working out the cloth and hair…'; await dress(who, kind); }
    if (kind === state.kind) { draw(); note.hidden = true; last = 0; wake(); }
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
  const first = (asked.get('view') ?? (still ? 'front' : 'show')) as View;
  choose('speed', [['1', '1×'], ['0.5', '½×'], ['0.25', '¼×']], String(state.speed), v => { state.speed = Number(v); });
  choose<View>('angle', [['show', 'Show'], ['front', 'Front'], ['side', 'Side'], ['back', 'Back'], ['feet', 'Shoes']], first, v => face(v));
  choose('walk', [['two', 'Two steps'], ['full', '8 seconds']], state.kind, v => { if (v !== state.kind) { state.kind = v; state.t = 0; drawChart(); sync(); } });

  // One finger or the mouse walks round the figure, two fingers or the wheel come closer.
  const held = new Map<number, {x: number; y: number}>();
  const orbit = (dx: number, dy: number): void => { travelling = directed = false; state.yaw -= dx; state.pitch = MathUtils.clamp(state.pitch + dy, -.12, 1.25); wake(); };
  const closer = (k: number): void => { directed = false; state.zoom = MathUtils.clamp(state.zoom * k, .6, 5); wake(); };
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
    else if (e.code === 'KeyC') compare.click(); else if (e.code === 'KeyB') lines.click(); else if (e.code === 'KeyM') sound.click();
    else if (typing) return;
    else if (e.key === 'ArrowLeft') orbit(-.08, 0); else if (e.key === 'ArrowRight') orbit(.08, 0);
    else if (e.key === 'ArrowUp') orbit(0, .05); else if (e.key === 'ArrowDown') orbit(0, -.05);
    else return;
    e.preventDefault();
  });
  const rest = (): void => { last = 0; if (resting()) { cancelAnimationFrame(pending); pending = 0; } else wake(); };
  document.addEventListener('visibilitychange', rest); document.addEventListener('study-visibility', rest);
  // The gallery asks for a fresh picture before it saves a photo.
  canvas.addEventListener('ww-redraw', draw);
  // A new size empties the canvas, so fill it at once, also while resting.
  new ResizeObserver(() => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); size.set(0, 0); draw(); wake();
  }).observe(get('#scene'));

  desk.hidden = false; drawChart();
  if (first === 'show') Object.assign(state, angles.front);
  face(first, true);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  await dress('tuned', state.kind, done => { note.textContent = `Working out the cloth and hair… (${Math.round(done * 100)}%)`; });
  const opening = take('tuned', state.kind); walker.show(opening.walk, opening.soft!, state.t); stage.light(opening.walk, state.t, state.lines);
  await warm(renderer, scene, camera, composer.renderTarget2);
  sync();
  // The other version is worked out quietly, so that Compare answers at once.
  void ready().then(() => dress('early', state.kind)).then(wake);
  if (import.meta.env.DEV) Object.assign(window, {walkFace: face, walkState: state, walkWake: wake, walkScene: scene, walkTake: take});
}
if (wanted) showRecording();
else start().catch((error: unknown) => {
  console.error(error);
  if (!drawing && inGallery) { showRecording(); return; }
  note.hidden = false; note.textContent = drawing ? 'The figure could not be loaded. Check the connection, then reload.' : 'This walk needs WebGL 2. Check that it is enabled, then reload.';
});
