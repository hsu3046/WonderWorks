// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {ACESFilmicToneMapping, HalfFloatType, MathUtils, PCFShadowMap, PerspectiveCamera, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget} from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {smoothEdges, warm} from '../runtime/quality';
import type {Order, Piece} from './cloth.worker.ts';
import {BEAT, readExtra, solve, tuned, type Walk} from './gait.ts';
import {askedOutfit, looks, nextOutfit, sample} from './looks.ts';
import {makeMusic} from './music.ts';
import {inGallery, showRecording, wanted} from './recording.ts';
import {Rig} from './rig.ts';
import {makeRule, Trace} from './set.ts';
import {around, BEGIN, glow} from './show.ts';
import type {Cut} from './sheets.ts';
import {hangs, justBefore, simulate, type Soft} from './soft.ts';
import {Stage} from './stage.ts';
import {Walker} from './walker.ts';
import './style.css';

type Angle = 'front' | 'side' | 'back' | 'feet';
type View = Angle | 'show';
/** Cloth on its way. `stop` ends the work on it. What was begun `at` some moment waits once it hangs, until `wear` says that she has it on. */
interface Sewn {cut: Cut; at: number | undefined; soft?: Soft; worn?: boolean; stop: () => void; wear: () => void}
/** A walk, and for every cut that hangs from her waist the cloth that goes with it. */
interface Take {walk: Walk; trace: Trace; cloth: Map<Cut, Sewn>}
const get = <T extends Element>(q: string): T => document.querySelector<T>(q)!;
const canvas = get<HTMLCanvasElement>('#view'), note = get<HTMLOutputElement>('#note'), desk = get<HTMLElement>('.desk');
const play = get<HTMLButtonElement>('#play'), lines = get<HTMLButtonElement>('#lines'), sound = get<HTMLButtonElement>('#sound');
const settings = get<HTMLElement>('#settings'), more = get<HTMLButtonElement>('#more'), tools = get<HTMLInputElement>('#tools'), repeat = get<HTMLInputElement>('#repeat');
const time = get<HTMLInputElement>('#time'), clock = get<HTMLOutputElement>('#clock'), chart = get<SVGSVGElement>('#steps');
const asked = new URLSearchParams(location.search);

const angles: Record<Angle, {yaw: number; pitch: number; height: number; tall: number}> = {
  front: {yaw: 0, pitch: .05, height: .9, tall: 2.02}, side: {yaw: -Math.PI / 2, pitch: .04, height: .9, tall: 2.02}, back: {yaw: Math.PI - .12, pitch: .06, height: .9, tall: 2.02}, feet: {yaw: -1.32, pitch: .1, height: .17, tall: .62},
};

/** Front and back go round with her when she turns. The side view stays where the guests sit, for on the other side is a wall. */
const halves: Record<Angle, -1 | 0 | 1> = {front: -1, side: 0, back: 1, feet: 0};

