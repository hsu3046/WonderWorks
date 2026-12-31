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
import { healthMeter, roundsCounter, type Weapon } from './counter';
import { AID, vitals } from './vitals';
import { supplies, type Find } from './supplies';
import { crumb, finishes } from './room';
import { smoothEdges, warm } from '../../shared/runtime/quality';
import { walkKeys } from '../../shared/runtime/walk-keys';
import { follow, openMusic } from './music';
import { surfaces } from './surfaces';
import { assault, plan } from './waves';
import { ARMS, BOX, cone, impulse, pattern, READY, shells, shove, spill, TUBE } from './shells.ts';
import { doors, keepInside, keepPlayer, placeOf, rooms, route, sill, spaces, visible } from './ward.ts';
import { fittings, loadFittings } from './fittings';
import { barrier, blocks as furnished, freeSpot, overturn, stepAround } from './furniture.ts';
import { windUpDistance } from './hound';
import { inReach, limitPlayerStep, pursue, separateCrowd, turns, type Position } from './crowd';
import { swingDoors } from './flaps';
import { loadCast } from './cast';
import { infectedCrowd, settledBodies, type Infected } from './infected';
import { gait, handling, scatter, type Stance } from './handling';
import { firstPerson, loadHands } from './view';
import { debris } from './feedback';
import { listeners, locate, type Walker } from './pursuit';
import { chorus } from './chorus';
import { soundscape, type Groan } from './sound';
import type { Struck } from './foley';
import './game.css';
import { arrows, cover, dragGain, EYE, FIELD, field, firstHit, friction, MOUSE, movementScale, PACE, SPRINT, stride, takeHit, type Target } from './aim';
import { holdMouse } from './mouse';
import { legend, pauseWindow } from './pause';
import type { Pose, Sight } from './pose';

