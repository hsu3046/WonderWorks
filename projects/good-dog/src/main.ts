// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import { chance, createSound, effectButton } from '../runtime/sound';
import { birds, gusts } from '../runtime/nature';
import * as T from 'three';
import { announce, walkKeys } from '../runtime/walk-keys';
import { CARD } from './coat';
import { env, MIRROR, mix, Noise, Shadows, Sky, skyDome, smooth } from './env';
import { buildGround, Land, POND } from './land';
import { Grass, Trample } from './grass';
import { Pond } from './pond';
import { buildPlants, buildReeds } from './plants';
import { buildForest } from './trees';
import { buildProps } from './props';
import { Stones } from './stones';
import { loadDog } from './dog';
import { Butterflies } from './butterflies';
import { Sparrows } from './sparrows';
import { Ball } from './ball';
import { Motion, turnTo, type Wish } from './motion';
import { Lens } from './lens';
import { inGallery, say, showRecording, wantsRecording } from './gallery';

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const canvas = $<HTMLCanvasElement>('view'), loading = $('load'), ui = $('ui'), panel = $<HTMLDialogElement>('panel');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, DEV = import.meta.env.DEV, query = new URLSearchParams(location.search);
const fail = (text: string) => { loading.classList.remove('gone'); loading.hidden = false; $('load-text').textContent = text; loading.querySelector('i')?.remove(); };
const breathe = () => new Promise<void>(done => setTimeout(done));

