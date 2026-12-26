// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  animate,
  box,
  btn,
  canvas,
  clamp,
  daylight,
  drag,
  instructions,
  lamp,
  oval,
  point,
  random,
  setReadout,
  rod,
  run,
  tex,
  webgl,
} from '../shared/studio';
import { surface, wetFloor } from './ground';
import { luck, MAGAZINE, rounds, type Moment } from './ammo.ts';
import { annex } from './annex';
import { roundsCounter } from './counter';
import { supplies } from './supplies';
import { crumb, finishes } from './room';
import { smoothEdges, warm } from '../../shared/runtime/quality';
import { walkKeys } from '../../shared/runtime/walk-keys';
import { follow, openMusic } from './music';
import { surfaces } from './surfaces';
import { plan } from './waves';
import { CLOSE, doors, END, gateFor, hidden, roomsFor, visible, wayOut } from './ward.ts';
import { separateCrowd } from './crowd';
import { loadCast } from './cast';
import { infectedCrowd, settledBodies, type Infected } from './infected';
import { gait, handling, scatter, type Stance } from './handling';
import { firstPerson, loadHands } from './view';
import { debris } from './feedback';
import { chorus } from './chorus';
import { soundscape, type Groan } from './sound';
import type { Struck } from './foley';
import './game.css';
import { arrows, cover, dragGain, EYE, FIELD, field, firstHit, friction, MOUSE, PACE, SPRINT, stride, type Target } from './aim';
import { holdMouse } from './mouse';
import { legend, pauseWindow } from './pause';
import type { Pose, Sight } from './pose';