run(async () => {
  const renderer = webgl(),
    // Fetch the people and the surfaces while the corridor is being built.
    anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()),
    arriving = loadCast(anisotropy),
    gripping = loadHands(anisotropy),
    fitting = loadFittings(),
    { finish, arrived, cloud } = finishes(renderer, anisotropy),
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
    const ledge = box(scene, concrete, sill.x, 1.05, z, sill.width, sill.thickness, 3.75);
    ledge.rotation.z = sill.tilt;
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
  const wired = new T.MeshStandardMaterial({ color: 0x1d2524, roughness: 0.22, metalness: 0 });
  wired.userData.sound = 'glass';
  const panels = annex(scene, { wall, slab: concrete, tiles, metal, enamel, wired });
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
  // Less of it lies in the rooms, most of it along their walls.
  {
    const litter = random(4021),
      rubble = new T.InstancedMesh(crumb(litter, 0.4), plaster, 210),
      chip = new T.Object3D();
    for (let i = 0; i < rubble.count; i++) {
      const { x0, x1, z0, z1 } = spaces[i % spaces.length]!,
        size = 0.02 + litter() ** 2.6 * 0.2,
        edge = (from: number, to: number) => from + 0.08 + (to - from - 0.16) * (0.5 + (litter() < 0.5 ? -0.5 : 0.5) * litter() ** 0.4);
      chip.position.set(edge(x0, x1), size * 0.2, edge(z0, z1));
      chip.scale.set(size * (0.8 + 0.6 * litter()), size, size * (0.7 + litter() * 0.6));
      chip.rotation.set((litter() - 0.5) * 0.3, litter() * 6.3, (litter() - 0.5) * 0.3);
      chip.updateMatrix();
      rubble.setMatrixAt(i, chip.matrix);
      rubble.setColorAt(i, new T.Color(fallen[Math.floor(litter() * 5)]!).multiplyScalar(1.1 + litter() * 0.8));
    }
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
    // Boards do not go through the wheels of what stands there.
    const { x } = scrap.position;
    if (furnished.some(({ x0, x1, z0, z1 }) => x > x0 - 0.2 && x < x1 + 0.2 && z > z0 - 0.9 && z < z1 + 0.9)) scrap.removeFromParent();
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
  const [cast, hands, kit] = await Promise.all([arriving, gripping, fitting, arrived]);
  /** Where the game begins: beside the door of the first room to search. */
  const start: Pose = { x: 0, z: -5.6, angle: 0.045 };
  overturn(Math.random, start);
  const view = firstPerson(hands),
    dust = debris(scene),
    furniture = fittings(scene, kit, cloud),
    painted = finish('metal', { own: true }),
    flaps = swingDoors(scene, { enamel: painted, metal: finish('metal', { own: true }), wired }),
    environment = surfaces(scene, dust.scatter, [...furniture.solids, ...flaps.solids]),
    gun = rounds(),
    tube = shells(),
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
  painted.color.copy(enamel.color);
  const crowd = infectedCrowd(scene, camera, cast);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const forwardVector = new T.Vector3(),
    contact = new T.Vector3();
  const enemies = new Map<number, Infected>();
  const falling = new Set<Infected>();
  // A fresh sequence on each visit, independent of the corridor, the player's shots and the loot.
  const arrivals = random(Math.random() * 0x100000000);
  function letIn(seconds: number) {
    for (const arrival of rules.enter(seconds, self)) {
      const { x, z } = arrival,
        one = crowd.create(++counter, arrival),
        goal = route(arrival, self) ?? self;
      one.model.rotation.y = Math.atan2(goal.x - x, goal.z - z);
      enemies.set(counter, one);
    }
  }
  /** Everybody who can push a swing door open. */
  function* passing() {
    for (const { model } of enemies.values()) yield model.position;
    for (const { model } of falling) yield model.position;
  }
  const banged = ({ x, z }: Position) => audio.door(...heading(x - self.x, z - self.z));
  const bodies = settledBodies();
  const footprints: T.Vector3[] = [],
    obstacles: Position[] = [];
  function spaceEnemies(first: ReadonlySet<Position>) {
    // The footprints used for turns still point at the moving models.
    obstacles.length = 0;
    // The next row gives way to a falling head until it is below knee height.
    for (const e of falling) {
      const head = e.skull();
      if (head.y > 0.43) obstacles.push(head);
    }
    obstacles.push(self);
    separateCrowd(footprints, obstacles, first);
  }
  /** From the patient to the hound, in wardrobe order. */
  const voices = [1, 0.9, 1.24, 0.96, 1.08, 0.81, 0.92],
    groans = new Map<number, Groan>();
  let speak = chorus();
  const walkers: Walker[] = [];
  let nextWarning = 0;
  function heading(x: number, z: number): [away: number, side: number] {
    const { away, side } = locate(x, z, self.angle);
    return [away, side];
  }
  function murmur(seconds: number) {
    if (!audio.on) return;
    for (const p of walkers) {
      const voice = groans.get(p.id);
      if (voice && !voice.place(p)) groans.delete(p.id);
    }
    const { steps, warning } = listeners(walkers);
    for (const p of steps) {
      const e = enemies.get(p.id)!;
      audio.tread(p, voices[e.kind]!);
    }
    nextWarning = Math.max(0, nextWarning - seconds);
    if (warning && !nextWarning) {
      const one = enemies.get(warning.id)!;
      const voice = audio.groan(warning, voices[one.kind]!, true);
      if (voice) {
        groans.get(warning.id)?.hush();
        groans.set(warning.id, voice);
        nextWarning = 2.6;
        return;
      }
    }
    if (groans.size >= 2) return;
    const id = speak(seconds, walkers);
    if (id === undefined || groans.has(id)) return;
    const one = enemies.get(id)!,
      voice = audio.groan(walkers.find(p => p.id === id)!, voices[one.kind]!, false);
    if (voice) groans.set(id, voice);
  }
  function hushAll() {
    nextWarning = 0;
    audio.silenceHound();
    for (const voice of groans.values()) voice.hush();
    groans.clear();
  }
  let marker = 0;
  function impact(id: number, down: boolean, head: boolean, from: Sight, shotgunPower?: number) {
    const target = enemies.get(id)!,
      away = target.model.position.distanceTo(camera.position);
    // A headshot should not lose its marker to another pellet in the same blast.
    if (head || marker <= 0 || cross.dataset.hit !== 'head') {
      marker = head ? 0.32 : down ? 0.24 : 0.14;
      cross.dataset.hit = head ? 'head' : down ? 'down' : 'hit';
    }
    audio.hit('body', away, head);
    target.flinch();
    const level = Math.cos(from.pitch),
      way = new T.Vector3(-Math.sin(from.angle) * level, Math.sin(from.pitch), -Math.cos(from.angle) * level),
      at = new T.Vector3(from.x, from.height, from.z),
      { x, z } = target.model.position;
    at.addScaledVector(way, ((x - from.x) * way.x + (z - from.z) * way.z) / Math.max(1e-6, level ** 2));
    if (head) {
      const skull = target.skull();
      contact.copy(skull);
      // The nearest point on the shot line, inset from the front of the face.
      const along = at.sub(contact).dot(way);
      at.addScaledVector(way, -along).clampLength(0, skull.r * 0.65);
      contact.add(at).addScaledVector(way, -skull.r * 0.54);
      at.copy(contact);
    } else if (target.dog) target.impact(contact);
    else {
      contact.set(at.x - x, 0, at.z - z).clampLength(0, 0.22);
      contact.add(new T.Vector3(x, Math.max(0.12, at.y), z)).addScaledVector(way, -0.13);
    }
    if (!target.dog) target.wound(contact, head, shotgunPower);
    dust.burst(contact, way, head, down, shotgunPower, reduced.matches);
    if (!down) return;
    enemies.delete(id);
    groans.get(id)?.hush();
    groans.delete(id);
    if (target.dog) audio.silenceHound();
    else audio.cry(...heading(target.model.position.x - self.x, target.model.position.z - self.z), voices[target.kind]!);
    falling.add(target);
    // One bullet in the head lets a body collapse. A load of shot throws it back all the same.
    target.drop(at, way.multiplyScalar(shotgunPower ?? (head ? 1 : 0.65)), head && shotgunPower === undefined);
    if (rng() < luck(gun.left + magazines.count('magazine') * MAGAZINE)) magazines.drop(x, z, self);
    else if (tube.owned && rng() < spill(tube.left + magazines.count('shells') * BOX)) magazines.drop(x, z, self, 'shells');
  }
  let self: Pose = { ...start },
    pitch = 0,
    wave = 0,
    rules = assault(1, arrivals),
    health = vitals(),
    hurt = health.effect(reduced.matches),
    score = 0,
    counter = 0,
    clock = 0,
    cooldown = 0,
    wait = 0,
    running = false;
  function* targets(): Generator<[number, Target]> {
    for (const [id, enemy] of enemies) {
      const { model } = enemy, { x, z } = model.position, skull = enemy.skull();
      yield [id, {
        x, z, top: skull.y - 0.75 * skull.r, skull,
        canine: enemy.dog ? enemy.targets() : undefined,
      }];
    }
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
    angle: self.angle + hand.side + hurt.yaw,
    pitch: pitch + hand.up + hurt.pitch,
    height: camera.position.y,
  });
  /** Turn the view by these angles, a little less while the reticle is on somebody. */
  function turn(left: number, up: number, seconds: number) {
    const part = seconds > 0 ? friction(cover(eye(), figures()), Math.hypot(left, up) / seconds) : 0;
    self.angle += left * part;
    pitch = clamp(pitch + up * part, -1.35, 1.35);
  }
  function trace(p: Sight, all: Iterable<[number, Target]>) {
    const surface = environment.trace(p),
      best = firstHit(p, all, Math.min(24, (surface?.distance ?? Infinity) * Math.cos(p.pitch)));
    return { surface, best };
  }
  function fire(sight: Sight, scattered: Sight) {
    // An unobstructed head under the reticle must survive random pistol spread.
    const all = [...targets()], centre = trace(sight, all);
    const p = centre.best?.head ? sight : scattered;
    const { best, surface } = p === sight ? centre : trace(p, all);
    if (best) {
      const down = takeHit(enemies.get(best.id)!, best.head);
      impact(best.id, down, best.head, p);
      if (down) score += 100;
    } else if (surface) {
      environment.show(surface);
      furniture.knock(surface, p);
      audio.hit(struck(surface), surface.distance);
    }
  }
  /** Damage is per pellet. Resolve feedback, knockback and points once per target. */
  function blast(p: Sight) {
    const all = [...targets()],
      met = new Map<number, { force: number; head: boolean; sight: Sight }>();
    let sounds = 2;
    for (const [left, up] of pattern(rng, stance.sights)) {
      const one = { ...p, angle: p.angle + left / Math.cos(p.pitch), pitch: p.pitch + up },
        standing = all.filter(([id]) => enemies.get(id)!.hp > 0),
        { surface, best } = trace(one, standing);
      if (best) {
        const enemy = enemies.get(best.id)!,
          { x, z } = enemy.model.position,
          prev = met.get(best.id);
        takeHit(enemy, best.head);
        met.set(best.id, {
          force: (prev?.force ?? 0) + impulse(Math.hypot(x - p.x, z - p.z), best.head),
          head: best.head || !!prev?.head,
          sight: !prev || (best.head && !prev.head) ? one : prev.sight,
        });
      } else if (surface) {
        environment.show(surface);
        furniture.knock(surface, one);
        if (sounds-- > 0) audio.hit(struck(surface), surface.distance);
      }
    }
    for (const [id, { force, head, sight }] of met) {
      const e = enemies.get(id)!,
        { x, z } = e.model.position,
        far = Math.hypot(x - p.x, z - p.z) || 1,
        back = shove(force) / far,
        down = e.hp === 0;
      e.push.x += (x - p.x) * back;
      e.push.z += (z - p.z) * back;
      impact(id, down, head, sight, 1 + 0.12 * Math.min(6, force));
      if (down) score += 100;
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
    rules = assault(++wave, arrivals);
    crowd.lineUp(wave, rules.count);
    letIn(0);
    stock();
  }
  /** The rooms are a way out of a crowd, and sometimes there is help in one: the shotgun, or a first-aid kit. */
  function stock() {
    const here = placeOf(self),
      others = rooms.filter((room) => spaces.indexOf(room) !== here),
      off = ({ z0, z1 }: (typeof rooms)[number]) => Math.max(z0 - self.z, self.z - z1, 0),
      put = (kind: Find, room: (typeof rooms)[number]) => {
        const { x, z } = freeSpot(room, rng);
        magazines.lay(new T.Vector3(x, 0, z), undefined, kind);
      };
    // One that nobody has needed yet stays where it is, and no other one comes.
    if (wave > 1 && !magazines.count('kit') && rng() < AID) put('kit', others[Math.floor(rng() * others.length)]!);
    if (tube.owned || wave < ARMS || magazines.count('shotgun')) return;
    put('shotgun', others.sort((a, b) => off(a) - off(b))[0]!);
    counted.say('There is a shotgun in one of the rooms', clock, 5);
  }
  function clearEffects() {
    for (const enemy of falling) enemy.dispose();
    falling.clear();
    bodies.clear();
    dust.clear();
    environment.clear();
    furniture.settle();
    overturn(Math.random, start);
    furniture.move(barrier);
    flaps.settle();
    magazines.clear();
  }
  function begin() {
    delete document.body.dataset.outcome;
    delete document.body.dataset.dying;
    outcome.hidden = true;
    keys.release();
    canvas.focus({preventScroll:true});
    void mouse.take();
    for (const id of enemies.keys()) removeEnemy(id);
    hushAll();
    speak = chorus();
    audio.unlock();
    audio.reset();
    clearEffects();
    self = { ...start };
    pitch = 0;
    stickId = -1;
    moveSide = moveForward = side = ahead = 0;
    cooldown = marker = raised = 0;
    aiming = queued = false;
    gun.reset();
    tube.reset();
    weapon = wanted = 'pistol';
    lowered = 0;
    eager = false;
    hand.reset();
    counted.clear();
    without = 0;
    delete cross.dataset.hit;
    health = vitals();
    hurt = health.effect(reduced.matches);
    wave = 0;
    score = 0;
    wait = 0;
    running = true;
    lendEscape();
    announce(1);
    freshWave();
    draw();
  }
  const outcome = document.querySelector<HTMLElement>('#ww-outcome')!;
  const beginButton = btn('START', () => {
    if (!running && (!hurt.fall || hurt.fall.over)) begin();
  }, document.body);
  beginButton.id = 'ww-game-start';
  // The first drawn frame shows it.
  beginButton.hidden = true;
  // The gallery hides the native header. On its own page the score stays below the title.
  if (document.body.dataset.wwWork) document.body.append(document.querySelector('#readout')!);
  const manual = legend(document.body);
  manual.hidden = true;
  const settings = document.querySelector<HTMLDialogElement>('#ww-guide');
  settings?.addEventListener('ww-menu-open', openMenu);
  /** The game and its sounds stop, and the pointer is free. */
  function pause() {
    if (!running || document.querySelector('dialog[open]')) return;
    if (settings) document.getElementById('ww-open')!.click();
    else openMenu();
  }
  function openMenu() {
    if (!running) return menu.open(false);
    keys.release();
    aiming = queued = eager = false;
    stickId = -1;
    moveSide = moveForward = 0;
    hushAll();
    audio.pause(true);
    menu.open(true);
    mouse.free();
  }
  /** Close the window once the mouse is back in the game. */
  async function resume(then?: () => void) {
    if (!menu.shown || menu.waiting) return;
    menu.wait(true);
    const ready = await mouse.take();
    menu.wait(false);
    if (!ready || !menu.shown) return;
    menu.close();
    canvas.focus({ preventScroll: true });
    audio.unlock();
    audio.pause(false);
    then?.();
  }
  const menu = pauseWindow({
    resume: () => void resume(),
    restart: () => void resume(begin),
    sound: {
      get on() {
        return audio.on;
      },
      toggle: () => audio.toggle(),
    },
  });
  const mouse = holdMouse(canvas, {
    look: (right, down) => {
      if (!running) return;
      // Along the sights a movement covers as much of the picture as from the hip.
      const gain = (MOUSE * menu.sensitivity * Math.tan((camera.fov * Math.PI) / 360)) / Math.tan((FIELD * Math.PI) / 360);
      self.angle -= right * gain;
      pitch = clamp(pitch - down * gain, -1.35, 1.35);
    },
    press: (button) => {
      if (!running) return;
      if (button === 2) aiming = true;
      if (button === 0) pull();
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
  if (settings) halt.remove();
  window.addEventListener('keydown', (e) => {
    if (!settings && e.key === 'Escape' && !e.repeat) pause();
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.code === 'KeyR') reload();
    else if (e.code === 'Digit1') swap('pistol');
    else if (e.code === 'Digit2') swap('shotgun');
    else if (e.code === 'Digit3' || e.code === 'Numpad3') useKit();
    else if (e.code === 'KeyQ') swap();
  });
  // One turn of a wheel, or one long stroke on a trackpad, is one change.
  let rolled = 0;
  canvas.addEventListener(
    'wheel',
    ({ timeStamp }) => {
      if (timeStamp - rolled > 260) swap();
      rolled = timeStamp;
    },
    { passive: true },
  );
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
    fighting: running && enemies.size + rules.pending > 0 && !document.querySelector('dialog[open]'),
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
  const counted = roundsCounter(document.body, reload, () => swap());
  const showHealth = healthMeter(document.body, useKit);
  const lang = document.querySelector<HTMLElement>('#ww-signature')?.lang ?? document.documentElement.lang;
  const message = (en: string, ko: string, ja: string) => lang === 'ko' ? ko : lang === 'ja' ? ja : en;
  function recovered(amount: number) {
    counted.say(message(`+${amount} health`, `체력 +${amount}`, `体力 +${amount}`), clock);
  }
  function useKit() {
    if (!running || document.querySelector('dialog[open]')) return;
    const before = health.left;
    if (health.useKit()) {
      audio.handle('pocket');
      recovered(health.left - before);
    } else if (!health.kits) counted.say(message('No medkits', '보유한 구급약이 없습니다', '救急キットがありません'), clock);
    else counted.say(message('Health is full', '체력이 가득 찼습니다', '体力は満タンです'), clock);
  }
  let touchX = 0,
    touchY = 0,
    lookTravel = 0,
    lookTime = 0,
    lookSpeed = 0,
    stickId = -1;
  drag({
    start: (x, y, id) => {
      if (!running) return;
      if (mouse.loose) void mouse.take();
      lookTravel = lookSpeed = 0;
      lookTime = performance.now();
      if (matchMedia('(pointer:coarse)').matches && x < innerWidth * 0.43) {
        stickId = id;
        touchX = x;
        touchY = y;
      }
    },
    move: (x, y, dx, dy, id) => {
      if (!running) return;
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
      } else if (lookTravel < 6) pull();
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
    /** Fire as soon as the shell in the hand is in the tube. */
    eager = false,
    /** What is in the hands, what the player wants there, and how far it is lowered for the change: 0 to 1. */
    weapon: Weapon = 'pistol',
    wanted: Weapon = 'pistol',
    lowered = 0,
    /** Half the gap of the reticle, in pixels. */
    opening = '',
    /** Seconds without a single round anywhere. */
    without = 0;
  const state = () => `Wave ${wave} · ${score} pts`;
  /** A click or a tap that comes a moment too early still counts. */
  function pull() {
    if (!running) return;
    if (cooldown > 0) queued = cooldown < 0.14;
    else shoot();
  }
  function shoot() {
    if (!running || cooldown > 0 || wanted !== weapon || lowered > 0.3) return;
    const long = weapon === 'shotgun';
    if (long && tube.changing) {
      eager = !!tube.loaded;
      tube.fire();
      return;
    }
    if (long ? !tube.ready : gun.changing) return;
    cooldown = long ? READY + 0.01 : 0.21;
    lastShot = clock;
    queued = eager = false;
    audio.unlock();
    if (!(long ? tube.fire() : gun.fire())) {
      // Nothing but a click. The hand knows what to do next.
      cooldown = 0.21;
      audio.handle('empty');
      if (armed().spare) reload();
      else if (long ? gun.left : tube.left) swap();
      return;
    }
    view.shoot();
    const sight = eye();
    if (long) {
      audio.blast();
      blast(sight);
      pitch = clamp(pitch + hand.shoot(stance.sights, rng(), reduced.matches, 1.9), -1.35, 1.35);
      return;
    }
    audio.shot();
    const [left, up] = scatter(hand.spread(stance), rng(), rng());
    fire(sight, { ...sight, angle: sight.angle + left / Math.cos(sight.pitch), pitch: sight.pitch + up });
    // The next shot goes where the kick has thrown the pistol, unless the player pulls it down.
    pitch = clamp(pitch + hand.shoot(stance.sights, rng(), reduced.matches), -1.35, 1.35);
  }
  function reload() {
    if (!running || wanted !== weapon || !armed().change()) return;
    queued = false;
    audio.unlock();
  }
  const armed = () => (weapon === 'shotgun' ? tube : gun);
  /** Take the other weapon, or this one. */
  function swap(to: Weapon = wanted === 'pistol' ? 'shotgun' : 'pistol') {
    if (!running || !tube.owned || wanted === to) return;
    wanted = to;
    queued = eager = false;
    audio.unlock();
    audio.handle('pocket');
  }
  /** One weapon goes down and the other one comes up. */
  function change(step: number) {
    if (wanted === weapon) {
      lowered = Math.max(0, lowered - step / 0.2);
      return;
    }
    lowered = Math.min(1, lowered + step / 0.15);
    if (lowered < 1) return;
    armed().stop();
    weapon = wanted;
    if (weapon === 'shotgun') tube.draw();
    // It still has to be pumped if that was cut short.
    cooldown = weapon === 'shotgun' && !tube.ready ? tube.wait + 0.01 : 0;
  }
  const heard: Record<Moment, () => void> = {
    out: () => audio.handle('out'),
    clatter: () => audio.handle('clatter', 1.2),
    in: () => audio.handle('in'),
    pull: () => audio.handle('pull'),
    slide: () => audio.handle('slide'),
  };
  /** Change the magazine, pick up what lies on the floor and never leave anybody without a way out. */
  function supply(step: number) {
    for (const moment of gun.step(step)) heard[moment]();
    for (const moment of tube.step(step)) audio.pump(moment);
    change(step);
    if (eager && !tube.changing) shoot();
    const before = gun.spare;
    const shot = tube.spare;
    const beforeHealth = health.left;
    const taking: Record<Find, () => boolean> = {
      magazine: gun.take,
      shells: tube.take,
      shotgun: tube.find,
      kit: health.takeKit,
    };
    for (const kind of magazines.collect(self, (one) => taking[one]())) {
      audio.handle('pocket');
      if (kind === 'shotgun') {
        swap('shotgun');
        counted.say(matchMedia('(pointer: coarse)').matches ? 'Shotgun · Tap its name to change weapons' : 'Shotgun · [1] and [2] change weapons', clock, 4);
      }
      // A pickup near the carry limit can add less than there is in it.
      else if (kind === 'kit') {
        if (health.left > beforeHealth) recovered(health.left - beforeHealth);
        else counted.say(matchMedia('(pointer: coarse)').matches
          ? message('Medkit saved · Tap + to use', '구급약 보관 · + 눌러 사용', '救急キットを保管 · ＋で使用')
          : message('Medkit saved · [3] to use', '구급약 보관 · [3]번 키로 사용', '救急キットを保管 · [3]で使用'), clock, 2.5);
      }
      else counted.say(kind === 'shells' ? `+${tube.spare - shot} shells` : `+${gun.spare - before} to reserve`, clock);
    }
    without = gun.left || tube.left || magazines.count('magazine') ? 0 : without + step;
    if (without < 1.2) return;
    without = 0;
    // In front of a doorway that is a few steps away, and far from the others.
    const crowded = (door: number) => Math.min(99, ...[...enemies.values()].map(({ model }) => Math.hypot(model.position.x - 1.5, model.position.z - door))),
      [door] = doors.filter((one) => Math.abs(one - self.z) > 3 && Math.abs(one - self.z) < 12).sort((a, b) => crowded(b) - crowded(a));
    magazines.lay(new T.Vector3(1.5, 0, door!));
    audio.handle('clatter', Math.abs(door! - self.z));
  }
  const keys = walkKeys({
    ready: () => running && !document.querySelector('dialog[open]'),
    play: shoot,
    repeat: true,
    aim: arrows,
  });
  instructions(
    matchMedia('(pointer: coarse)').matches
      ? 'Left drag to walk · Right drag to look · Tap to fire · Tap ammo to reload · Tap + to use a medkit'
      : 'WASD to walk · Mouse or arrow keys to look · Click or Space to fire · Right button to aim · R to reload · 1 and 2 to switch weapon · 3 to use a medkit · Shift for fast walk on or off · Esc to pause',
  );
  const composer = new EffectComposer(renderer);
  smoothEdges(composer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(view.pass);
  composer.addPass(new OutputPass());
  /** The lens enlarges the middle of the picture by 1 / LENS and bends its rim. */
  const LENS = 0.89;
  const optics = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, clock: { value: 0 }, wound: { value: new T.Vector4(0, 0, 0, 0) }, fade: { value: 0 } },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float clock, fade;uniform vec4 wound;varying vec2 v;
      void main(){vec2 p=v-.5;float r2=dot(p,p);
        vec2 q=.5+p*(${LENS}+.22*r2);vec2 fringe=p*r2*.003;
        vec3 rgb=vec3(texture2D(tDiffuse,q+fringe).r,texture2D(tDiffuse,q).g,texture2D(tDiffuse,q-fringe).b);
        float grain=fract(sin(dot(floor(gl_FragCoord.xy)+floor(clock*24.),vec2(12.9898,78.233)))*43758.5453);
        rgb = rgb * (1. - .55*r2) + (grain-.5)*.036;
        // Keep the sights clear. A blow from behind colours the bottom edge.
        if (wound.x + wound.y > 0.) {
          vec2 edge = abs(p) * 2.;
          float rim = smoothstep(.32, 1.13, length(edge));
          float border = smoothstep(.64, 1., max(edge.x, edge.y));
          float direction = 1. + .82 * dot(vec2(p.x, -p.y), wound.zw);
          float bruise = (.46 * rim + .28 * border) * direction * wound.x
                       + (.14 * rim + .18 * border) * wound.y;
          rgb = mix(rgb, vec3(.52 + .19 * wound.x, .016, .031), min(.91, bruise));
        }
        // Peripheral vision fades first. Keep the centre visible through the landing.
        if (fade > 0.) {
          float shade = clamp(fade + 2.4 * r2 * fade * (1. - fade), 0., 1.);
          rgb = mix(rgb, vec3(dot(rgb, vec3(.21, .72, .07))), shade * .7) * (1. - shade);
        }
        gl_FragColor=vec4(rgb,1.);}`,
  });
  composer.addPass(optics);
  function advance(seconds: number) {
    let attackers = 0, nearest = Infinity, right = 0, behind = 0, dog = false;
    if (running && seconds > 0) {
      letIn(seconds);
      footprints.length = 0;
      for (const e of enemies.values()) footprints.push(e.model.position);
      const { first, behind: after } = turns(footprints, self);
      for (const e of enemies.values()) {
        const { position, rotation } = e.model,
          { x, z } = position,
          thrown = 1 - Math.exp(-seconds * 8),
          // Nobody walks on before the feet are under the body again.
          footing = 1 - Math.min(1, 1.6 * Math.hypot(e.push.x, e.push.z)),
          { angle, stride } = pursue(position, self, e.speed * footing, e.lane, seconds, after.get(position), e.dog);
        if (footing < 1) {
          position.x += e.push.x * thrown;
          position.z += e.push.z * thrown;
          e.push.x *= 1 - thrown;
          e.push.z *= 1 - thrown;
          keepInside(position, { x, z });
        }
        e.stride = stride;
        const left = angle - rotation.y;
        rotation.y += Math.atan2(Math.sin(left), Math.cos(left)) * (1 - Math.exp(-seconds * (e.dog ? 14 : 8)));
      }
      // Count contacts only after everyone has a place. A neighbour can push an attacker out of reach.
      spaceEnemies(first);
      for (const e of enemies.values()) {
        const p = e.model.position, x = p.x - self.x, z = p.z - self.z, distance = Math.hypot(x, z);
        if (!inReach(p, self, distance)) continue;
        attackers++;
        if (distance < nearest) {
          nearest = distance;
          dog = e.dog;
          const scale = 1 / Math.max(0.5, distance);
          right = (x * Math.cos(self.angle) - z * Math.sin(self.angle)) * scale;
          behind = (x * Math.sin(self.angle) + z * Math.cos(self.angle)) * scale;
        }
      }
      walkers.length = 0;
      const ready = health.canWindUp(attackers);
      for (const [id, e] of enemies) {
        const p = e.model.position, x = p.x - self.x, z = p.z - self.z, distance = Math.hypot(x, z);
        const landed = e.pose(seconds, e.stride, distance, ready && e.dog && distance <= windUpDistance && visible(self, p, 0));
        if (!audio.on) continue;
        const where = locate(x, z, self.angle);
        if (e.dog) audio.hunt(where, landed, voices[e.kind]!);
        else walkers.push({ id, landed, ...where });
      }
      murmur(seconds);
    } else if (hurt.fall && hurt.fall.fade < 1 && seconds > 0) {
      // Let the last reach play out without moving the crowd or scoring more blows.
      for (const e of enemies.values()) {
        const p = e.model.position;
        e.stride *= Math.exp(-seconds * 8);
        e.pose(Math.min(seconds, 0.065), e.stride, Math.hypot(p.x - self.x, p.z - self.z), false);
      }
    }
    if (health.step(seconds, attackers, right, behind)) audio.wound(right, health.left === 0, dog);
    hurt = health.effect(reduced.matches);
    optics.uniforms.wound!.value.set(hurt.pulse, hurt.critical, hurt.side, hurt.back);
    optics.uniforms.fade!.value = hurt.fall?.fade ?? 0;
    if (running && !health.left) {
      running = aiming = queued = false;
      stickId = -1;
      moveSide = moveForward = 0;
      document.body.dataset.dying = '';
      banner.hidden = true;
      keys.release();
      hushAll();
      mouse.free();
      lendEscape();
    }
    if (hurt.fall?.over && outcome.hidden) {
      outcome.querySelector('span')!.textContent = `Wave ${wave} · ${score} pts`;
      delete document.body.dataset.dying;
      outcome.hidden = false;
      document.body.dataset.outcome = 'lost';
    }
  }
  // A pause or a fully black result needs no more frames until resume or restart.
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
    (passed, elapsed) => {
      const modal = !!document.querySelector('dialog[open]'),
        // Nothing moves behind the window of a paused game.
        dt = running && modal ? 0 : passed,
        step = running ? dt : 0;
      optics.uniforms.clock!.value = clock;
      clock += dt;
      if (marker > 0 && (marker -= dt) <= 0) delete cross.dataset.hit;
      dust.tick(dt);
      // First the weapon, then the shot that waits for it.
      const waited = cooldown;
      if (step) supply(step);
      if (cooldown > 0 && cooldown === waited && (cooldown = Math.max(0, cooldown - dt)) === 0 && queued) shoot();
      // The pistol leaves the eye for a new magazine and comes back after it.
      const sighted = aiming && !armed().changing && wanted === weapon;
      raised = clamp(raised + (sighted ? dt : -dt) / 0.17, 0, 1);
      const sights = raised * raised * (3 - 2 * raised);
      if (Math.abs(camera.fov - field(sights)) > 1e-4) {
        camera.fov = field(sights);
        camera.updateProjectionMatrix();
      }
      cross.toggleAttribute('data-sights', sighted);
      cross.toggleAttribute('data-busy', armed().changing || wanted !== weapon);
      cross.toggleAttribute('data-shells', weapon === 'shotgun');
      const forward = moveForward + keys.ahead,
        lateral = moveSide + keys.side,
        pace = movementScale(lateral, forward, keys.fast && !aiming, sights),
        f = (ahead = stride(ahead, forward * pace, step)),
        s = (side = stride(side, lateral * pace, step));
      if (running) turn(...keys.look(step, 1 + 0.4 * sights), step);
      // Turning the view stops the repeat of a held Space, so the trigger goes on by itself.
      if (step && keys.trigger && clock - lastShot > 0.27) shoot();
      const oldX = self.x, oldZ = self.z;
      const was = { x: oldX, z: oldZ };
      self.x += (s * Math.cos(self.angle) - f * Math.sin(self.angle)) * step;
      self.z += (-s * Math.sin(self.angle) - f * Math.cos(self.angle)) * step;
      if (step) {
        footprints.length = 0;
        for (const e of enemies.values()) footprints.push(e.model.position);
        limitPlayerStep(self, was, footprints, step);
      }
      // Only the closing shot follows elapsed screen time, so the landing stays with its sound.
      advance(hurt.fall ? elapsed : dt);
      // Holding a movement key against a wall should not produce footsteps.
      const speed = running && step ? Math.hypot(self.x - oldX, self.z - oldZ) / step : 0,
        steps = walk(dt, speed);
      if (steps.landed) audio.footstep(steps.landed, steps.running);
      stance = { walking: steps.walking, running: steps.running, sights };
      hand.step(dt);
      const { flash, kick } = view.update(dt, camera.aspect, clock, steps, reduced.matches, sights, gun, hurt, weapon === 'shotgun' ? tube : undefined, lowered * lowered * (3 - 2 * lowered));
      // Every step lifts the eye and swings it over the foot that carries. Along the sights a player walks softly.
      const leap = reduced.matches ? 0 : steps.walking * (1 - 0.6 * sights),
        sway = leap * steps.swing * (0.016 + 0.014 * steps.running);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(
        pitch + hand.up + hurt.pitch,
        self.angle + hand.side + hurt.yaw,
        reduced.matches ? 0 : hurt.roll + 0.015 * kick - leap * steps.swing * (0.006 + 0.005 * steps.running),
      );
      camera.position.set(
        self.x + Math.cos(self.angle) * sway,
        EYE - hurt.drop + leap * (steps.lift - 0.4) * (0.052 + 0.036 * steps.running),
        self.z - Math.sin(self.angle) * sway,
      );
      if (hurt.fall) {
        const fall = hurt.fall, sin = Math.sin(self.angle), cos = Math.cos(self.angle);
        camera.position.x += fall.slide * cos + fall.retreat * sin;
        camera.position.z += fall.retreat * cos - fall.slide * sin;
        keepPlayer(camera.position, self);
        stepAround(camera.position, 0.2);
        camera.position.y = T.MathUtils.lerp(camera.position.y, 0.17, fall.drop) + fall.bounce;
        camera.rotation.x = T.MathUtils.lerp(camera.rotation.x, -0.09, fall.settle) - fall.nod;
        camera.rotation.y += fall.yaw;
        camera.rotation.z += fall.tilt;
      }
      // The gap of the reticle is as wide as the shots scatter.
      const half = innerHeight / 2 / LENS / Math.tan((camera.fov * Math.PI) / 360),
        pixels = (angle: number) => Math.round(Math.tan(angle) * half * 2) / 2,
        [wide, high] = weapon === 'shotgun' ? cone(sights) : [hand.spread(stance), 0],
        gap = `${pixels(wide)}px`;
      if (gap !== opening) {
        cross.style.setProperty('--spread', (opening = gap));
        cross.style.setProperty('--rise', `${pixels(high)}px`);
      }
      torch.position.copy(camera.position);
      torch.target.position
        .copy(camera.position)
        .add(camera.getWorldDirection(forwardVector).multiplyScalar(8));
      torch.intensity = 5 + flash * 12;
      // The last fall can last longer than the intermission. Let it settle
      // before removing the bodies, including their contacts with other falls.
      if (step && !enemies.size && !rules.pending && !falling.size) {
        if (!wait) {
          bodies.clear();
          dust.clearStains();
          announce(wave + 1);
        }
        wait += step;
        if (wait > 2) {
          wait = 0;
          freshWave();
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
      furniture.show(dt);
      flaps.step(dt, passing(), banged);
      magazines.show(dt, clock, camera, reduced.matches, (at) => audio.handle('clatter', Math.hypot(at.x - self.x, at.z - self.z)));
      if (music) follow(music, { running, fighting: audio.fighting, health: health.percent });
      const hideStart = running || (hurt.fall !== null && !hurt.fall.over);
      const action = wave ? 'RESTART' : 'START';
      if (beginButton.hidden !== hideStart) beginButton.hidden = hideStart;
      if (beginButton.textContent !== action) beginButton.textContent = action;
      if (cross.hidden !== !running) cross.hidden = halt.hidden = !running;
      if (manual.hidden !== !!wave) manual.hidden = !!wave;
      counted.show(armed(), weapon, weapon === 'shotgun' ? TUBE : MAGAZINE, tube.owned, (weapon === 'shotgun' ? gun : tube).left, running, clock);
      showHealth(health.left, health.kits, running);
      setReadout(running ? state() : '');
    },
    undefined,
    () => outcome.hidden && !document.querySelector('dialog[open]'),
  );
  document.addEventListener('close', draw, true);
});