/** The cuts of the show, in beats: where each picture ends, and from where to where the camera goes in it. Every cut falls on a beat. */
type Place = (typeof angles)[Angle];
interface Shot {until: number; from: Place; to: Place}
const shots: readonly Shot[] = [
  // Out: along the rails, round the corner behind her, a shape in the gate, the shoes, the whole figure, the guests, and up to the end of the runway.
  {until: 7, from: {yaw: 1.6, pitch: .02, height: .99, tall: 2.5}, to: {yaw: 1.46, pitch: .03, height: .98, tall: 2.1}},
  {until: 11, from: {yaw: -2.62, pitch: .05, height: 1.02, tall: 2.3}, to: {yaw: -3.08, pitch: .04, height: 1.04, tall: 2.6}},
  {until: 14, from: {yaw: 0, pitch: .01, height: 1.12, tall: 3.2}, to: {yaw: 0, pitch: .03, height: 1, tall: 2.6}},
  {until: 18, from: {yaw: -1.3, pitch: .08, height: .18, tall: .72}, to: {yaw: -1.05, pitch: .1, height: .15, tall: .54}},
  {until: 22, from: {yaw: -1.8, pitch: .02, height: .96, tall: 2.35}, to: {yaw: -1.42, pitch: .03, height: .95, tall: 2.1}},
  {until: 26, from: {yaw: 2.5, pitch: .05, height: .99, tall: 2.4}, to: {yaw: 2.74, pitch: .07, height: .99, tall: 2.55}},
  {until: 32, from: {yaw: .3, pitch: .02, height: .95, tall: 2.6}, to: {yaw: .06, pitch: .03, height: .95, tall: 2.25}},
  // The poses: a hand on the hip, closer to the other one, both hands on the hips from a little below, and round. The hall behind her is dark, so the
  // lamps or the gate stay in every one of these pictures. Without them it looked as if somebody had put out the light just when the cameras flash.
  {until: 36, from: {yaw: .06, pitch: .03, height: .95, tall: 2.25}, to: {yaw: -.25, pitch: .02, height: 1.02, tall: 1.95}},
  {until: 40.5, from: {yaw: .13, pitch: .02, height: 1.1, tall: 1.7}, to: {yaw: -.02, pitch: .03, height: 1.14, tall: 1.42}},
  {until: 46, from: {yaw: .27, pitch: -.02, height: .95, tall: 2.4}, to: {yaw: .12, pitch: .01, height: .97, tall: 2.15}},
  {until: 50, from: {yaw: -.24, pitch: .05, height: .97, tall: 2.45}, to: {yaw: -.46, pitch: .04, height: .97, tall: 2.3}},
  // She walks out of the turn and looks at the guests over her shoulder. Then back the way she came and through the gate.
  {until: 53, from: {yaw: -.72, pitch: .03, height: 1.08, tall: 1.75}, to: {yaw: -.52, pitch: .03, height: 1.02, tall: 2.1}},
  {until: 56, from: {yaw: -1.15, pitch: .09, height: .17, tall: .6}, to: {yaw: -1.6, pitch: .08, height: .17, tall: .68}},
  {until: 61, from: {yaw: Math.PI + .3, pitch: .03, height: .97, tall: 2.6}, to: {yaw: Math.PI + .08, pitch: .02, height: .98, tall: 2.2}},
  {until: 65, from: {yaw: 1.72, pitch: .02, height: .97, tall: 2.4}, to: {yaw: 1.42, pitch: .02, height: .98, tall: 2.2}},
  {until: 70, from: {yaw: -.26, pitch: .03, height: .98, tall: 2.35}, to: {yaw: 0, pitch: .01, height: 1.1, tall: 3}},
];

