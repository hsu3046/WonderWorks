// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {
  animate,
  box,
  btn,
  controls,
  canvas,
  daylight,
  drag,
  mesh,
  point,
  rod,
  run,
  tex,
} from '../shared/studio';
import { WebGPURenderer } from 'three/webgpu';
import { batchPark, pavement, rampMaterial } from './surfaces';
import { pipe, weathered } from './finish';
import { flock } from './gulls';
import { buildPiers } from './piers';
import { grindRail } from './rail';
import { coastalBackdrop } from './coast';
import { contactShade } from './contact';
import { keepPace } from './pace';
import { plantPalms } from './palms';
import { celebration, skidMarks, splashEffect } from './effects';
import { skater } from './skater';
import { loadFigure } from './figure';
import { createSkateSound, hear } from './sound';
import { fingers, keyboard, type JumpPress } from './hands';
import { blackboard, coach, course } from './lesson';
import { explain, words } from './moves';
import { minimap } from './minimap';
import { readout } from './readout';
import { press } from './tricks';
import './style.css';
import {
  advance,
  halfWidth,
  halfDepth,
  onDeck,
  spawn,
  rails,
  rollerX,
  rollerZ,
  rollerHeight,
  parkHeight,
  bankHeight,
  launchHeight,
  rampHeight,
  grade,
} from './physics';

