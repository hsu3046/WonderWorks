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
  keyboard,
  lamp,
  material,
  oval,
  point,
  random,
  setReadout,
  rod,
  run,
  tex,
  webgl,
} from '../shared/studio';
import { surface, wetFloor } from '../shared/film';
import { surfaces } from './surfaces';
import { separateCrowd, reserveLanding } from './crowd';
import { infectedFactory, settledBodies } from './infected';
import { firstPerson } from './view';
import { debris, soundscape } from './feedback';
import './game.css';
import { rooms } from './room';
import type { Pose, Target, Sight } from './room';

run(() => {
  const renderer = webgl(),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(77, 1, 0.05, 75),
    keys = keyboard(),
    rng = random(1811);
  scene.background = new T.Color('#10161b');
  scene.fog = new T.FogExp2(0x484644, 0.051);
  const sun = daylight(scene, 0xf0f0eb, 0x71685e, 1.42);
  sun.intensity = 1.33;
  sun.position.set(-8, 5, 3);
  const concrete = surface('#ada69c', 7, 36),
    tiles = surface('#8c8680', 5, 76),
    metal = material('#323836', 0.46, 0.56);
  concrete.map!.repeat.set(2, 12);
  tiles.map!.repeat.set(4, 19);
  tiles.roughness = 0.3;
  const texture = tex(512, 512, (c) => {
    c.fillStyle = '#959089';
    c.fillRect(0, 0, 512, 512);
    const plasterGradient = c.createLinearGradient(0, 0, 0, 512);
    plasterGradient.addColorStop(0, '#d7d3c6');
    plasterGradient.addColorStop(0.54, '#c9c3b6');
    plasterGradient.addColorStop(0.55, '#a9a89c');
    plasterGradient.addColorStop(1, '#8d8c82');
    c.fillStyle = plasterGradient;
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26000; i++) {
      const x = rng() * 512,
        y = rng() * 512;
      c.fillStyle = rng() < 0.47 ? '#302c2814' : '#e4ded419';
      c.fillRect(x, y, 1 + rng() ** 4 * 11, 1 + rng() ** 4 * 13);
    }
    for (let i = 0; i < 130; i++) {
      const x = rng() * 512,
        y = rng() * 512,
        r = 2 + rng() ** 4 * 22;
      c.beginPath();
      for (let n = 0; n < 15; n++) {
        const a = (n * 2 * Math.PI) / 15;
        const rr = r * (0.6 + rng() * 0.41);
        const px = x + Math.cos(a) * rr,
          py = y + Math.sin(a) * rr * 0.73;
        if (n === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fillStyle = i % 4 ? '#765e4b91' : '#5f514695';
      c.fill();
      c.strokeStyle = '#e4d7beae';
      c.lineWidth = 0.8;
      c.stroke();
    }
    // Peeling paint uncovers old masonry in irregular islands; dark drips follow gravity below them.
    for (let chip = 0; chip < 23; chip++) {
      const x = rng() * 512,
        y = rng() * 500,
        w = 8 + rng() ** 2 * 48;
      c.save();
      c.translate(x, y);
      c.beginPath();
      for (let i = 0; i < 23; i++) {
        const a = (2 * Math.PI * i) / 23,
          r = w * (0.55 + rng() * 0.45);
        if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r * 1.3);
        else c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 1.3);
      }
      c.closePath();
      c.fillStyle = '#685f52';
      c.fill();
      c.clip();
      for (let row = -7; row <= 7; row++)
        for (let brick = -4; brick <= 4; brick++) {
          c.fillStyle = ['#9b816e', '#8a7260', '#826e58', '#ac9780'][Math.floor(rng() * 4)]!;
          c.fillRect(brick * 21 + (row % 2) * 10, row * 11, 19, 9);
        }
      c.restore();
      c.fillStyle = '#5344383c';
      c.fillRect(x, y, w * 0.07, 8 + rng() * w * 0.9);
    }
    for (let i = 0; i < 120; i++) {
      c.strokeStyle = i % 2 ? '#66564762' : '#cfbea359';
      c.lineWidth = 0.45 + rng();
      const x = rng() * 512,
        y = rng() * 512;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + 14, y - 9, x - 8, y + 19, x + 2, y + 25);
      c.stroke();
    }
    for (let i = 0; i < 65; i++) {
      const x = rng() * 512,
        y = rng() * 512;
      c.strokeStyle = '#382e253d';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 4, y + 9);
      c.lineTo(x + 1, y + 14);
      c.lineTo(x + 5, y + 20);
      c.stroke();
    }
  });
  texture.anisotropy = 4;
  const wall = new T.MeshStandardMaterial({
    map: texture,
    roughness: 0.91,
    bumpMap: texture,
    bumpScale: 0.115,
  });
  const plaster = material('#73695e');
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
  wetFloor(scene, 5.15, floorLength, 0, 0, 0.012, '#adaaa4', 'puddles');
  box(scene, tiles, 0, -0.13, 0, 5.4, 0.26, floorLength);
  box(scene, concrete, 0, 3.92, 0, 5.4, 0.25, floorLength);
  const panels: T.Mesh[] = [];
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
    panels.push(box(scene, wall, 2.6, 1.87, z + 0.43, 0.19, 3.74, 3.23));
    box(scene, metal, 2.58, 3.26, z - 1.62, 0.22, 0.99, 1.0);
    box(scene, metal, 3.58, 1.4, z - 1.62, 0.1, 2.8, 0.99);
    for (const s of [-1, 1]) box(scene, wall, 3.12, 1.39, z - 1.62 + s * 0.52, 1.18, 2.78, 0.14);
    box(scene, metal, 0, 3.75, z, 5.32, 0.1, 0.17);
    if (j % 2 === 0) {
      const mount = new T.Mesh(new T.CylinderGeometry(0.19, 0.3, 0.1, 24), metal);
      mount.position.set(-0.12, 3.69, z);
      scene.add(mount);
      oval(scene, lights, -0.12, 3.61, z, 0.245, 0.055, 0.245);
      lamp(scene, 0xfff3df, 29, 9, -2.04, 2.32, z);
    }
    for (let k = 0; k < 4; k++) {
      const rubble = box(
        scene,
        plaster,
        (rng() - 0.5) * 4,
        0.045 + rng() * 0.06,
        z + rng() * 3,
        0.08 + rng() * 0.25,
        0.07,
        0.08 + rng() * 0.32,
      );
      rubble.rotation.y = rng() * 5;
    }
  }
  const rubble = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), plaster, 530);
  const chip = new T.Object3D();
  for (let i = 0; i < rubble.count; i++) {
    const side = i % 2 ? 1 : -1,
      size = 0.035 + rng() ** 3 * 0.21;
    chip.position.set(side * (0.3 + 1.98 * rng() ** 0.5), size * 0.16, -23 + rng() * 46);
    chip.scale.set(size * 1.25, size * 0.3, size * (0.55 + rng()));
    chip.rotation.set(rng() * 0.2, rng() * 6, rng() * 0.2);
    chip.updateMatrix();
    rubble.setMatrixAt(i, chip.matrix);
    rubble.setColorAt(i, new T.Color().setScalar(0.46 + rng() * 0.62));
  }
  scene.add(rubble);
  const rust = surface('#6c5445', 3, 395, true),
    wood = surface('#827563', 3, 413, true);
  for (const x of [-1.66, 1.97]) rod(scene, rust, point(x, 3.6, -23.5), point(x, 3.6, 23.5), 0.046);
  const tags = ['SILO', 'NR 92', 'SOUTH', 'LIMEN', 'AREA 4'];
  for (let j = 0; j < 5; j++) {
    // Paint only the inner face. Text follows the plaster and cannot bridge a doorway.
    const panel = panels[j * 2 + 1]!;
    const paint = wall.clone();
    paint.map = tex(768, 768, (c) => {
      c.drawImage(texture.image, 0, 0, 768, 768);
      c.translate(98, 358);
      c.scale(1.7, 1.55);
      c.save();
      c.translate(15, 97);
      c.transform(1, -0.1, -0.27, 1, 0, 0);
      c.font = 'italic 900 75px Helvetica';
      c.lineWidth = 7;
      c.strokeStyle = '#342d28ad';
      c.fillStyle = j % 2 ? '#825b49ae' : '#61576caf';
      c.strokeText(tags[j]!, 0, 0, 295);
      c.fillText(tags[j]!, 0, 0, 295);
      c.restore();
      for (let k = 0; k < 22; k++) {
        const x = 24 + rng() * 244;
        c.fillStyle = '#44393472';
        c.fillRect(x, 76 + rng() * 10, 1, 3 + rng() * 16);
      }
    });
    paint.map.anisotropy = 4;
    panel.material = [wall, paint, wall, wall, wall, wall];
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
  for (const z of [-24, 24]) {
    box(scene, wall, 0, 1.9, z, 5.3, 3.85, 0.2);
    box(scene, metal, 0.4, 1.23, z - Math.sign(z) * 0.13, 1.4, 2.46, 0.09);
  }
  // Retain individual static matrices for the surface queries, then batch
  // the visible architecture by material for both the hallway and its reflection.
  const blocks = new Map<T.Material, T.Mesh[]>();
  scene.updateMatrixWorld();
  for (const o of scene.children) {
    if (!(o instanceof T.Mesh) || !(o.geometry instanceof T.BoxGeometry) ||
        Array.isArray(o.material) || o.material.transparent) continue;
    const batch = blocks.get(o.material) ?? [];
    batch.push(o);
    blocks.set(o.material, batch);
  }
  const torch = new T.SpotLight(0xffeac5, 5, 25, 0.47, 0.65, 1.1);
  scene.add(torch, torch.target);
  scene.add(camera);
  const view = firstPerson(),
    infected = infectedFactory(),
    dust = debris(scene),
    environment = surfaces(scene, dust.scatter);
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
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const forwardVector = new T.Vector3(),
    contact = new T.Vector3();
  type Enemy = ReturnType<typeof infected>;
  const enemies = new Map<number, Enemy>();
  const floor: ReturnType<typeof reserveLanding>[] = [];
  const falling = new Map<
    Enemy,
    { age: number; start: T.Vector3; landing: ReturnType<typeof reserveLanding> }
  >();
  function creature(id: number, x: number, z: number) {
    const enemy = infected(id, x, z);
    scene.add(enemy.model);
    enemies.set(id, enemy);
  }
  const bodies = settledBodies(scene);
  const footprints: T.Vector3[] = [],
    players: Pose[] = [];
  function spaceEnemies(passes: number) {
    footprints.length = players.length = 0;
    for (const e of enemies.values()) footprints.push(e.model.position);
    players.push(self);
    for (const p of peers.values()) players.push(p);
    separateCrowd(footprints, players, passes);
  }
  let marker = 0;
  function impact(id: number, down: boolean, local: boolean) {
    const target = enemies.get(id);
    if (local) {
      marker = down ? 0.24 : 0.14;
      cross.dataset.hit = down ? 'down' : 'hit';
      audio.play(down ? 'down' : 'hit');
    }
    if (!target) return;
    target.flinch();
    dust.burst(target.impact(contact), down);
    if (down) {
      enemies.delete(id);
      const start = target.model.position.clone();
      const landing = reserveLanding(start, target.model.rotation.y, id, floor);
      falling.set(target, { age: 0, start, landing });
    }
  }
  let self: Pose = { x: 0, z: -7.4, angle: 0.045 },
    pitch = 0,
    wave = 0,
    health = 100,
    score = 0,
    counter = 0,
    clock = 0,
    cooldown = 0,
    wait = 0,
    sync = 0,
    running = false,
    hadRoom = false;
  const vest = material('#364954');
  const peers = new Map<string, Pose>(),
    avatars = new Map<string, T.Group>();
  let room: ReturnType<typeof rooms>;
  function fire(p: Sight, player: string) {
    const surface = environment.trace(p);
    let best: number | undefined,
      dist = Math.min(24, (surface?.distance ?? Infinity) * Math.cos(p.pitch));
    for (const [id, e] of enemies) {
      const dx = e.model.position.x - p.x,
        dz = e.model.position.z - p.z;
      const forward = -Math.sin(p.angle) * dx - Math.cos(p.angle) * dz,
        lateral = Math.abs(Math.cos(p.angle) * dx - Math.sin(p.angle) * dz);
      // A floor or ceiling mark must not be intercepted by an actor at the same azimuth.
      const y = p.height + forward * Math.tan(p.pitch);
      if (
        y > 0 &&
        y < 1.78 * e.model.scale.y &&
        forward > 0 &&
        forward < dist &&
        lateral < 0.39 + 0.016 * forward
      ) {
        best = id;
        dist = forward;
      }
    }
    if (best !== undefined) {
      const e = enemies.get(best)!;
      const down = --e.hp <= 0;
      impact(best, down, player === room.id);
      if (down) score += 100;
      if (room.role === 'host') room.send({ type: 'impact', id: best, down, player });
    } else if (surface) {
      environment.show(surface);
      if (room.role === 'host') room.send({ type: 'surface', view: p });
    }
  }
  function removeEnemy(id: number) {
    const e = enemies.get(id);
    if (e) {
      scene.remove(e.model);
      enemies.delete(id);
    }
  }
  function projectSnapshot(targets: Target[]) {
    const alive = new Set(targets.map((v) => v.id));
    for (const id of enemies.keys()) if (!alive.has(id)) removeEnemy(id);
    for (const t of targets) {
      if (!enemies.has(t.id)) creature(t.id, t.x, t.z);
      const e = enemies.get(t.id)!;
      e.model.position.set(t.x, 0, t.z);
      e.hp = t.hp;
    }
  }
  room = rooms(
    (id, msg) => {
      if (room.role === 'host') {
        if (msg.type === 'pose')
          peers.set(id, {
            x: clamp(msg.pose.x, -2.25, 2.25),
            z: clamp(msg.pose.z, -22.9, 22.9),
            angle: msg.pose.angle,
          });
        if (msg.type === 'fire' && running) {
          const p = peers.get(id);
          if (p)
            fire(
              {
                ...p,
                angle: msg.angle,
                pitch: clamp(msg.pitch, -0.95, 0.95),
                height: clamp(msg.height, 1.48, 1.54),
              },
              id,
            );
        }
      } else if (room.role === 'guest' && msg.type === 'surface') {
        environment.show(environment.trace(msg.view));
      } else if (room.role === 'guest' && msg.type === 'impact') {
        impact(msg.id, msg.down, msg.player === room.id);
      } else if (room.role === 'guest' && msg.type === 'world') {
        if ((!running && msg.running) || msg.wave < wave) clearEffects();
        wave = msg.wave;
        health = msg.health;
        score = msg.score;
        running = msg.running;
        projectSnapshot(msg.targets);
        peers.clear();
        for (const [peerId, p] of msg.players) if (peerId !== room.id) peers.set(peerId, p);
      }
    },
    () => {
      if (room.role === 'host') for (const id of peers.keys()) if (!room.ids.includes(id)) peers.delete(id);
      if (room.role === 'solo') {
        peers.clear();
        if (hadRoom) {
          running = false;
          hadRoom = false;
        }
      } else {
        if (!hadRoom && room.role === 'guest') {
          self.x = 0.85;
          self.z = -6.9;
        }
        hadRoom = true;
      }
    },
  );
  function freshWave() {
    wave++;
    for (let i = 0; i < Math.min(3 + wave, 18); i++) {
      const z = i % 2 ? -20.5 + rng() * 3 : 20.5 - rng() * 3;
      creature(++counter, (rng() - 0.5) * 3.8, Math.abs(z - self.z) < 5 ? -z : z);
    }
    spaceEnemies(48);
  }
  function clearEffects() {
    for (const enemy of falling.keys()) scene.remove(enemy.model);
    falling.clear();
    floor.length = 0;
    bodies.clear();
    dust.clear();
    environment.clear();
  }
  function begin() {
    if (room.role === 'guest') return;
    for (const id of enemies.keys()) removeEnemy(id);
    audio.unlock();
    clearEffects();
    self = { x: 0, z: -7.4, angle: 0.045 };
    pitch = 0;
    cooldown = marker = 0;
    delete cross.dataset.pulse;
    delete cross.dataset.hit;
    health = 100;
    wave = 0;
    score = 0;
    wait = 0;
    running = true;
    freshWave();
  }
  const beginButton = btn('Begin wave', begin);
  btn('Co-op room', () => room.show());
  const fireButton = btn('Fire', shoot);
  const audio = soundscape();
  const cross = document.createElement('span');
  cross.className = 'reticle';
  cross.setAttribute('aria-hidden', 'true');
  document.body.append(cross);
  let touchX = 0,
    touchY = 0,
    lookTravel = 0,
    stickId = -1;
  drag({
    start: (x, y, id) => {
      lookTravel = 0;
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
        self.angle -= dx * 0.004;
        pitch = clamp(pitch - dy * 0.003, -0.91, 0.91);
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
    moveForward = 0;
  function shoot() {
    if (!running || cooldown > 0) return;
    cooldown = 0.21;
    cross.dataset.pulse = '';
    view.shoot();
    audio.unlock();
    audio.play('shot');
    const sight = { angle: self.angle, pitch, height: camera.position.y };
    if (room.role === 'guest') room.send({ type: 'fire', ...sight });
    else fire({ ...self, ...sight }, room.id);
  }
  window.addEventListener('keydown', (e) => {
    if (
      e.code === 'Space' &&
      e.target !== document.activeElement?.closest('button') &&
      !document.querySelector('dialog[open]')
    ) {
      e.preventDefault();
      shoot();
    }
  });
  instructions(
    matchMedia('(pointer: coarse)').matches
      ? 'Left drag to walk · Right drag to look · Tap to fire'
      : 'WASD to walk · Drag to look · Tap or Space to fire',
  );
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(view.pass);
  composer.addPass(new OutputPass());
  const optics = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, clock: { value: 0 } },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float clock;varying vec2 v;
      void main(){vec2 p=v-.5;float r2=dot(p,p);
        vec2 q=.5+p*(.89+.22*r2);vec2 fringe=p*r2*.003;
        vec3 rgb=vec3(texture2D(tDiffuse,q+fringe).r,texture2D(tDiffuse,q).g,texture2D(tDiffuse,q-fringe).b);
        float grain=fract(sin(dot(floor(gl_FragCoord.xy)+floor(clock*24.),vec2(12.9898,78.233)))*43758.5453);
        gl_FragColor=vec4(rgb*(1.-.55*r2)+(grain-.5)*.036,1.);}`,
  });
  composer.addPass(optics);
  animate(
    {
      setDrawingBufferSize: (w, h, ratio) => {
        renderer.setDrawingBufferSize(w, h, ratio);
        // Composer uses physical pixels at its initial scale of one.
        composer.setSize(canvas.width, canvas.height);
      },
      render: () => composer.render(),
    },
    scene,
    camera,
    (dt) => {
      optics.uniforms.clock!.value = clock;
      clock += dt;
      if (cooldown > 0 && (cooldown = Math.max(0, cooldown - dt)) === 0) delete cross.dataset.pulse;
      if (marker > 0 && (marker -= dt) <= 0) delete cross.dataset.hit;
      dust.tick(dt);
      const modal = !!document.querySelector('dialog[open]'),
        step = running && (room.role !== 'solo' || !modal) ? dt : 0;
      const f = modal
        ? 0
        : moveForward +
          Number(keys.has('w') || keys.has('arrowup')) -
          Number(keys.has('s') || keys.has('arrowdown'));
      const s = modal ? 0 : moveSide + Number(keys.has('d')) - Number(keys.has('a'));
      if (!modal) self.angle += (Number(keys.has('arrowleft')) - Number(keys.has('arrowright'))) * 2 * dt;
      self.x = clamp(
        self.x + (s * Math.cos(self.angle) - f * Math.sin(self.angle)) * step * 3.5,
        -2.22,
        2.22,
      );
      self.z = clamp(
        self.z + (-s * Math.sin(self.angle) - f * Math.cos(self.angle)) * step * 3.5,
        -22.9,
        22.9,
      );
      const walking = running && !modal ? Math.min(1, Math.abs(f) + Math.abs(s)) : 0;
      const { flash, kick } = view.update(dt, camera.aspect, clock, walking, reduced.matches);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(
        pitch + (reduced.matches ? 0 : kick * 0.024),
        self.angle,
        reduced.matches ? 0 : 0.019 * Math.sin(clock * 7) * walking + 0.009 * kick,
      );
      camera.position.set(
        self.x,
        1.51 + (reduced.matches ? 0 : Math.sin(clock * 8) * 0.023 * walking),
        self.z,
      );
      torch.position.copy(camera.position);
      torch.target.position
        .copy(camera.position)
        .add(camera.getWorldDirection(forwardVector).multiplyScalar(8));
      torch.intensity = 5 + flash * 12;
      if (running) {
        for (const e of enemies.values()) {
          const ep = e.model.position;
          let closest = self,
            d = Math.hypot(ep.x - self.x, ep.z - self.z);
          for (const p of peers.values()) {
            const dd = Math.hypot(ep.x - p.x, ep.z - p.z);
            if (dd < d) {
              closest = p;
              d = dd;
            }
          }
          if (room.role !== 'guest' && d > 0.68) {
            ep.x += ((closest.x - ep.x) / d) * step * (0.62 + wave * 0.065);
            ep.z += ((closest.z - ep.z) / d) * step * (0.81 + wave * 0.095);
          } else if (room.role !== 'guest') health = Math.max(0, health - step * 10);
          e.model.rotation.y = Math.atan2(closest.x - ep.x, closest.z - ep.z);
        }
        if (room.role !== 'guest' && step) spaceEnemies(10);
        for (const e of enemies.values()) {
          const ep = e.model.position;
          // Co-op movement follows the closest player. Detail depends on this camera.
          e.pose(step, wave * 0.09 + 0.8, Math.hypot(ep.x - self.x, ep.z - self.z));
        }
        if (!enemies.size && room.role !== 'guest') {
          wait += step;
          if (wait > 1.3) {
            wait = 0;
            freshWave();
          }
        }
        if (health === 0) running = false;
      }
      for (const [enemy, fall] of falling) {
        const { age, start, landing } = fall;
        if (age >= 0.8) {
          bodies.add(enemy.model);
          falling.delete(enemy);
        } else {
          const t = T.MathUtils.smoothstep(age, 0.04, 0.65);
          enemy.model.position.set(
            T.MathUtils.lerp(start.x, landing.x, t),
            0,
            T.MathUtils.lerp(start.z, landing.z, t),
          );
          enemy.pose(dt, 0, 0, age, landing.turn);
          fall.age += dt;
        }
      }
      for (const [id, g] of avatars)
        if (!peers.has(id)) {
          scene.remove(g);
          avatars.delete(id);
        }
      for (const [id, p] of peers) {
        let g = avatars.get(id);
        if (!g) {
          g = new T.Group();
          scene.add(g);
          oval(g, vest, 0, 0.96, 0, 0.25, 0.44, 0.15);
          oval(g, vest, 0, 1.54, 0, 0.18, 0.2, 0.17);
          avatars.set(id, g);
        }
        g.position.set(p.x, 0, p.z);
        g.rotation.y = p.angle;
      }
      if ((sync += dt) > 0.08) {
        sync = 0;
        if (room.role === 'guest') room.send({ type: 'pose', pose: self });
        if (room.role === 'host')
          room.send({
            type: 'world',
            targets: [...enemies].map(([id, e]) => ({
              id,
              x: e.model.position.x,
              z: e.model.position.z,
              hp: e.hp,
            })),
            players: [['host', self], ...peers.entries()],
            wave,
            health,
            score,
            running,
          });
      }
      const hideStart = running || room.role === 'guest';
      const action = wave ? 'Try again' : 'Begin wave';
      if (beginButton.hidden !== hideStart) beginButton.hidden = hideStart;
      if (beginButton.textContent !== action) beginButton.textContent = action;
      if (fireButton.hidden !== !running) fireButton.hidden = !running;
      if (cross.hidden !== !running) cross.hidden = !running;
      setReadout(
        (room.role === 'guest' ? 'Guest · ' : room.role === 'host' ? 'Host · ' : '') +
          (wave
            ? 'Wave ' + wave + ' · ' + Math.ceil(health) + ' health · ' + score + ' pts'
            : room.role === 'guest'
              ? 'Waiting for host'
              : 'Body camera · Standby'),
      );
    },
  );
});