async function start(): Promise<void> {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.autoClear = false; renderer.setPixelRatio(1); renderer.info.autoReset = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The graphics card stopped. Reload the page to go on.'); });
  let done = 0; const stage = async (text: string) => { $('load-text').textContent = text; loading.style.setProperty('--done', `${8 + ++done * 13}%`); await breathe(); };

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(42, 1, Lens.near, Lens.far), loader = new T.TextureLoader();
  const picture = async (name: string) => { const t = await loader.loadAsync(`./ground/${name}.webp`); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  const horizon = loader.loadAsync('./ground/ridges.webp').catch(() => null);
  const [soil, relief, bark, barkRelief, river, riverRelief, rock, rockRelief] = await Promise.all(['soil', 'soil-normal', 'bark', 'bark-normal', 'river', 'river-relief', 'rock', 'rock-normal'].map(picture)) as [T.Texture, T.Texture, T.Texture, T.Texture, T.Texture, T.Texture, T.Texture, T.Texture];
  await stage('Raising the sun');
  const noise = new Noise(); env.uNoise.value = noise.texture; const sky = new Sky(), middle = new T.Vector3(0, 0, -8);
  const sunAt = (degrees: number) => { const h = degrees * Math.PI / 180, turn = .07 + (degrees - 18) * .012; env.uSunDir.value.set(Math.sin(turn) * Math.cos(h), Math.sin(h), -Math.cos(turn) * Math.cos(h)); const s = env.uSunDir.value, flat = Math.hypot(s.x, s.z), k = flat / 1.333 / Math.max(flat, 1e-4); env.uSunIn.value.set(s.x * k, Math.sqrt(1 - (flat / 1.333) ** 2), s.z * k); sky.update(renderer); };
  sunAt(18); if (calm) env.uWind.value.z = .4;
  await stage('Growing the grass');
  const ridges = await horizon;
  const land = new Land(noise), shadows = new Shadows(scene), grass = new Grass(land, shadows), plants = buildPlants(land, shadows), trample = new Trample();
  const stones = new Stones(shadows, rock, rockRelief), pebbles = { colour: river, relief: riverRelief }, pond = new Pond(land, noise, riverRelief, stones), reeds = buildReeds(noise, shadows); scene.add(buildGround(land, shadows, soil, relief, pebbles).group, skyDome(ridges), grass.group, plants.group, pond.group, reeds);
  await stage('Planting trees');
  const forest = buildForest(land, noise, shadows, bark, barkRelief), props = buildProps(land, shadows, bark, stones); scene.add(forest.group, props.group);
  await stage('Brushing the dog');
  const dog = await loadDog(noise, shadows), height = (x: number, z: number) => land.height(x, z), motion = new Motion(dog, height, { level: POND.level, depth: (x, z) => land.depth(x, z) }); dog.root.traverse(o => o.layers.enable(MIRROR)); scene.add(dog.root); motion.place(-6.75, -.7, Math.PI + .16);
  const butterflies = new Butterflies(land, noise, plants.flowers, shadows, motion.at, calm); scene.add(butterflies.mesh);
  const cards = dog.coatMesh.geometry.getIndex()!.count / CARD, solids = [...forest.trunks, ...props.solids, ...pond.solids];
  const START = Math.PI + .50, sparrows = new Sparrows(land, solids, props.perches, stones, shadows, motion.at, motion.at.clone().add(new T.Vector3(-Math.sin(START), .3, -Math.cos(START)).multiplyScalar(2.45))); scene.add(sparrows.group);
  const tall = (list: typeof solids, height: (r: number) => number) => list.map(s => ({ ...s, tall: height(s.r) })), ball = new Ball(land, shadows, [...tall(forest.trunks, () => 9), ...tall(props.solids, r => r === .22 ? 4 : r === .1 ? 1.2 : .5), ...tall(pond.solids, () => .25)], (x, z, force) => {
    pond.drop(x, z, .07, .004 * force); for (let i = 0; i < 9 * force; i++) { const a = Math.random() * 6.283, s = (.15 + .5 * Math.random()) * Math.sqrt(force) * .5; pond.spray.throw(x + Math.cos(a) * .03, POND.level + .004, z + Math.sin(a) * .03, Math.cos(a) * s, (.3 + .7 * Math.random()) * Math.sqrt(force) * .8, Math.sin(a) * s, .0016 + .0034 * Math.random() ** 2); }
  }); ball.mesh.layers.enable(MIRROR); scene.add(ball.mesh);
  await stage('Letting the light in');
  // The shadow maps must exist before anything that reads them is drawn.
  shadows.updateFar(renderer, middle); shadows.updateNear(renderer, motion.at); forest.bake(renderer); const lens = new Lens(renderer);
  pond.hide = [dog.root, reeds, butterflies.mesh, sparrows.group]; pond.before = eye => { grass.update(eye, motion.at, POND); for (const o of plants.group.children) o.visible = true; }; pond.repaint(renderer, scene);

  // ---- picture size follows the speed of the machine ----------------------------------------------
  let pixels = 1.5e6, slow = 0, quick = 0, mean = 1 / 60;
  const resize = () => { const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio, 2, Math.sqrt(pixels / (w * h))), a = Math.max(2, Math.round(w * k)), b = Math.max(2, Math.round(h * k)); renderer.setSize(a, b, false); lens.resize(a, b); env.uView.value.set(a, b); camera.aspect = w / h; camera.fov = w < h ? 54 : 42; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  // A new size empties the canvas, so it must come before the frame is drawn, not after.
  const adapt = (dt: number) => { mean += (dt - mean) * .06; if (mean > 1 / 50) { slow++; quick = 0; } else if (mean < 1 / 57) { quick++; slow = 0; } else slow = quick = 0; if (slow > 45 && pixels > .62e6) { pixels *= .84; slow = 0; resize(); } else if (quick > 900 && pixels < 2e6) { pixels = Math.min(2e6, pixels * 1.12); quick = 0; resize(); } };

  // ---- controls -----------------------------------------------------------------------------------
  const wish: Wish = { x: 0, z: 0, run: false, lie: false }, view = { yaw: START, pitch: .30, far: 2.45, wantFar: 2.45, idle: 9, aside: 0 }, at = new T.Vector3(), stick = { id: -1, x: 0, y: 0, dx: 0, dy: 0 }; let paused = false, touchRun = false; const reading = () => !!document.querySelector('dialog[open]');
  const fetch = { on: false, wait: 0, nearest: 99, stuck: 0 }, mouse = { on: false, x: 0, y: 0, idle: 9, at: new T.Vector3() }; let armed = false;
  const arm = (on = !armed) => { armed = on; $('ball').setAttribute('aria-pressed', String(on)); document.body.classList.toggle('throwing', on); if (on) announce(document.body.classList.contains('touch') ? say.tap : say.click); };
  const lie = (on = !wish.lie) => { if (on) { fetch.on = false; stopGame(); } wish.lie = on; $('lie').setAttribute('aria-pressed', String(on)); }, hint = () => $('keys').classList.add('gone');
  const sound = createSound<{step: number; wet: boolean; swimming: number; shake: number; wind: number}>(
    effectButton('#more'), mix => {
      const sparrows = birds(mix);
      const grass = mix.noise({filter: 'bandpass', hz: 760});
      const spray = mix.noise({filter: 'bandpass', hz: 2250});
      return ({step, wet, swimming, shake, wind}, before, dt) => {
        grass.level((.022 + .052 * gusts(env.uTime.value)) * wind);
        sparrows(.021, dt, .18);
        spray.level(.15 * shake + .055 * swimming, .04);
        if (!dt) return;
        if (step) {
          mix.burst({hz: wet ? 2400 : 850, to: 195, length: wet ? .24 : .115, level: .36 * step});
          if (!wet) mix.strike({hz: 174, to: 94, length: .08, level: .045 * step});
        }
        if ((wet && !before.wet) || (swimming > 0 && chance(3 * swimming, dt))) {
          mix.burst({filter: 'bandpass', hz: 670, to: 2500, attack: .04, length: .38, level: .27});
          mix.strike({hz: 290 + Math.random() * 130, to: 780, length: .15, level: .036});
        }
      };
    });

  const pause = (on = !paused) => { paused = on; const b = $('pause'); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Play' : 'Pause'); };
  const keys = walkKeys({ ready: () => !reading() && !ui.hidden, play: () => lie(), begin: () => setTimeout(hint, 5000), fast: say.run, steady: say.walk });
  addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || reading() || ui.hidden) return; if (e.code === 'KeyP') pause(); if (e.code === 'KeyB') arm(); });
  $('ball').onclick = () => arm(); $('pause').onclick = () => pause(); $('lie').onclick = () => lie(); $('run').onclick = () => { touchRun = !touchRun; $('run').setAttribute('aria-pressed', String(touchRun)); };
  // The meadow goes on while the settings are open, so that wind and light show what they do. Only the dog waits.
  $('more').onclick = () => { panel.showModal(); keys.release(); }; document.addEventListener('study-visibility', () => { if (reading()) keys.release(); }); panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
  let sun = 18, newSun = false; const slider = (id: string, text: (v: number) => string, act: (v: number) => void) => { const i = $<HTMLInputElement>(id), show = () => { i.parentElement!.querySelector('output')!.textContent = text(+i.value); }; i.oninput = () => { show(); act(+i.value); }; if (id === 'wind') i.value = String(env.uWind.value.z * 100); show(); };
  slider('sun', v => `${v}°`, v => { sun = v; newSun = true; }); slider('wind', v => `${v}%`, v => { env.uWind.value.z = v / 100; }); slider('haze', v => `${v}%`, v => { env.uHaze.value = v / 100; }); slider('blur', v => `${v}%`, v => { lens.aperture = v / 100; }); lens.aperture = .34;

  // ---- pointing and throwing ------------------------------------------------------------------------
  const ray = new T.Raycaster(), spot = new T.Vector2(), surface = (x: number, z: number) => land.depth(x, z) > 0 ? POND.level : height(x, z);
  /** The place in the meadow under a point of the screen. False when that is the sky: then a place far away in that direction. */
  const placeAt = (x: number, y: number, out: T.Vector3): boolean => {
    ray.setFromCamera(spot.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera); const { origin: o, direction: d } = ray.ray; let a = 0;
    for (let b = .15; b < 60; a = b, b *= 1.09) { if (o.y + d.y * b > surface(o.x + d.x * b, o.z + d.z * b)) continue; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (o.y + d.y * m > surface(o.x + d.x * m, o.z + d.z * m)) a = m; else b = m; } out.copy(d).multiplyScalar(b).add(o); return true; }
    out.copy(d).multiplyScalar(60).add(o); return false;
  };
  const toss = (x: number, y: number) => {
    const to = new T.Vector3(), eye = camera.position; placeAt(x, y, to); let dx = to.x - eye.x, dz = to.z - eye.z; const far = Math.hypot(dx, dz), near = Math.hypot(motion.at.x - eye.x, motion.at.z - eye.z), k = Math.min(1, (near + 4.5) / far); dx *= k; dz *= k;
    to.set(eye.x + dx, 0, eye.z + dz); const edge = Math.hypot(to.x, to.z); if (edge > 38) { to.x *= 38 / edge; to.z *= 38 / edge; } to.y = surface(to.x, to.z);
    const hand = new T.Vector3(.16, -.13, -.34).applyMatrix4(camera.matrixWorld); hand.y = Math.max(hand.y, surface(hand.x, hand.z) + .12); 
    // On land it rolls on after the first bounce, so it comes down that much short of the place.
    if (!(land.depth(to.x, to.z) > 0)) { to.lerp(hand, .27); to.y = surface(to.x, to.z); } ball.toss(hand, to);
    stopGame(); view.aside = 0; if (wish.lie) lie(false); Object.assign(fetch, { on: true, wait: .32, nearest: 99, stuck: 0 }); hint();
  };
  /** What it does with the ball it has found. Only its paw moves the ball, `turn` faces it again, `go` walks after it, and `near` steps up so that the paw reaches it. */
  const GAME = [['smell', 4], ['tilt', 1], ['near', 0], ['paw', 2.1], ['turn', .7], ['go', 0], ['smell', 3], ['bow', 1.6], ['near', 0], ['paw', 2.1], ['turn', .7], ['go', 0], ['smell', 2.6], ['tilt', 1], ['ask', 2.4]] as const, game = { step: -1, time: 0, fresh: false, rest: 0 };
  const next = () => {
    const now = GAME[++game.step]; motion.bow = motion.tilt = 0; motion.square = false; if (!now) { game.step = -1; return; }
    const [what, seconds] = now; game.time = seconds; motion.square = what === 'turn'; if (what === 'smell') motion.smell(seconds); else if (what === 'tilt') motion.tilt = game.step < 5 ? .34 : -.34; else if (what === 'paw') { if (motion.swim > .05) game.time = 0; else motion.tap(ball.at); } else if (what === 'go' || what === 'near') Object.assign(fetch, { on: true, wait: 0, nearest: 99, stuck: 0 }); else if (what === 'bow') { if (motion.swim > .05) game.time = 0; else motion.bow = 1; }
  };
  const stopGame = () => { game.step = -1; motion.square = false; motion.bow = motion.tilt = 0; }, playing = (dt: number) => {
    // Somebody may also walk it to a ball that lies about. Near the same ball it starts again after a while.
    if (ball.out && game.step < 0 && !fetch.on) {
      const far = Math.hypot(ball.at.x - motion.at.x, ball.at.z - motion.at.z); game.rest += dt; if (far > .9 || game.rest > 14) game.fresh = true;
      if (game.fresh && far < .75 && ball.calm && !wish.lie && !wish.x && !wish.z && motion.speed < .05) Object.assign(fetch, { on: true, wait: .25, nearest: 99, stuck: 0 });
    }
    if (game.step < 0 || fetch.on || motion.drying) return; game.time -= dt;
    if (game.time <= 0) next();
  };
  /** The dog goes where the ball goes, until somebody else tells it where to walk. */
  const chase = (dt: number) => {
    if (!fetch.on) return; fetch.wait -= dt; if (fetch.wait > 0) return; const far = ball.way(motion.at, wish); wish.run = far > 1.05 && game.step < 0;
    // It stops where the nose comes to the ball with the neck stretched out, and the way to a halt is longer at a run.
    const halt = (game.step >= 0 && GAME[game.step]![0] === 'near' ? .236 : .262) + motion.speed ** 2 / (motion.speed > 1 ? 9 : 5.2);
    // A ball in the air may pass close by: that is neither an arrival nor a distance to beat.
    const flying = ball.go.lengthSq() > 1 || ball.at.y > surface(ball.at.x, ball.at.z) + .14; if (flying) { fetch.nearest = 99; fetch.stuck = 0; if (far < halt) { wish.x = wish.z = 0; wish.run = false; } return; }
    if (far < halt) { fetch.on = false; wish.x = wish.z = 0; wish.run = false; if (game.step < 0) { view.aside = 1; game.fresh = false; game.rest = 0; } next(); return; }
    if (far < fetch.nearest - .05) { fetch.nearest = far; fetch.stuck = 0; } else if ((fetch.stuck += dt) > 5) { fetch.on = game.fresh = false; game.rest = 0; stopGame(); }
  };
  const head = new T.Vector3(), attend = (dt: number) => {
    mouse.idle += dt; motion.gaze = null; if (fetch.on || game.step >= 0) { motion.gaze = game.step >= 0 && GAME[game.step]![0] === 'ask' ? camera.position : ball.at; return; } if (!mouse.on || mouse.idle > 7 || fingers.size || stick.id >= 0) return;
    const ground = placeAt(mouse.x, mouse.y, mouse.at); head.set(motion.at.x, motion.at.y + mix(.24, .15, motion.rest), motion.at.z);
    // Pointing at the dog itself means the one who points.
    if (ray.ray.distanceSqToPoint(head) < .17 ** 2) mouse.at.copy(camera.position); else if (ground) mouse.at.y += .06; motion.gaze = mouse.at;
  };

  const fingers = new Map<number, { x: number; y: number }>(), press = { id: -1, x: 0, y: 0, at: 0 }; let spread = 0;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (e.button === 0 && e.isPrimary) Object.assign(press, { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() }); else press.id = -1;
    if (e.pointerType === 'touch') { document.body.classList.add('touch'); if (stick.id < 0 && e.clientX < innerWidth * .45 && !fingers.size) { Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); const s = $('stick'); s.classList.add('on'); s.style.left = `${e.clientX}px`; s.style.top = `${e.clientY}px`; s.style.setProperty('--x', '0px'); s.style.setProperty('--y', '0px'); canvas.setPointerCapture(e.pointerId); return; } }
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); spread = 0; canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') Object.assign(mouse, { on: true, x: e.clientX, y: e.clientY, idle: 0 }); if (e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > (e.pointerType === 'mouse' ? 5 : 12)) press.id = -1;
    if (e.pointerId === stick.id) { const dx = e.clientX - stick.x, dy = e.clientY - stick.y, l = Math.max(1, Math.hypot(dx, dy) / 46); stick.dx = dx / l / 46; stick.dy = dy / l / 46; $('stick').style.setProperty('--x', `${dx / l}px`); $('stick').style.setProperty('--y', `${dy / l}px`); return; }
    const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
    if (fingers.size === 2) { const [a, b] = [...fingers.values()] as [{ x: number; y: number }, { x: number; y: number }], now = Math.hypot(a.x - b.x, a.y - b.y); if (spread) view.wantFar = T.MathUtils.clamp(view.wantFar * spread / now, .62, 6); spread = now; return; }
    view.yaw -= dx * .0052; view.pitch = T.MathUtils.clamp(view.pitch + dy * .0042, -.12, 1.25); view.idle = 0;
  });
  canvas.addEventListener('pointerleave', () => { mouse.on = false; });
  canvas.addEventListener('pointerup', e => { if (armed && e.pointerId === press.id && performance.now() - press.at < 500 && !paused) toss(e.clientX, e.clientY); });
  const up = (e: PointerEvent) => { if (e.pointerId === press.id) press.id = -1; fingers.delete(e.pointerId); spread = 0; if (e.pointerId === stick.id) { stick.id = -1; stick.dx = stick.dy = 0; $('stick').classList.remove('on'); } }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); view.wantFar = T.MathUtils.clamp(view.wantFar * Math.exp(T.MathUtils.clamp(e.deltaY, -120, 120) * .0016), .62, 6); }, { passive: false });
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

  // ---- every frame --------------------------------------------------------------------------------
  const steer = () => { let side = keys.side + stick.dx, ahead = keys.ahead - stick.dy; const l = Math.hypot(side, ahead); if (l > 1) { side /= l; ahead /= l; } if (l < .12) side = ahead = 0; const s = Math.sin(view.yaw), c = Math.cos(view.yaw); wish.x = s * ahead - c * side; wish.z = c * ahead + s * side; wish.run = keys.fast || touchRun || Math.hypot(stick.dx, stick.dy) > .97; if (l >= .12) { fetch.on = false; stopGame(); if (wish.lie) lie(false); } };
  const nose = new T.Vector3(), seen = new T.Vector3(), beasts = (dt: number) => {
    butterflies.update(dt, motion.at, motion.speed, camera.position); sparrows.update(dt, motion.at, motion.speed, camera.position);
    // The dog notices birds first, then butterflies.
    motion.interest = sparrows.notice(motion.at, motion.yaw, seen) || butterflies.notice(motion.at, motion.yaw, seen) ? seen : null;
  };
  const live = (dt: number) => {
    env.uTime.value += dt; steer(); chase(dt); playing(dt); attend(dt); motion.update(dt, wish); const p = motion.at; if (motion.tapped && game.step >= 0) ball.tap(motion.inward, motion.tapped); ball.update(dt, !fetch.on && motion.speed > .1 && Math.hypot(wish.x, wish.z) > .1 ? nose.set(p.x + Math.sin(motion.yaw) * .13, p.y + .05, p.z + Math.cos(motion.yaw) * .13) : null); if (ball.out) motion.stamps.push({ x: ball.at.x, z: ball.at.z, r: .10, force: T.MathUtils.clamp(1.1 - (ball.at.y - height(ball.at.x, ball.at.z)) * 6, 0, .9), vx: ball.go.x * .1, vz: ball.go.z * .1 });
    for (const s of solids) { const dx = p.x - s.x, dz = p.z - s.z, l = Math.hypot(dx, dz), r = s.r + .13; if (l < r && l > 1e-4) { p.x = s.x + dx / l * r; p.z = s.z + dz / l * r; motion.speed = Math.min(motion.speed, .7); } }
    const r = Math.hypot(p.x, p.z); if (r > 40) { p.x *= 40 / r; p.z *= 40 / r; }
    beasts(dt);
    trample.update(renderer, p.x, p.z, dt, motion.stamps); pond.live(renderer, dt, motion);
  };
  const film = (dt: number) => {
    const [lx, ly] = keys.look(dt); if (lx || ly) { view.yaw += lx; view.pitch = T.MathUtils.clamp(view.pitch - ly, -.12, 1.25); view.idle = 0; } view.idle += dt;
    // The camera drifts back behind the dog, but never when the visitor has just turned it.
    if (!paused && motion.speed > .15 && view.idle > 1.3 && game.step < 0 && !fingers.size) { const off = turnTo(view.yaw, motion.yaw); view.yaw += off * (1 - Math.exp(-dt * .85)) * smooth(3, 1.9, Math.abs(off)); }
    // At the ball it steps a little to the side, or the dog would hide what it has found.
    if (view.aside > 0) { if (view.idle < 1.3 || (Math.hypot(wish.x, wish.z) > .05 && game.step < 0)) view.aside = 0; else if (!paused) { const was = view.aside; view.aside = Math.max(0, was - dt / 2.2); view.yaw += 1.2 * (smooth(0, 1, was) - smooth(0, 1, view.aside)); } }
    view.far += (view.wantFar - view.far) * (1 - Math.exp(-dt * 9)); const p = motion.at, lift = mix(.235, .13, motion.rest), k = 1 - Math.exp(-dt * 11);
    at.x += (p.x + Math.sin(motion.yaw) * .03 - at.x) * k; at.z += (p.z + Math.cos(motion.yaw) * .03 - at.z) * k; at.y += (p.y + lift - at.y) * (1 - Math.exp(-dt * 6)); if (at.distanceToSquared(p) > 4) at.copy(p);
    const c = Math.cos(view.pitch), eye = camera.position.set(at.x - Math.sin(view.yaw) * c * view.far, at.y + Math.sin(view.pitch) * view.far, at.z - Math.cos(view.yaw) * c * view.far); eye.y = Math.max(eye.y, height(eye.x, eye.z) + .10, land.shore(eye.x, eye.z) < .3 ? POND.level + .07 : -99);
    camera.lookAt(at.x, at.y + .035 * view.far, at.z); camera.updateMatrixWorld();
    // Like a real camera, open up a little when the picture holds more grass than sky.
    const want = .74 * (1 + .62 * smooth(.22, .80, view.pitch)); lens.exposure += (want - lens.exposure) * (dt > 0 ? 1 - Math.exp(-dt * 2.2) : 1);
  };
  const draw = () => {
    const p = motion.at, eye = camera.position; env.uEye.value.copy(eye); env.uDog.value.copy(p); const far = eye.distanceTo(p), share = T.MathUtils.clamp(2.3 / far, .3, 1);
    dog.coatMesh.geometry.setDrawRange(0, Math.floor(cards * share) * CARD); dog.coat.uniforms.uThin.value = share ** -.72 - 1;
    if (newSun) { newSun = false; sunAt(sun); shadows.updateFar(renderer, middle); pond.repaint(); }
    const { width, height: tall } = lens.scene, all = Math.floor(cards * share) * CARD, few = Math.min(share, .30); if (pond.seen(camera)) { dog.coatMesh.geometry.setDrawRange(0, Math.floor(cards * few) * CARD); dog.coat.uniforms.uThin.value = few ** -.72 - 1; }
    shadows.updateNear(renderer, p); pond.look(renderer, scene, camera, width, tall); dog.coatMesh.geometry.setDrawRange(0, all); dog.coat.uniforms.uThin.value = share ** -.72 - 1;
    grass.update(camera, p); plants.update(camera); lens.focus = Math.max(.3, eye.distanceTo(at)); lens.render(scene, camera);
  };
  // The photo button of the gallery asks for the picture again.
  canvas.addEventListener('ww-redraw', draw);
  let last = 0; at.copy(motion.at); at.y += .235; const shown = { frames: 0 };
  const frame = (now: number) => {
    requestAnimationFrame(frame); const real = (now - last) / 1000; last = now; if (document.hidden || real > .5) return; const dt = Math.min(.05, real); renderer.info.reset(); adapt(dt); if (!paused) live(dt);
    sound.update(!paused, () => ({
      step: motion.step, wet: land.depth(motion.at.x, motion.at.z) > 0, swimming: motion.swim,
      shake: motion.shaking, wind: env.uWind.value.z,
    }));
    film(dt); draw(); shown.frames++;
  };
  // Compile and draw once behind the cover, so that the first step does not stutter.
  motion.update(1 / 60, wish); trample.update(renderer, motion.at.x, motion.at.z, 1 / 60, motion.stamps); film(1 / 60); await renderer.compileAsync(scene, camera); draw(); await breathe(); draw();
  if (DEV) {
    // For tools/look.mjs: fixed views, and time that runs without drawing.
    const fixed = query.get('v')?.split(',').map(Number), run = (seconds: number, w: Partial<Wish>, each?: () => void) => { const own = { ...wish, ...w }; for (let i = 0; i < seconds * 60; i++) { env.uTime.value += 1 / 60; motion.update(1 / 60, own); beasts(1 / 60); each?.(); trample.update(renderer, motion.at.x, motion.at.z, 1 / 60, motion.stamps); pond.live(renderer, 1 / 60, motion); } };
    const still = () => { if (fixed) { camera.position.set(motion.at.x + fixed[0]!, motion.at.y + fixed[1]!, motion.at.z + fixed[2]!); at.copy(motion.at).add(new T.Vector3(fixed[3], fixed[4], fixed[5])); camera.lookAt(at); camera.updateMatrixWorld(); } else film(0); draw(); };
    Object.assign(window, { __dog: { motion, dog, ball, fetch, game, mouse, toss, live, butterflies, sparrows, view, wish, lens, env, run, still, camera, draw, at, renderer, scene, pond, land, POND, get pixels() { return pixels; }, set pixels(n: number) { pixels = n; }, crawl(on: boolean) { mean = on ? .1 : 1 / 60; slow = on ? 60 : 0; }, get frames() { return shown.frames; } } });
    if (query.has('still')) { motion.place(Number(query.get('x') ?? 0), Number(query.get('z') ?? 0), Number(query.get('turn') ?? Math.PI)); motion.update(1 / 60, wish); still(); loading.hidden = true; Object.assign(window, { __n: 99 }); return; }
  }
  ui.hidden = false; loading.classList.add('gone'); setTimeout(() => { loading.hidden = true; }, 1000); setTimeout(hint, 14000); canvas.focus({ preventScroll: true }); last = performance.now(); requestAnimationFrame(frame); if (DEV) Object.assign(window, { __n: 99 });
}
// Asking the real canvas would fix its settings before the renderer can choose them.
if (wantsRecording) showRecording();
else if (!document.createElement('canvas').getContext('webgl2')) inGallery ? showRecording() : fail('This work needs WebGL 2. Try a recent browser with graphics acceleration on.');
else start().catch(error => { console.error(error); fail('The meadow could not start. Reload the page to try again.'); });