run(async () => {
  // The controls can be read while the park is still loading.
  let reading = (_open: boolean) => {};
  const { slowMotion, tutorial } = explain(controls, (open) => reading(open));
  // Use the same water shader on both WebGPU and WebGL2.
  const renderer = new WebGPURenderer({ canvas, antialias: true, forceWebGL: !navigator.gpu });
  await renderer.init();
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(52, 1, 0.1, 180);
  scene.background = new T.Color('#79d8f2');
  scene.fog = new T.Fog('#bbdfec', 42, 120);
  const sun = daylight(scene, 0xe3efff, 0xe8bab3, 1.45);
  sun.intensity = 2.55;
  sun.color.set('#fff4e1');
  sun.position.set(-22, 38, 18);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -55, right: 55, bottom: -54, top: 54, near: 1, far: 100 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(canvas.clientWidth < 600 ? 1536 : 2048);
  sun.shadow.bias = -0.00038;
  sun.shadow.normalBias = 0.035;
  // The sea draws the scene a second time. One shadow map serves both views.
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  const cream = weathered({ color: '#f5d7ba' }, { bald: 0.3 }),
    coral = weathered({ color: '#ec8f76' }, { bald: 0.42 }),
    coping = pipe('z');
  const assets = Promise.all([coastalBackdrop(scene), loadFigure()]);
  box(scene, cream, 0, -0.31, 0, halfWidth * 2, 0.61, halfDepth * 2);
  const tiles = pavement();
  box(scene, tiles, 0, 0.005, 0, halfWidth * 2, 0.015, halfDepth * 2);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 15; i++)
      box(scene, (i + j) % 2 ? coral : cream, -22 + i * 3.1, 0.023, -16 + j * 1.2, 3.1, 0.015, 1.2);
  // Wrap the two quarter-pipes over their lips onto the outer deck.
  for (const side of [-1, 1]) {
    const ramp = new T.PlaneGeometry(10, 29, 80, 58).rotateX(-Math.PI / 2);
    const v = ramp.attributes.position!,
      uv = ramp.attributes.uv!;
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        z = v.getZ(i) - 0.5;
      v.setY(i, rampHeight(side * 18 + x, z));
      uv.setXY(i, 1 - Math.abs(x) / 5, (z + 15) / 29);
    }
    ramp.computeVertexNormals();
    mesh(scene, ramp, rampMaterial(side > 0 ? '#f1cbb9' : '#b8c1e5'), side * 18, 0, -0.5);
    rod(scene, coping, point(side * 18, 2.89, -12), point(side * 18, 2.89, 11), 0.09, 0.09, 24);
  }
  const palms = plantPalms(scene);
  buildPiers(scene);
  for (const rail of rails) grindRail(scene, rail);
  const launch = new T.PlaneGeometry(14, 8, 84, 48).rotateX(-Math.PI / 2);
  const verts = launch.attributes.position!;
  for (let i = 0; i < verts.count; i++)
    verts.setY(i, launchHeight(verts.getX(i) - 16, verts.getZ(i) + 6.4) + 0.045);
  launch.computeVertexNormals();
  const launchPaint = tex(1592, 1024, (c) => {
    c.scale(2, 2);
    c.fillStyle = '#f3dfcc';
    c.fillRect(0, 0, 796, 512);
    c.translate(284, 0);
    c.fillStyle = '#414ba1';
    c.save();
    c.translate(63, 256);
    c.rotate(Math.PI / 2);
    c.textAlign = 'center';
    c.font = '900 37px Helvetica, sans-serif';
    c.fillText('DROP IN', 0, 0);
    c.restore();
    for (const y of [69, 433]) c.fillRect(-284, y, 796, 8);
    for (let j = 0; j < 5; j++) {
      const x = 100 + j * 72;
      c.beginPath();
      c.moveTo(x, 213);
      c.lineTo(x + 36, 256);
      c.lineTo(x, 299);
      c.lineWidth = 11;
      c.strokeStyle = '#e87459';
      c.stroke();
    }
  });
  launchPaint.anisotropy = 4;
  mesh(scene, launch, weathered({ map: launchPaint }, { bald: 0.2 }), -16, 0, 6.4);
  const checker = tex(256, 256, (c) => {
    c.fillStyle = '#5ca435';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#42852e';
    c.fillRect(0, 0, 128, 128);
    c.fillRect(128, 128, 128, 128);
  });
  checker.wrapS = checker.wrapT = T.RepeatWrapping;
  checker.repeat.set(5, 6);
  const bank = new T.PlaneGeometry(9.3, 10.8, 28, 32).rotateX(-Math.PI / 2);
  const bankVertices = bank.attributes.position!;
  for (let i = 0; i < bankVertices.count; i++) {
    bankVertices.setY(i, bankHeight(bankVertices.getX(i) - 6, bankVertices.getZ(i) + 8.6) + 0.035);
  }
  bank.computeVertexNormals();
  mesh(scene, bank, weathered({ map: checker }, { bald: 0.12, grit: 1.25 }), -6, 0, 8.6);
  const flowerTile = tex(768, 768, (c) => {
    c.scale(2, 2);
    c.fillStyle = '#ec937c';
    c.fillRect(0, 0, 384, 384);
    for (let i = 0; i < 8; i++) {
      c.save();
      c.translate(192, 192);
      c.rotate((i * Math.PI) / 4);
      c.fillStyle = '#c66880';
      c.beginPath();
      c.ellipse(0, -92, 44, 85, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.strokeStyle = '#f3bb88';
    c.lineWidth = 13;
    c.beginPath();
    c.arc(192, 192, 143, 0, 2 * Math.PI);
    c.stroke();
  });
  flowerTile.wrapS = flowerTile.wrapT = T.RepeatWrapping;
  flowerTile.repeat.set(3, 1);
  mesh(scene, new T.PlaneGeometry(19, 5.4).rotateX(-Math.PI / 2), weathered({ map: flowerTile }, { bald: 0.38 }), 8, 0.034, -7.3);
  const pink = weathered({ color: '#ee7c9b' }, { bald: 0.42 });
  for (let i = 0; i < 17; i++) {
    box(scene, i % 2 ? pink : coral, 12.55, 0.021, -10.3 + i * 1.2, 0.88, 0.013, 1.2);
  }
  const shadeMap = tex(128, 128, (c) => {
    const g = c.createRadialGradient(62, 64, 4, 62, 64, 60);
    g.addColorStop(0, '#312655aa');
    g.addColorStop(0.62, '#31265573');
    g.addColorStop(1, '#31265500');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const shade = new T.MeshBasicMaterial({ map: shadeMap, transparent: true, depthWrite: false });
  const horizontal = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const roller = new T.RingGeometry(0, 1, 80, 28).rotateX(-Math.PI / 2);
  const surface = roller.attributes.position!;
  for (let i = 0; i < surface.count; i++) {
    const x = surface.getX(i) * rollerX,
      z = surface.getZ(i) * rollerZ;
    surface.setXYZ(i, x, rollerHeight(x, z) + 0.025, z);
  }
  roller.computeVertexNormals();
  const bands = tex(1024, 1024, (c) => {
    c.scale(2, 2);
    for (const [radius, color] of [
      [256, '#255178'],
      [242, '#fbeacd'],
      [230, '#2c8998'],
      [200, '#74c8be'],
      [165, '#fee7b3'],
      [153, '#ef835c'],
      [108, '#ffb44d'],
    ] as const) {
      c.fillStyle = color;
      if (radius === 256) c.fillRect(0, 0, 512, 512);
      else {
        c.beginPath();
        c.arc(256, 256, radius, 0, 2 * Math.PI);
        c.fill();
      }
    }
  });
  bands.anisotropy = 4;
  mesh(scene, roller, weathered({ map: bands }, { bald: 0.2 }));
  for (const texture of [checker, flowerTile]) texture.anisotropy = 4;
  const skateShade = mesh(scene, horizontal, shade, 0, 0.064, 0);
  skateShade.scale.set(1.8, 1, 1.25);
  batchPark(scene);
  const [coast, figure] = await assets;
  const glide = flock(scene);
  let gull = { distance: Infinity, pan: 0 };
  const tracks = skidMarks(scene);
  const splash = splashEffect(scene);
  const celebrate = celebration(scene);
  const pose = skater(scene, figure);
  const rider = spawn();
  const input = { steer: 0, brake: false, push: false, grab: false, manual: false };
  const chase = point(0, 0, 0);
  let paused = false,
    time = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let chaseYaw = rider.viewYaw,
    lift = 0;
  function aimChase(dt?: number) {
    // Fall back a little and let the skater rise in the picture, or a high jump looks like a low one.
    const gap = rider.grounded || !onDeck(rider.x, rider.z) ? 0 : rider.y - parkHeight(rider.x, rider.z);
    lift = dt === undefined ? 0 : T.MathUtils.damp(lift, Math.min(gap, 2.6), 6, dt);
    const length = 4.55 + 0.4 * lift;
    // Orbit around the skater at a constant distance, even on a kickturn.
    const delta = rider.viewYaw - chaseYaw;
    chaseYaw +=
      Math.atan2(Math.sin(delta), Math.cos(delta)) * (dt === undefined ? 1 : 1 - Math.exp(-10 * dt));
    const dx = Math.sin(chaseYaw),
      dz = Math.cos(chaseYaw);
    chase.set(rider.x - length * dx, rider.y + 2.4, rider.z - length * dz);
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      const x = rider.x - length * t * dx;
      const z = rider.z - length * t * dz;
      if (!onDeck(x, z)) continue;
      const floor = parkHeight(x, z);
      chase.y = Math.max(chase.y, rider.y + 0.7 + (floor - rider.y) / t + 0.85);
    }
    const height = dt === undefined ? chase.y : T.MathUtils.damp(camera.position.y, chase.y, 10, dt);
    camera.position.set(
      chase.x,
      Math.max(height, rider.y + 1.9, parkHeight(chase.x, chase.z) + 1.15),
      chase.z,
    );
    const lead = 1.45;
    camera.lookAt(rider.x + lead * dx, rider.y + 0.94 - 0.13 * lift, rider.z + lead * dz);
  }
  const act = {
    jump: (press: JumpPress) => {
      if (paused) return;
      rider.buffer = 0.14;
      rider.pendingJump = press;
    },
    flip: (key: number) => {
      if (!paused) press(rider, key);
    },
    pause: () => pause(!paused),
  };
  const keys = keyboard(act),
    touches = fingers(act);
  function release() {
    keys.clear();
    touches.clear();
    rider.buffer = rider.chord = 0;
    rider.pendingJump = undefined;
  }
  function pause(value: boolean) {
    paused = value;
    document.getElementById('paused')!.hidden = !paused;
    release();
    canvas.focus({ preventScroll: true });
    invalidate();
  }
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);
  const touch = matchMedia('(pointer: coarse)');
  drag({
    start: (x, y, id) => {
      if (!paused) touches.start(id, x, y, touch.matches && !rider.grounded);
    },
    move: (x, y, _dx, _dy, id) => touches.move(id, x, y),
    end: (x, y, id) => touches.end(id, x, y, touch.matches),
  });
  // Give the arrow keys back to the skater after the speaker is pressed.
  const speaker = btn('', () => canvas.focus({ preventScroll: true }));
  speaker.id = 'sound';
  speaker.setAttribute('aria-label', words().sound);
  speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" d="M2 9h4l6-5v16l-6-5H2z"/>
    <g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <path class="waves" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>
      <path class="mute" d="m16 9.5 5 5m0-5-5 5"/>
    </g>
  </svg>`;
  const sound = createSkateSound(speaker);
  const tell = readout();
  const teacher = coach(),
    board = blackboard();
  tutorial.addEventListener('change', () => {
    if (!tutorial.checked) {
      teacher.dismiss();
      board.update(false, teacher.learned, true, 0);
    }
  });
  let resume = true;
  reading = (open) => {
    if (open) resume = !paused;
    pause(open || !resume);
  };
  const markPosition = minimap();
  markPosition(rider);
  aimChase();
  const view = contactShade(renderer, scene, camera);
  const pacing = keepPace([view.drop, () => coast.reflect(false)]);
  /** Translate the shaders before the first frame, also of what is out of view, so that riding never stalls. */
  async function prepare() {
    const culled: T.Object3D[] = [];
    scene.traverse((o) => {
      if (o.frustumCulled) culled.push(o);
      o.frustumCulled = false;
    });
    try {
      await view.compile();
      // A mirrored view drawn during that would leave the park bound to a shadow map that is replaced later.
      coast.reflect(true);
      // Shadows have shaders of their own, which only a drawing asks for.
      view.render();
      for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done));
    } finally {
      for (const o of culled) o.frustumCulled = true;
    }
  }
  const invalidate = animate(
    {
      setDrawingBufferSize: (w, h, ratio) => renderer.setDrawingBufferSize(w, h, ratio),
      render: view.render,
      prepare,
    },
    scene,
    camera,
    (dt, seconds) => {
      if (!paused) {
        pacing(seconds);
        const pace = teacher.watch(rider, dt, slowMotion.checked);
        const slowed = dt * pace;
        time += slowed;
        const typed = keys.read(),
          swiped = touches.read();
        Object.assign(input, typed);
        input.steer += swiped.steer;
        input.grab ||= swiped.grab;
        // Only the jump key asks for a lesson. A rider who pops with a flip key knows one already.
        const leaping = rider.buffer > 0,
          { pops } = rider;
        const reset = advance(rider, input, seconds, palms, pace);
        if (leaping && rider.pops > pops && !rider.trick && !rider.chord) {
          const lessons = tutorial.checked ? course(words(), touch.matches, keys.arrows(), rider.lead) : undefined;
          const lesson = teacher.ask(lessons, rider.eta);
          if (lesson && lessons) board.show(lesson, lessons.length, teacher.learned);
        }
        if (reset) {
          tracks.clear();
          release();
          time = 0;
        }
        aimChase(reset ? undefined : slowed);
        coast.update(camera.position, reduced ? 0 : slowed, rider);
        gull = glide(reduced ? 0 : slowed, camera.position, chaseYaw);
        const wheels = pose(rider, time, slowed, input);
        sun.shadow.needsUpdate = true;
        const asking = !rider.grinding && !!teacher.asked();
        tell(rider, dt, asking);
        board.update(asking, teacher.learned, rider.grinding || rider.manual || rider.splash > 0, dt);
        markPosition(rider);
        tracks.update(rider, wheels, input.brake, time);
        splash(rider);
        if (!reduced) celebrate(rider, slowed);
        skateShade.visible = onDeck(rider.x, rider.z);
        const floor = parkHeight(rider.x, rider.z);
        const gap = Math.max(0, rider.y - floor);
        skateShade.material.opacity = 0.55 / (1 + gap * 3);
        skateShade.position.set(rider.x, floor + 0.073, rider.z);
        skateShade.rotation.set(
          -Math.atan(grade(rider.x, rider.z, 0, 1)),
          0,
          Math.atan(grade(rider.x, rider.z, 1, 0)),
          'ZXY',
        );
      }
      sound.update(!paused, () => hear(rider, input, time, gull));
    },
    6,
    () => !paused,
  );
});