run(async () => {
  const renderer = webgl(),
    // Fetch the people and the surfaces while the corridor is being built.
    anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()),
    arriving = loadCast(anisotropy),
    gripping = loadHands(anisotropy),
    { finish, arrived } = finishes(renderer, anisotropy),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(FIELD, 1, 0.05, 75),
    rng = random(1811);
  scene.background = new T.Color('#10161b');
  scene.fog = new T.FogExp2(0x484644, 0.051);
  const sun = daylight(scene, 0xf0f0eb, 0x71685e, 1.42);
  sun.intensity = 1.33;
  sun.position.set(-8, 5, 3);
  const wall = finish('wall'),
    concrete = finish('slab'),
    tiles = finish('floor'),
    metal = finish('metal'),
    plaster = finish('rubble'),
    enamel = finish('metal');
  // The same steel under a paler coat.
  enamel.color.setRGB(2.1, 2.7, 2.4);
  const lights = new T.MeshBasicMaterial({ color: new T.Color(2.3, 2.3, 2.05) });
  const floorLength = 48;
  const windowGlass = tex(256, 192, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 192);
    sky.addColorStop(0, '#fffefa');
    sky.addColorStop(0.62, '#ecedeb');
    sky.addColorStop(1, '#c8c6b8');
    c.fillStyle = sky;
    c.fillRect(0, 0, 256, 192);
    for (let k = 0; k < 3800; k++) {
      c.fillStyle = k % 3 ? '#6e72661a' : '#9c927b2a';
      c.fillRect(rng() * 256, rng() * 192, 0.5 + rng() * 2, 1 + rng() ** 4 * 10);
    }
    for (let k = 0; k < 22; k++) {
      c.fillStyle = '#817b692a';
      c.fillRect(rng() * 256, 0, 1 + rng() * 3, 12 + rng() * 170);
    }
  });
  const daylightPane = new T.MeshBasicMaterial({ map: windowGlass, color: new T.Color(1.6, 1.63, 1.57) });
  daylightPane.userData.sound = lights.userData.sound = 'glass';
  wetFloor(scene, 5.15, floorLength, 0, 0, 0.012, '#adaaa4', 'puddles');
  box(scene, tiles, 0, -0.13, 0, 5.4, 0.26, floorLength);
  box(scene, concrete, 0, 3.92, 0, 5.4, 0.25, floorLength);
  const mounts = finish('metal', { round: [1.5, 0.1] });
  for (let j = -5; j <= 5; j++) {
    const z = j * 4.1;
    box(scene, wall, -2.59, 0.51, z, 0.17, 1.02, 4.11);
    box(scene, wall, -2.59, 3.48, z, 0.17, 0.82, 4.11);
    const window = box(scene, daylightPane, -2.75, 2.07, z, 3.52, 2.0, 0.1);
    window.rotation.y = Math.PI / 2;
    const sill = box(scene, concrete, -2.51, 1.05, z, 0.41, 0.12, 3.75);
    sill.rotation.z = -0.05;
    for (const edge of [-1, 0, 1]) box(scene, metal, -2.5, 2.08, z + edge * 1.72, 0.12, 2.27, 0.067);
    box(scene, metal, -2.48, 2.08, z, 0.12, 0.065, 3.58);
    box(scene, metal, 0, 3.75, z, 5.32, 0.1, 0.17);
    if (j % 2 === 0) {
      const mount = new T.Mesh(new T.CylinderGeometry(0.19, 0.3, 0.1, 24), mounts);
      mount.position.set(-0.12, 3.69, z);
      scene.add(mount);
      oval(scene, lights, -0.12, 3.61, z, 0.245, 0.055, 0.245);
      lamp(scene, 0xfff3df, 29, 9, -2.04, 2.32, z);
    }
  }
  // Between two windows and in the corners at both ends the wall goes on.
  for (let j = -6; j <= 5; j++) box(scene, wall, -2.59, 2.05, j * 4.1 + 2.05, 0.17, 2.1, 0.66);
  for (const z of [-23.3, 23.3]) box(scene, wall, -2.59, 1.9, z, 0.17, 3.85, 1.52);
  const panels = annex(scene, { wall, slab: concrete, tiles, metal, enamel, cloth: plaster });
  // Crumbs and flat flakes of what is missing from the walls: plaster, mortar and brick.
  const fallen = ['#8d877c', '#a39d90', '#6e6a63', '#5c443c', '#6b5046', '#7f8a80'];
  for (const [count, flat] of [
    [330, 0.55],
    [230, 0.09],
  ] as const) {
    const rubble = new T.InstancedMesh(crumb(rng, flat), plaster, count),
      chip = new T.Object3D();
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1,
        size = 0.025 + rng() ** 2.4 * (flat < 0.1 ? 0.3 : 0.17);
      chip.position.set(side * (0.3 + 2.08 * rng() ** 0.45), size * flat * 0.5, -23 + rng() * 46);
      chip.scale.set(size * (0.8 + 0.6 * rng()), size, size * (0.7 + rng() * 0.6));
      chip.rotation.set((rng() - 0.5) * 0.3, rng() * 6.3, (rng() - 0.5) * 0.3);
      chip.updateMatrix();
      rubble.setMatrixAt(i, chip.matrix);
      const kind = Math.floor(rng() ** 1.3 * (flat < 0.1 ? 3 : 5)) + (flat < 0.1 && rng() < 0.4 ? 3 : 0);
      rubble.setColorAt(
        i,
        new T.Color(fallen[flat < 0.1 && kind > 2 ? 5 : kind]!).multiplyScalar(1.1 + rng() * 0.8),
      );
    }
    // Too small to be missed in the puddles: the mirror only sees layer 0.
    rubble.layers.set(1);
    scene.add(rubble);
  }
  // Bricks that came down whole or in halves.
  const whole = new T.InstancedMesh(new T.BoxGeometry(0.21, 0.066, 0.1), plaster, 46);
  {
    const chip = new T.Object3D();
    for (let i = 0; i < whole.count; i++) {
      const side = i % 2 ? 1 : -1;
      chip.position.set(side * (0.7 + 1.65 * rng() ** 0.5), 0.034, -23 + rng() * 46);
      chip.scale.set(rng() < 0.55 ? 1 : 0.4 + rng() * 0.3, 1, 1);
      chip.rotation.set(rng() < 0.3 ? 0.5 : 0, rng() * 6.3, 0);
      chip.updateMatrix();
      whole.setMatrixAt(i, chip.matrix);
      whole.setColorAt(i, new T.Color(fallen[3 + Math.floor(rng() * 2)]!).multiplyScalar(1.3 + rng() * 0.7));
    }
  }
  scene.add(whole);
  const wood = surface('#827563', 3, 413, true);
  wood.color.setScalar(0.55);
  wood.userData.sound = 'wood';
  for (const x of [-1.66, 1.97]) rod(scene, finish('metal', { round: [0.29, 47] }), point(x, 3.6, -23.5), point(x, 3.6, 23.5), 0.046);
  const tags = ['SILO', 'NR 92', 'SOUTH', 'LIMEN', 'AREA 4'];
  for (let j = 0; j < 5; j++) {
    // Sprayed on the coat of paint, so it goes wherever the coat has come off.
    const panel = panels[j * 2 + 1]!,
      picture = tex(768, 512, (c) => {
        c.translate(120, 330);
        c.transform(1, -0.1, -0.27, 1, 0, 0);
        c.font = 'italic 900 190px Helvetica';
        c.lineWidth = 17;
        c.lineJoin = 'round';
        c.filter = 'blur(1.6px)';
        c.strokeStyle = '#191615e0';
        c.fillStyle = j % 2 ? '#6d2c1ce0' : '#2c3550e0';
        c.strokeText(tags[j]!, 0, 0, 560);
        c.fillText(tags[j]!, 0, 0, 560);
        c.filter = 'none';
        for (let k = 0; k < 16; k++) {
          c.fillStyle = '#191615a0';
          c.fillRect(20 + rng() * 520, -20 + rng() * 26, 3, 16 + rng() ** 2 * 120);
        }
      });
    panel.material = finish('wall', { tag: { picture, place: [panel.position.z, 1.86, 1.12, 0.75] } });
  }
  for (let i = 0; i < 17; i++) {
    const z = -22 + rng() * 44;
    const scrap = box(
      scene,
      wood,
      (rng() > 0.5 ? 1 : -1) * (1.65 + rng() * 0.5),
      0.034,
      z,
      0.1 + rng() * 0.2,
      0.055,
      1.1 + rng() * 1.15,
    );
    scrap.rotation.y = rng() * 0.9;
  }
  // Retain individual static matrices for the surface queries, then batch
  // the visible architecture by material for both the hallway and its reflection.
  const blocks = new Map<T.Material, T.Mesh[]>();
  scene.updateMatrixWorld();
  for (const o of scene.children) {
    // The loose bricks are a batch already, with places of their own.
    if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh || !(o.geometry instanceof T.BoxGeometry) ||
        Array.isArray(o.material) || o.material.transparent) continue;
    const batch = blocks.get(o.material) ?? [];
    batch.push(o);
    blocks.set(o.material, batch);
  }
  const torch = new T.SpotLight(0xffeac5, 5.2, 25, 0.66, 0.95, 1.1);
  scene.add(torch, torch.target);
  scene.add(camera);
  camera.layers.enable(1);
  // The page keeps its loading note, and no start button, until everybody is here.
  const [cast, hands] = await Promise.all([arriving, gripping, arrived]);
  const view = firstPerson(hands),
    dust = debris(scene),
    environment = surfaces(scene, dust.scatter),
    gun = rounds(),
    magazines = supplies(scene);
  for (const [mat, parts] of blocks) {
    if (parts.length < 3) continue;
    const batch = new T.InstancedMesh(parts[0]!.geometry, mat, parts.length);
    parts.forEach((mesh, i) => {
      batch.setMatrixAt(i, mesh.matrix);
      mesh.removeFromParent();
    });
    scene.add(batch);
  }
  blocks.clear();
  const crowd = infectedCrowd(scene, camera, cast);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const forwardVector = new T.Vector3(),
    contact = new T.Vector3();
  const enemies = new Map<number, Infected>();
  const falling = new Set<Infected>();
  function creature(id: number, x: number, z: number, pace = 1) {
    const one = crowd.create(id, x, z);
    one.hp = rules.hits;
    one.speed = rules.speed * pace;
    const { x: toX, z: toZ } = wayOut({ x, z }) ?? self;
    one.model.rotation.y = Math.atan2(toX - x, toZ - z);
    enemies.set(id, one);
  }
  /** Who is still to come in this wave: after how many seconds, and from which gate or some room. */
  let expected: { wait: number; end: number | undefined; pace: number }[] = [];
  /** They start behind a wall and walk into sight. */
  function letIn(seconds: number) {
    const due = expected.filter((one) => (one.wait -= seconds) <= 0);
    if (!due.length) return;
    expected = expected.filter((one) => one.wait > 0);
    for (const { end, pace } of due) {
      const near = roomsFor(self),
        { x, z } = hidden(self, end ? { end } : { door: near[Math.floor(rng() * near.length)]! }, rng);
      creature(++counter, x, z, pace);
    }
  }
  const bodies = settledBodies();
  const footprints: T.Vector3[] = [],
    players: Pose[] = [];
  function spaceEnemies(passes: number) {
    footprints.length = players.length = 0;
    for (const e of enemies.values()) footprints.push(e.model.position);
    players.push(self);
    separateCrowd(footprints, players, passes);
  }
  /** The nurse has the lightest voice and the guard the deepest. */
  const voices = [1, 0.9, 1.24, 0.96],
    groans = new Map<number, Groan>();
  let speak = chorus();
  function* standing() {
    for (const [id, { model }] of enemies) yield { id, away: Math.hypot(model.position.x - self.x, model.position.z - self.z) };
  }
  /** Where somebody is heard: how far away, and from the left (-1) to the right (1). */
  function bearing({ model: { position } }: Infected): [away: number, side: number] {
    const x = position.x - self.x,
      z = position.z - self.z,
      away = Math.hypot(x, z);
    return [away, (x * Math.cos(self.angle) - z * Math.sin(self.angle)) / Math.max(away, 0.5)];
  }
  /** Now and then somebody who stands lets out a groan. It stays where they are while the player turns. */
  function murmur(seconds: number) {
    for (const [id, voice] of groans) if (!voice.place(...bearing(enemies.get(id)!))) groans.delete(id);
    const id = speak(seconds, standing());
    if (id === undefined) return;
    const one = enemies.get(id)!,
      voice = audio.groan(...bearing(one), voices[one.kind]!);
    if (voice) groans.set(id, voice);
  }
  function hushAll() {
    for (const voice of groans.values()) voice.hush();
    groans.clear();
  }
  let marker = 0;
  function impact(id: number, down: boolean, head: boolean, from: Sight) {
    const target = enemies.get(id)!,
      away = target.model.position.distanceTo(camera.position);
    marker = head ? 0.32 : down ? 0.24 : 0.14;
    cross.dataset.hit = head ? 'head' : down ? 'down' : 'hit';
    audio.hit('body', away);
    target.flinch();
    dust.burst(head ? contact.copy(target.skull()) : target.impact(contact), down);
    if (!down) return;
    enemies.delete(id);
    groans.get(id)?.hush();
    groans.delete(id);
    audio.cry(...bearing(target), voices[target.kind]!);
    falling.add(target);
    // The line of fire where it passes the middle of the body.
    const level = Math.cos(from.pitch),
      way = new T.Vector3(-Math.sin(from.angle) * level, Math.sin(from.pitch), -Math.cos(from.angle) * level),
      at = new T.Vector3(from.x, from.height, from.z),
      { x, z } = target.model.position;
    at.addScaledVector(way, ((x - from.x) * way.x + (z - from.z) * way.z) / level ** 2);
    target.drop(at, way, head);
    if (rng() < luck(gun.left + magazines.count * MAGAZINE)) magazines.drop(x, z, self);
  }
  let self: Pose = { x: 0, z: -7.4, angle: 0.045 },
    pitch = 0,
    wave = 0,
    rules = plan(1),
    health = 100,
    score = 0,
    counter = 0,
    clock = 0,
    cooldown = 0,
    wait = 0,
    running = false;
  function* targets(): Generator<[number, Target]> {
    for (const [id, { model, skull }] of enemies)
      yield [id, { x: model.position.x, z: model.position.z, top: 1.78 * model.scale.y, skull: skull() }];
  }
  function* figures(): Generator<Target> {
    for (const [, target] of targets()) if (visible(self, target)) yield target;
  }
  const hand = handling(),
    walk = gait(PACE, SPRINT);
  let stance: Stance = { walking: 0, running: 0, sights: 0 };
  /** Where the eye looks, with the kick of the last shots and the sway of the steps. */
  const eye = (): Sight => ({
    x: camera.position.x,
    z: camera.position.z,
    angle: self.angle + hand.side,
    pitch: pitch + hand.up,
    height: camera.position.y,
  });
  /** Turn the view by these angles, a little less while the reticle is on somebody. */
  function turn(left: number, up: number, seconds: number) {
    const part = seconds > 0 ? friction(cover(eye(), figures()), Math.hypot(left, up) / seconds) : 0;
    self.angle += left * part;
    pitch = clamp(pitch + up * part, -1.35, 1.35);
  }
  function fire(p: Sight) {
    const surface = environment.trace(p);
    const best = firstHit(p, targets(), Math.min(24, (surface?.distance ?? Infinity) * Math.cos(p.pitch)));
    if (best) {
      const e = enemies.get(best.id)!;
      // One shot in the head is always enough.
      e.hp -= best.head ? e.hp : 1;
      const down = e.hp <= 0;
      impact(best.id, down, best.head, p);
      if (down) score += 100;
    } else if (surface) {
      environment.show(surface);
      audio.hit(struck(surface), surface.distance);
    }
  }
  /** What a bullet sounds like there. */
  function struck({ object, face, point }: T.Intersection): Struck {
    const { material } = object as T.Mesh,
      { sound } = (Array.isArray(material) ? material[face!.materialIndex] : material)!.userData;
    return sound === 'stone' && point.y < 0.1 ? 'wet' : (sound ?? 'plaster');
  }
  function removeEnemy(id: number) {
    const e = enemies.get(id);
    if (e) {
      e.dispose();
      enemies.delete(id);
    }
  }
  /** Say on the screen what the coming wave does better than the last. */
  function announce(coming: number) {
    const { title, note } = plan(coming);
    banner.replaceChildren(...[`Wave ${coming}`, title, note].map((text, i) => {
      const line = document.createElement(i === 1 ? 'strong' : 'span');
      line.textContent = text;
      return line;
    }));
    // Out and in again, so that its animation starts over.
    banner.hidden = true;
    void banner.offsetWidth;
    banner.hidden = false;
  }
  function freshWave() {
    rules = plan(++wave);
    const gate = gateFor(self);
    expected = Array.from({ length: rules.count }, (_, i) => ({
      // One after another, and some are slower than others.
      wait: (i * (0.85 + 0.4 * rng())) / (rules.speed * (rules.both ? 1.5 : 1)),
      pace: 1.08 - (0.4 * i) / rules.count,
      // Spread evenly, the share of the rooms falls on every so many.
      end: Math.floor((i + 1) * rules.rooms) > Math.floor(i * rules.rooms) ? undefined : rules.both && i % 2 && Math.abs(self.z + gate * END) > CLOSE ? -gate : gate,
    }));
    letIn(0);
  }
  function clearEffects() {
    for (const enemy of falling) enemy.dispose();
    falling.clear();
    bodies.clear();
    dust.clear();
    environment.clear();
    magazines.clear();
  }
  function begin() {
    delete document.body.dataset.outcome;
    keys.release();
    canvas.focus({preventScroll:true});
    void mouse.take();
    for (const id of enemies.keys()) removeEnemy(id);
    hushAll();
    speak = chorus();
    expected = [];
    audio.unlock();
    clearEffects();
    self = { x: 0, z: -7.4, angle: 0.045 };
    pitch = 0;
    side = ahead = 0;
    cooldown = marker = raised = 0;
    aiming = queued = false;
    gun.reset();
    hand.reset();
    counted.clear();
    without = 0;
    delete cross.dataset.hit;
    health = 100;
    wave = 0;
    score = 0;
    wait = 0;
    running = true;
    lendEscape();
    announce(1);
    freshWave();
  }
  const beginButton = btn('START', () => {
    // The last shots of a lost fight are no answer to the button that has just come up.
    if (clock - ended > 0.7) begin();
  }, document.body);
  beginButton.id = 'ww-game-start';
  // The first drawn frame shows it.
  beginButton.hidden = true;
  document.body.append(document.querySelector('#readout')!);
  const manual = legend(document.body);
  manual.hidden = true;
  /** Everything stops, the music steps back, and the pointer is free. */
  function pause() {
    if (!running || document.querySelector('dialog[open]')) return;
    keys.release();
    aiming = queued = false;
    stickId = -1;
    moveSide = moveForward = 0;
    hushAll();
    menu.open(state());
    mouse.free();
  }
  /** Close the window once the mouse is back in the game. */
  async function resume(then?: () => void) {
    menu.wait(true);
    const ready = await mouse.take();
    menu.wait(false);
    if (!ready || !menu.shown) return;
    menu.close();
    canvas.focus({ preventScroll: true });
    audio.unlock();
    then?.();
  }
  const menu = pauseWindow({
    resume: () => void resume(),
    restart: () => void resume(begin),
    leave: () => {
      const back = document.querySelector<HTMLAnchorElement>('#ww-back');
      if (back) back.click();
      else history.back();
    },
    sound: {
      get on() {
        return audio.on;
      },
      toggle: () => audio.toggle(),
    },
  });
  const mouse = holdMouse(canvas, {
    look: (right, down) => {
      // Along the sights a movement covers as much of the picture as from the hip.
      const gain = (MOUSE * menu.sensitivity * Math.tan((camera.fov * Math.PI) / 360)) / Math.tan((FIELD * Math.PI) / 360);
      self.angle -= right * gain;
      pitch = clamp(pitch - down * gain, -1.35, 1.35);
    },
    press: (button) => {
      if (button === 2) aiming = true;
      if (button !== 0) return;
      // A click that comes a moment too early still counts.
      if (cooldown > 0) queued = cooldown < 0.14;
      else shoot();
    },
    release: (button) => {
      if (button === 2) aiming = false;
    },
    lost: pause,
  });
  const halt = btn('Pause', pause, document.body);
  halt.id = 'halt';
  halt.className = 'ww-compact';
  halt.dataset.wwIcon = 'pause';
  halt.ariaLabel = halt.title = 'Pause';
  halt.hidden = true;
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.repeat) pause();
    if (e.code === 'KeyR' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector('dialog[open]')) reload();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  // In fullscreen, Escape would leave it. Let the game have the key where the browser can lend it.
  function lendEscape() {
    const { keyboard } = navigator as Navigator & { keyboard?: { lock?: (keys: string[]) => Promise<void>; unlock?: () => void } };
    if (document.fullscreenElement && running) keyboard?.lock?.(['Escape']).catch(() => {});
    else keyboard?.unlock?.();
  }
  document.addEventListener('fullscreenchange', lendEscape);
  const audio = soundscape(() => ({
    fighting: running && enemies.size + expected.length > 0 && !document.querySelector('dialog[open]'),
    wave,
    z: self.z,
    angle: self.angle,
  }));
  let music: ReturnType<typeof openMusic> | undefined;
  audio.ready((context, output) => (music = openMusic(context, output)));
  const cross = document.createElement('span');
  cross.className = 'reticle';
  cross.setAttribute('aria-hidden', 'true');
  document.body.append(cross);
  const banner = document.createElement('p');
  banner.id = 'wave';
  banner.setAttribute('role', 'status');
  banner.hidden = true;
  document.body.append(banner);
  const counted = roundsCounter(document.body, reload);
  let touchX = 0,
    touchY = 0,
    lookTravel = 0,
    lookTime = 0,
    lookSpeed = 0,
    stickId = -1;
  drag({
    start: (x, y, id) => {
      if (running && mouse.loose) void mouse.take();
      lookTravel = lookSpeed = 0;
      lookTime = performance.now();
      if (matchMedia('(pointer:coarse)').matches && x < innerWidth * 0.43) {
        stickId = id;
        touchX = x;
        touchY = y;
      }
    },
    move: (x, y, dx, dy, id) => {
      lookTravel += Math.hypot(dx, dy);
      if (id === stickId) {
        moveSide = clamp((x - touchX) / 48, -1, 1);
        moveForward = clamp((touchY - y) / 48, -1, 1);
      } else {
        const now = performance.now(),
          seconds = clamp((now - lookTime) / 1000, 0.004, 0.1);
        lookTime = now;
        lookSpeed += (Math.hypot(dx, dy) / seconds - lookSpeed) * 0.4;
        const gain = dragGain(lookSpeed);
        turn(-dx * gain, -dy * gain * 0.75, seconds);
      }
    },
    end: (_x, _y, id) => {
      if (id === stickId) {
        stickId = -1;
        moveSide = moveForward = 0;
      } else if (lookTravel < 6) shoot();
    },
  });
  let moveSide = 0,
    moveForward = 0,
    side = 0,
    ahead = 0,
    lastShot = 0,
    /** The right button is down, and how far the pistol has come up to the eye: 0 to 1. */
    aiming = false,
    raised = 0,
    queued = false,
    /** Half the gap of the reticle, in pixels. */
    opening = 0,
    /** Seconds without a single round anywhere. */
    without = 0,
    ended = -1;
  const state = () =>
    `Wave ${wave} · ${rules.title} · ${Math.ceil(health)} health · ${score} pts`;
  function shoot() {
    if (!running || cooldown > 0 || gun.changing) return;
    cooldown = 0.21;
    lastShot = clock;
    queued = false;
    audio.unlock();
    if (!gun.fire()) {
      // Nothing but a click. The hand knows what to do next.
      audio.handle('empty');
      reload();
      return;
    }
    view.shoot();
    audio.shot();
    const sight = eye(),
      [left, up] = scatter(hand.spread(stance), rng(), rng());
    fire({ ...sight, angle: sight.angle + left / Math.cos(sight.pitch), pitch: sight.pitch + up });
    // The next shot goes where the kick has thrown the pistol, unless the player pulls it down.
    pitch = clamp(pitch + hand.shoot(stance.sights, rng(), reduced.matches), -1.35, 1.35);
  }
  function reload() {
    if (!running || !gun.change()) return;
    queued = false;
    audio.unlock();
  }
  const heard: Record<Moment, () => void> = {
    out: () => {
      audio.handle('out');
      window.setTimeout(() => running && audio.handle('clatter', 1.2), 430);
    },
    in: () => audio.handle('in'),
    pull: () => audio.handle('pull'),
    slide: () => audio.handle('slide'),
  };
  /** Change the magazine, pick up what lies on the floor and never leave anybody without a way out. */
  function supply(step: number) {
    for (const moment of gun.step(step)) heard[moment]();
    const found = magazines.collect(self, gun.take);
    if (found) {
      audio.handle('pocket');
      counted.say(`+${found * MAGAZINE} rounds`, clock);
    }
    without = gun.left || magazines.count ? 0 : without + step;
    if (without < 1.2) return;
    without = 0;
    // In front of a doorway that is a few steps away, and far from the others.
    const crowded = (door: number) => Math.min(99, ...[...enemies.values()].map(({ model }) => Math.hypot(model.position.x - 1.5, model.position.z - door))),
      [door] = doors.filter((one) => Math.abs(one - self.z) > 3 && Math.abs(one - self.z) < 12).sort((a, b) => crowded(b) - crowded(a));
    magazines.lay(new T.Vector3(1.5, 0, door!));
    audio.handle('clatter', Math.abs(door! - self.z));
  }
  const keys = walkKeys({
    ready: () => !document.querySelector('dialog[open]'),
    play: shoot,
    repeat: true,
    aim: arrows,
  });
  instructions(
    matchMedia('(pointer: coarse)').matches
      ? 'Left drag to walk · Right drag to look · Tap to fire · Tap the rounds to reload'
      : 'WASD to walk · Mouse or arrow keys to look · Click or Space to fire · Right button to aim · R to reload · Shift for fast walk on or off · Esc to pause',
  );
  const composer = new EffectComposer(renderer);
  smoothEdges(composer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(view.pass);
  composer.addPass(new OutputPass());
  /** The lens enlarges the middle of the picture by 1 / LENS and bends its rim. */
  const LENS = 0.89;
  const optics = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, clock: { value: 0 } },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float clock;varying vec2 v;
      void main(){vec2 p=v-.5;float r2=dot(p,p);
        vec2 q=.5+p*(${LENS}+.22*r2);vec2 fringe=p*r2*.003;
        vec3 rgb=vec3(texture2D(tDiffuse,q+fringe).r,texture2D(tDiffuse,q).g,texture2D(tDiffuse,q-fringe).b);
        float grain=fract(sin(dot(floor(gl_FragCoord.xy)+floor(clock*24.),vec2(12.9898,78.233)))*43758.5453);
        gl_FragColor=vec4(rgb*(1.-.55*r2)+(grain-.5)*.036,1.);}`,
  });
  composer.addPass(optics);
  // Behind a window the picture stands still, so it is not drawn again until the window closes.
  const draw = animate(
    {
      prepare: async () => {
        const target = composer.renderTarget2;
        crowd.upload(renderer);
        await Promise.all([
          warm(renderer, scene, camera, target),
          warm(renderer, view.pass.scene, view.pass.camera, target),
        ]);
      },
      setDrawingBufferSize: (w, h, ratio) => {
        renderer.setDrawingBufferSize(w, h, ratio);
        // Composer uses physical pixels at its initial scale of one.
        composer.setSize(canvas.width, canvas.height);
      },
      render: () => composer.render(),
    },
    scene,
    camera,
    (passed) => {
      const modal = !!document.querySelector('dialog[open]'),
        // Nothing moves behind the window of a paused game.
        dt = running && modal ? 0 : passed,
        step = running ? dt : 0;
      optics.uniforms.clock!.value = clock;
      clock += dt;
      if (cooldown > 0 && (cooldown = Math.max(0, cooldown - dt)) === 0 && queued) shoot();
      if (marker > 0 && (marker -= dt) <= 0) delete cross.dataset.hit;
      dust.tick(dt);
      if (step) supply(step);
      // The pistol leaves the eye for a new magazine and comes back after it.
      const sighted = aiming && !gun.changing;
      raised = clamp(raised + (sighted ? dt : -dt) / 0.17, 0, 1);
      const sights = raised * raised * (3 - 2 * raised);
      if (Math.abs(camera.fov - field(sights)) > 1e-4) {
        camera.fov = field(sights);
        camera.updateProjectionMatrix();
      }
      cross.toggleAttribute('data-sights', sighted);
      cross.toggleAttribute('data-busy', gun.changing);
      const diagonal = keys.side && keys.ahead ? Math.SQRT1_2 : 1,
        pace = (keys.fast && !aiming ? SPRINT : PACE) * (1 - 0.4 * sights),
        f = (ahead = stride(ahead, (moveForward + keys.ahead * diagonal) * pace, step)),
        s = (side = stride(side, (moveSide + keys.side * diagonal) * pace, step));
      turn(...keys.look(step, 1 + 0.4 * sights), step);
      // Turning the view stops the repeat of a held Space, so the trigger goes on by itself.
      if (step && keys.trigger && clock - lastShot > 0.27) shoot();
      self.x = clamp(
        self.x + (s * Math.cos(self.angle) - f * Math.sin(self.angle)) * step,
        -2.22,
        2.22,
      );
      self.z = clamp(
        self.z + (-s * Math.sin(self.angle) - f * Math.cos(self.angle)) * step,
        -22.3,
        22.3,
      );
      const steps = walk(dt, running ? Math.hypot(f, s) : 0);
      stance = { walking: steps.walking, running: steps.running, sights };
      hand.step(dt);
      const { flash, kick } = view.update(dt, camera.aspect, clock, steps, reduced.matches, sights, gun);
      // Every step lifts the eye and swings it over the foot that carries. Along the sights a player walks softly.
      const leap = reduced.matches ? 0 : steps.walking * (1 - 0.6 * sights),
        sway = leap * steps.swing * (0.016 + 0.014 * steps.running);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(
        pitch + hand.up,
        self.angle + hand.side,
        reduced.matches ? 0 : 0.015 * kick - leap * steps.swing * (0.006 + 0.005 * steps.running),
      );
      camera.position.set(
        self.x + Math.cos(self.angle) * sway,
        EYE + leap * (steps.lift - 0.4) * (0.052 + 0.036 * steps.running),
        self.z - Math.sin(self.angle) * sway,
      );
      // The gap of the reticle is as wide as the shots scatter.
      const half = innerHeight / 2 / LENS / Math.tan((camera.fov * Math.PI) / 360),
        gap = Math.round(Math.tan(hand.spread(stance)) * half * 2) / 2;
      if (gap !== opening) cross.style.setProperty('--spread', `${(opening = gap)}px`);
      torch.position.copy(camera.position);
      torch.target.position
        .copy(camera.position)
        .add(camera.getWorldDirection(forwardVector).multiplyScalar(8));
      torch.intensity = 5 + flash * 12;
      if (running) {
        if (step) letIn(step);
        for (const e of enemies.values()) {
          const { position: ep, rotation } = e.model,
            d = Math.hypot(ep.x - self.x, ep.z - self.z),
            // Out of the room or through the gate first, then straight to the player.
            way = wayOut(ep),
            goal = way ?? self,
            far = Math.hypot(goal.x - ep.x, goal.z - ep.z);
          // Whoever is still behind a wall or far down the corridor hurries to get closer.
          e.stride = e.speed * (way ? 1.6 : 1 + 0.9 * clamp((d - 15) / 8, 0, 1));
          if (d > 0.68) {
            ep.x += ((goal.x - ep.x) / far) * step * e.stride;
            ep.z += ((goal.z - ep.z) / far) * step * e.stride;
          } else health = Math.max(0, health - step * 10);
          const left = Math.atan2(goal.x - ep.x, goal.z - ep.z) - rotation.y;
          rotation.y += Math.atan2(Math.sin(left), Math.cos(left)) * (1 - Math.exp(-step * 8));
        }
        if (step) {
          spaceEnemies(10);
          murmur(step);
        }
        for (const e of enemies.values()) {
          const ep = e.model.position;
          e.pose(step, e.stride, Math.hypot(ep.x - self.x, ep.z - self.z));
        }
        if (!enemies.size && !expected.length) {
          if (step && !wait) announce(wave + 1);
          wait += step;
          if (wait > 2) {
            wait = 0;
            freshWave();
          }
        }
        if (health === 0) {
          running = aiming = queued = false;
          ended = clock;
          banner.hidden = true;
          mouse.free();
          lendEscape();
          document.body.dataset.outcome = 'lost';
        }
      }
      for (const enemy of falling) {
        const { thud, still } = enemy.fall(dt);
        if (thud) audio.fall(Math.hypot(enemy.model.position.x - self.x, enemy.model.position.z - self.z));
        if (!still) continue;
        bodies.add(enemy);
        falling.delete(enemy);
      }
      crowd.show();
      magazines.show(dt, clock, camera, reduced.matches, (at) => audio.handle('clatter', Math.hypot(at.x - self.x, at.z - self.z)));
      if (music) follow(music, { running, fighting: audio.fighting, health });
      const hideStart = running;
      const action = wave ? 'RESTART' : 'START';
      if (beginButton.hidden !== hideStart) beginButton.hidden = hideStart;
      if (beginButton.textContent !== action) beginButton.textContent = action;
      if (cross.hidden !== !running) cross.hidden = halt.hidden = !running;
      if (manual.hidden !== !!wave) manual.hidden = !!wave;
      counted.show(gun, running, clock);
      setReadout(wave ? state() : '');
    },
    undefined,
    () => !document.querySelector('dialog[open]'),
  );
  document.addEventListener('close', draw, true);
});