let drawing = false;
async function start(): Promise<void> {
  const renderer = new WebGLRenderer({canvas}); drawing = true;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, stage = new Stage(renderer, still), {scene} = stage, camera = new PerspectiveCamera(24, 1, .05, 60), rule = makeRule();
  stage.see(camera); scene.add(rule);
  const from = (file: string): string => new URL(file, document.baseURI).href, [walker] = await Promise.all([Walker.load({coat: [from('./walker.glb'), from('./parts.webp')], top: [from('./dress.glb'), from('./dress-parts.webp')], hand: from('./hand.glb')}), stage.crowd.load(from('./guests.glb')), stage.backstage.load(from('./backstage.glb'), from('./surfaces.webp'))]);
  scene.add(walker);

  const walk = solve(tuned('full')), show: Take = {walk, trace: new Trace(walk, 0xff3a2c), cloth: new Map()};
  scene.add(show.trace);
  /** Cloth and hair of one cut, worked out beside the page: for the whole show, or `at` some moment for somebody who changes her clothes there. */
  const sew = (cut: Cut, at?: number): Sewn => {
    const worker = new Worker(new URL('./cloth.worker.ts', import.meta.url), {type: 'module'}); let given = true;
    const it: Sewn = {cut, at, stop: () => { given = false; worker.terminate(); }, wear: () => { if (!it.worn) { it.worn = true; worker.postMessage('worn'); } }};
    worker.onmessage = ({data: {rate, frames, first, from, count, data}}: MessageEvent<Piece>) => {
      const soft = it.soft ??= {rate, frames, first, ready: first, count, data: new Float32Array((frames - first) * count * 3)};
      soft.data.set(data, (from - first) * count * 3); soft.ready = from + data.length / count / 3;
      if (soft.ready === frames) worker.terminate();
      arrived();
    };
    // Without a worker the page does it itself, in slices.
    worker.onerror = event => {
      event.preventDefault(); worker.terminate(); const work = simulate(walk, new Rig(), cut, at === undefined ? 0 : justBefore(at));
      const slice = (): void => { if (!given) return; let over = false; for (const from = performance.now(); !over && performance.now() - from < 12;) { const step = work.next(); it.soft = step.value; over = !!step.done; } arrived(); if (!over) setTimeout(slice); };
      slice();
    };
    worker.postMessage({cut, at} satisfies Order); return it;
  };
  /** That takes a few seconds, and she sets out as soon as the beginning is there. */
  const dress = (cut: Cut): void => { if (!show.cloth.has(cut)) show.cloth.set(cut, sew(cut)); };
  /** What hangs from her waist now, or in the round after this one. */
  const cutOf = (outfit: number): Cut => looks[outfit]!.skirt?.cut ?? (looks[outfit]!.plain ? 'none' : 'coat'), cutNow = (): Cut => cutOf(state.outfit), cutNext = (): Cut => cutOf(nextOutfit(state.outfit));
  /** Once this outfit is worked out, begin with the next one, so that nobody waits between two rounds. One whole show of cloth takes some fifty megabytes, so all six cuts are kept only where memory is plenty, and on a phone none but these two. */
  const prepare = (): void => {
    const {cloth} = show, soft = clothAt(cutNow(), state.t); if (!soft || soft.ready < soft.frames) return;
    const small = matchMedia('(pointer: coarse)').matches, spare = small ? 0 : 'deviceMemory' in navigator && Number(navigator.deviceMemory) >= 8 ? 6 : 2; for (const [cut, it] of cloth) if (cut !== cutNow() && cut !== cutNext() && cloth.size > spare + (cloth.has(cutNext()) ? 2 : 1)) { it.stop(); cloth.delete(cut); }
    dress(cutNext()); walker.ready(looks[nextOutfit(state.outfit)]!);
    // Cloth that begins half way is no use to somebody who goes back in time.
    const next = cloth.get(cutNext())!.soft; if (!small && next && next.ready === next.frames) dress(cutNow());
  };
  /** Cloth that was begun half way: what she has on, and what hangs ready for her while somebody looks through the outfits. */
  let hers: Sewn | undefined; const rail = new Map<Cut, Sewn>();
  const clothAt = (cut: Cut, t: number): Soft | undefined => [hers?.cut === cut ? hers : undefined, rail.get(cut), show.cloth.get(cut)].find(it => it?.soft && hangs(it.soft, t))?.soft;
  /** Whether the picture of the moment `t` can be drawn. */
  const ready = (t: number): boolean => !!clothAt(cutNow(), t);

  const state = {
    // Whoever asked for less motion begins with a picture of her at the end of the runway.
    t: Number(asked.get('t')) || (still ? 34 * BEAT : 0), speed: Number(asked.get('speed')) || 1,
    paused: asked.has('t') || still, lines: asked.has('bones'),
    // `yaw` counts from her own direction once a view was chosen that keeps to her, and from the hall in the show.
    yaw: 0, pitch: 0, height: 0, tall: 0, zoom: 1, keeps: undefined as Angle | undefined, /** How far the picture was pushed away from her, in metres, seen from where her own angle starts. */ moved: new Vector3(),
    // `from` is where this round began: backstage the first time, and later just inside the gate.
    from: 0, outfit: askedOutfit(asked.get('look')),
  };
  /** Whether the show has begun, and whether it waits for cloth. */
  let begun = false, awaited = true;
  /** The outfit that somebody picked and that does not hang yet. Until then, about a second while she walks, she keeps on what she wears. */
  let picked: number | undefined;
  /** Every time she comes out again she wears the next outfit, and its button says so. */
  const change = (outfit: number): void => {
    state.outfit = outfit; picked = undefined; walker.dress(looks[outfit]!);
    // Somebody picked it so shortly before the end of a round that it does not hang yet: then only what comes now is worked out.
    if (!ready(state.t)) { if (begun && state.t > 1) { hers?.stop(); hers = sew(cutNow(), state.t); hers.wear(); } else dress(cutNow()); }
    const button = document.querySelector<HTMLInputElement>(`#outfit input[value="${outfit + 1}"]`); if (button) button.checked = true;
  };
  function pick(outfit: number): void {
    picked = outfit; const cut = cutOf(outfit), {t} = state;
    if (!begun) { change(outfit); return; }
    if (!clothAt(cut, t)) {
      // She walks on meanwhile, so it must not wait for her at the moment where it was begun, but catch up with her. On a busy
      // computer that takes a while, and begun anew each time it would never get there.
      let it = rail.get(cut); if (!it || it.at! > t || t - it.at! > (it.worn ? 8 : 2)) { it?.stop(); rail.set(cut, it = sew(cut, t)); } it.wear(); return;
    }
    // What she wore is of no use any more, unless the new outfit is cut alike.
    if (hers?.cut !== cut) { hers?.stop(); hers = undefined; }
    const it = rail.get(cut); if (it?.soft && hangs(it.soft, t)) { hers?.stop(); hers = it; rail.delete(cut); it.wear(); }
    change(outfit); draw(); wake(); browse();
  }
  /** While the settings are open the show rests. That is the time to hang up one of each cut, as it would fall at this moment. */
  function browse(): void {
    const open = !!document.querySelector('dialog[open] #outfit');
    if (!open) { for (const [cut, it] of rail) if (picked === undefined || cut !== cutOf(picked)) { it.stop(); rail.delete(cut); } return; }
    if (!begun) return;
    // Two at a time where there is little room, and otherwise all of them at once.
    let free = matchMedia('(pointer: coarse)').matches ? 2 : Math.max(2, navigator.hardwareConcurrency - 2); for (const it of rail.values()) if (!it.soft) free--;
    for (const cut of new Set(looks.map((_, i) => cutOf((state.outfit + i) % looks.length)))) if (free > 0 && !clothAt(cut, state.t) && !rail.has(cut)) { rail.set(cut, sew(cut, state.t)); free--; }
  }
  /** More cloth has come. */
  function arrived(): void { if (picked !== undefined) pick(picked); browse(); if (awaited) wake(); }
  change(state.outfit);
  let goal: (typeof angles)[Angle] = angles.front, travelling = false, directed = false, pending = 0, last = 0;
  const round = (): number => walk.plan.duration;
  /** Where the camera's own angle starts to count. */
  const base = (): number => state.keeps ? around(walk, state.t, halves[state.keeps]) : 0;

  function face(view: View, now = false): void {
    directed = view === 'show'; if (directed) { travelling = false; state.keeps = undefined; state.zoom = 1; state.moved.set(0, 0, 0); wake(); return; }
    const angle = view as Angle, before = base(); state.keeps = angle; state.yaw += before - base();
    // Take the short way round.
    const {yaw} = angles[angle];
    goal = {...angles[angle], yaw: state.yaw + MathUtils.euclideanModulo(yaw - state.yaw + Math.PI, Math.PI * 2) - Math.PI};
    state.zoom = 1; travelling = !now;
    if (now) { Object.assign(state, goal); state.moved.set(0, 0, 0); }
    wake();
  }
  const target = new Vector3(), aside = new Vector3(), UP = new Vector3(0, 1, 0);
  // Lights spill a little into the picture around them.
  const composer = new EffectComposer(renderer, new WebGLRenderTarget(4, 4, {type: HalfFloatType})), size = new Vector2();
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new Vector2(4, 4), .16, .42, 1.05)); composer.addPass(new OutputPass()); smoothEdges(composer);
  function fit(width: number, height: number): void {
    if (size.x === width && size.y === height) return;
    size.set(width, height); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(width, height); stage.size(width * renderer.getPixelRatio(), height * renderer.getPixelRatio());
  }
  function shoot(width: number, height: number): void {
    const {trace} = show, t = MathUtils.clamp(state.t, 0, walk.plan.duration);
    walker.show(walk, clothAt(cutNow(), t)!, t); trace.show(t, state.lines, state.lines || tools.checked);
    // Shoes reach further ahead of the hips than behind them.
    const ahead = .1 * MathUtils.clamp((.5 - state.height) / .3, 0, 1), turned = readExtra(walk, 'turned', t);
    // On the runway the camera does not sway along with her hips. Backstage it goes with her.
    const x = readExtra(walk, 'followX', t);
    target.set(x - .6 * MathUtils.clamp(x, -.2, .2), state.height, readExtra(walk, 'followZ', t) + ahead * Math.cos(turned)); target.x += ahead * Math.sin(turned);
    camera.aspect = width / height;
    // The desk covers the bottom, so aim a little lower than the middle of the free part.
    const free = Math.max(.45, 1 - (desk.offsetHeight + 24) / height), top = state.height > .5 ? .03 : 0;
    const tall = Math.max(state.tall / free, state.tall > 1 ? .8 / camera.aspect : Math.max(.72 / camera.aspect, Math.min(.98 / camera.aspect, 1.3))) / state.zoom;
    const far = tall / 2 / Math.tan(MathUtils.degToRad(camera.fov / 2)), c = Math.cos(state.pitch);
    const turn = base(), yaw = state.yaw + turn; target.add(aside.copy(state.moved).applyAxisAngle(UP, turn));
    camera.position.set(Math.sin(yaw) * c, Math.sin(state.pitch), Math.cos(yaw) * c).multiplyScalar(far).add(target);
    camera.position.y = Math.max(.03, camera.position.y); camera.lookAt(target);
    camera.setViewOffset(width, height, 0, height * ((1 - free) / 2 - top), width, height);
    rule.visible = state.lines; rule.position.z = walk.plan.bend ? BEGIN : walk.plan.plants[0][0]!.z; renderer.toneMappingExposure = 1.05 * glow(walk.plan, t, state.from); stage.light(walk, t, state.lines); fit(width, height); stage.draw(renderer, camera);
    composer.render();
  }
  /** In the show the time alone decides where the camera is. */
  function direct(): void {
    // A round that begins at the gate begins with the picture of the gate.
    const first = state.from / BEAT, list = shots.filter(({until}) => until > first + 1), beat = state.t / BEAT, at = list.findIndex(shot => beat < shot.until), shot = list.at(at)!, begin = at > 0 ? list[at - 1]!.until : first;
    const k = MathUtils.smootherstep((beat - begin) / (shot.until - begin), -.35, 1.2);
    for (const key of ['yaw', 'pitch', 'height', 'tall'] as const) state[key] = MathUtils.lerp(shot.from[key], shot.to[key], k);
  }
  function draw(): void {
    if (!begun || !ready(state.t)) return;
    if (directed) direct();
    // A page that is folded away has no size, and nothing can be drawn into a picture without one.
    if (canvas.clientWidth && canvas.clientHeight) shoot(canvas.clientWidth, canvas.clientHeight);
  }
  function frame(now: number): void {
    pending = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    let next = state.t;
    if (!state.paused) {
      next += dt * state.speed + music.lead(state.t, dt, state.speed);
      // Whole bars lie between two rounds, so the next one starts on the beat as well. Without a next one she waits backstage for her sign.
      if (next >= round()) {
        const {again} = walk.plan; state.from = repeat.checked ? again : 0; next += state.from - round();
        hers?.stop(); hers = undefined; state.t = next; change(picked ?? nextOutfit(state.outfit));
        if (!repeat.checked) { next = BEAT; state.paused = true; sync(); }
      }
    }
    if (awaited === ready(next)) { awaited = !awaited; note.hidden = !awaited; note.textContent = 'Working out the cloth and hair…'; }
    const landing = walk.plan.landings.find(({t}) => state.t < t && t <= next);
    music.update(!state.paused && !awaited, landing?.side);
    if (awaited) { last = 0; return; }
    state.t = next; prepare();
    if (travelling) {
      const k = 1 - Math.exp(-dt * 7);
      for (const key of ['yaw', 'pitch', 'height', 'tall'] as const) state[key] += (goal[key] - state[key]) * k;
      state.moved.multiplyScalar(1 - k);
      if (Math.abs(goal.yaw - state.yaw) + Math.abs(goal.tall - state.tall) + Math.abs(goal.pitch - state.pitch) + state.moved.length() < .002) { Object.assign(state, goal); state.moved.set(0, 0, 0); travelling = false; }
    }
    draw();
    if (document.activeElement !== time || !state.paused) time.value = String(state.t);
    clock.textContent = `${state.t.toFixed(2)} s`;
    if (!state.paused || travelling) wake(); else last = 0;
  }
  // Nothing moves behind another tab or behind the settings of the gallery. A pause made by hand stays a pause.
  const resting = (): boolean => document.hidden || !!document.querySelector('dialog[open]');
  const music = makeMusic(sound, new URL('./set-the-shape.m4a', document.baseURI).href, resting, () => {
    note.hidden = false; note.textContent = 'The music could not be loaded. The walk goes on without it.'; setTimeout(() => { note.hidden = true; }, 5000);
  });
  function wake(): void { if (begun && !pending && !resting()) pending = requestAnimationFrame(frame); }

  function drawChart(): void {
    const {duration, plants} = walk.plan, {roll, rise: early, plan} = walk.style;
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
    lines.setAttribute('aria-pressed', String(state.lines));
    if (!ready(state.t)) dress(cutNow());
    last = 0; wake();
  }
  /** What the settings switch. The figure has the picture to herself until somebody asks for the timeline. */
  function arrange(): void {
    desk.classList.toggle('plain', !tools.checked);
    // The settings of the gallery lie over a picture at rest, so draw it anew by hand.
    draw(); wake();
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
  const toggle = (): void => { state.paused = !state.paused; sync(); };
  play.onclick = toggle;
  lines.onclick = () => { state.lines = !state.lines; sync(); };
  // Whoever puts the tools away puts away what they drew as well.
  tools.onchange = () => { if (!tools.checked && state.lines) { state.lines = false; sync(); } arrange(); };
  more.onclick = () => { settings.hidden = !settings.hidden; more.setAttribute('aria-expanded', String(!settings.hidden)); };
  time.oninput = () => { state.from = 0; state.t = time.valueAsNumber; state.paused = true; sync(); };
  const first = (asked.get('view') ?? (still ? 'front' : 'show')) as View;
  choose('speed', [['2', '2×'], ['1', '1×'], ['0.5', '0.5×']], String(state.speed), v => { state.speed = Number(v); });
  choose<View>('angle', [['show', 'Runway'], ['front', 'Front'], ['side', 'Side'], ['back', 'Back'], ['feet', 'Shoes']], first, v => face(v));
  choose('outfit', looks.map(({name}, i) => [String(i + 1), name] as const), String(state.outfit + 1), v => { if (Number(v) - 1 !== (picked ?? state.outfit)) pick(Number(v) - 1); });
  looks.forEach((look, i) => { get<HTMLElement>(`#outfit input[value="${i + 1}"]+span`).style.setProperty('--worn', sample(look)); });

  // One finger or the mouse walks round the figure, two fingers or the wheel come closer, and the right button pushes the picture aside.
  const held = new Map<number, {x: number; y: number}>();
  const orbit = (dx: number, dy: number): void => { travelling = directed = false; state.yaw -= dx; state.pitch = MathUtils.clamp(state.pitch + dy, -.12, 1.25); wake(); };
  const closer = (k: number): void => { directed = false; state.zoom = MathUtils.clamp(state.zoom * k, .6, 5); wake(); };
  const push = (dx: number, dy: number): void => {
    travelling = directed = false;
    // What lies as far away as she does stays under the mouse.
    const long = 2 * camera.position.distanceTo(target) * Math.tan(MathUtils.degToRad(camera.fov / 2)) / Math.max(1, canvas.clientHeight), {moved} = state;
    aside.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(-dx * long).addScaledVector(new Vector3().setFromMatrixColumn(camera.matrixWorld, 1), dy * long).applyAxisAngle(UP, -base());
    moved.add(aside); moved.y = MathUtils.clamp(moved.y, .02 - state.height, 2 - state.height); moved.x = MathUtils.clamp(moved.x, -1.4, 1.4); moved.z = MathUtils.clamp(moved.z, -1.4, 1.4);
    wake();
  };
  canvas.oncontextmenu = e => { e.preventDefault(); };
  canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); held.set(e.pointerId, {x: e.clientX, y: e.clientY}); };
  canvas.onpointermove = e => {
    const was = held.get(e.pointerId); if (!was) return;
    const other = [...held].find(([id]) => id !== e.pointerId)?.[1];
    if (other) closer(Math.hypot(e.clientX - other.x, e.clientY - other.y) / Math.max(20, Math.hypot(was.x - other.x, was.y - other.y)));
    else if (e.buttons & 2 || e.ctrlKey) push(e.clientX - was.x, e.clientY - was.y);
    else orbit((e.clientX - was.x) * .006, (e.clientY - was.y) * .005);
    held.set(e.pointerId, {x: e.clientX, y: e.clientY});
  };
  canvas.onpointerup = canvas.onpointercancel = e => { held.delete(e.pointerId); };
  canvas.addEventListener('wheel', e => { e.preventDefault(); closer(Math.exp(-e.deltaY * .0012)); }, {passive: false});
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const typing = e.target instanceof HTMLInputElement;
    // Space belongs to a button or a box that has the focus. A slider, or a choice that is already made, has no use for it.
    const pressed = e.target instanceof HTMLButtonElement || typing && (e.target.type === 'checkbox' || e.target.type === 'radio' && !e.target.checked);
    const frameStep = (d: number): void => { state.from = 0; state.t = MathUtils.clamp(state.t + d / 60, 0, round()); state.paused = true; sync(); };
    if (e.code === 'Space' && !pressed) { if (!e.repeat) toggle(); }
    else if (e.code === 'Comma') frameStep(-1); else if (e.code === 'Period') frameStep(1);
    else if (e.code === 'KeyB') lines.click(); else if (e.code === 'KeyM') sound.click(); else if (e.code === 'KeyT') tools.click();
    else if (typing) return;
    else if (e.key === 'ArrowLeft') orbit(-.08, 0); else if (e.key === 'ArrowRight') orbit(.08, 0);
    else if (e.key === 'ArrowUp') orbit(0, .05); else if (e.key === 'ArrowDown') orbit(0, -.05);
    else return;
    e.preventDefault();
  });
  // A page may only make a sound once somebody has touched it, so the first key or click starts the music. Who reaches for the
  // sound button first has it their way.
  const firstTouch = (e: Event): void => {
    if (e instanceof KeyboardEvent && (e.altKey || e.ctrlKey || e.metaKey || ['Escape', 'Alt', 'Control', 'Meta', 'Shift'].includes(e.key))) return;
    for (const kind of ['pointerup', 'keydown']) window.removeEventListener(kind, firstTouch, true);
    const own = e instanceof KeyboardEvent && e.code === 'KeyM' || e.target instanceof Element && !!e.target.closest('#sound, #ww-sound');
    if (!own && sound.ariaPressed !== 'true') sound.click();
  };
  for (const kind of ['pointerup', 'keydown']) window.addEventListener(kind, firstTouch, true);
  const rest = (): void => { last = 0; browse(); if (resting()) { cancelAnimationFrame(pending); pending = 0; } else wake(); };
  document.addEventListener('visibilitychange', rest); document.addEventListener('study-visibility', rest);
  // The gallery asks for a fresh picture before it saves a photo.
  canvas.addEventListener('ww-redraw', draw);
  // A new size empties the canvas, so fill it at once, also while resting.
  new ResizeObserver(() => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); size.set(0, 0); draw(); wake();
  }).observe(get('#scene'));

  // The gallery takes the switches into its own window and has its own button for that.
  more.hidden = inGallery; desk.hidden = false; drawChart(); tools.checked = asked.has('tools'); arrange();
  if (first === 'show') Object.assign(state, angles.front);
  face(first, true);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  dress(cutNow());
  await new Promise<void>(resolve => { const look = (): void => { if (ready(state.t)) resolve(); else setTimeout(look, 30); }; look(); });
  walker.show(walk, clothAt(cutNow(), state.t)!, state.t); stage.light(walk, state.t, state.lines);
  await warm(renderer, scene, camera, composer.renderTarget2);
  begun = true; sync();
  if (import.meta.env.DEV) Object.assign(window, {walkFace: face, walkState: state, walkWake: wake, walkScene: scene, walkCamera: camera, walkTake: () => show, walkDress: pick});
}
if (wanted) showRecording();
else start().catch((error: unknown) => {
  console.error(error);
  if (!drawing && inGallery) { showRecording(); return; }
  note.hidden = false; note.textContent = drawing ? 'The figure could not be loaded. Check the connection, then reload.' : 'This walk needs WebGL 2. Check that it is enabled, then reload.';
});
