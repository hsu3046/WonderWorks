// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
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
  material,
  mesh,
  point,
  setReadout,
  rod,
  run,
  tex,
} from '../shared/studio';
import { WebGPURenderer } from 'three/webgpu';
import { batchPark, pavement, rampMaterial, concrete } from './surfaces';
import { coastalBackdrop } from './coast';
import { plantPalms } from './palms';
import { skidMarks, splashEffect } from './effects';
import { skater } from './skater';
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
  // Use the same water shader on both WebGPU and WebGL2.
  const renderer = new WebGPURenderer({ canvas, antialias: true, forceWebGL: !navigator.gpu });
  await renderer.init();
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(52, 1, 0.1, 180),
    keys = keyboard();
  scene.background = new T.Color('#79d8f2');
  scene.fog = new T.Fog('#bbdfec', 42, 120);
  const sun = daylight(scene, 0xe3efff, 0xe8bab3, 1.45);
  sun.intensity = 2.55;
  sun.color.set('#fff4e1');
  sun.position.set(-22, 38, 18);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, bottom: -26, top: 26, near: 1, far: 100 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(canvas.clientWidth < 600 ? 1536 : 2048);
  sun.shadow.bias = -0.00038;
  sun.shadow.normalBias = 0.035;
  const cream = material('#f5d7ba'),
    coral = material('#ec947d'),
    chrome = material('#c7ced6', 0.35, 0.72);
  const coast = coastalBackdrop(scene);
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
    rod(scene, chrome, point(side * 18, 2.89, -12), point(side * 18, 2.89, 11), 0.09);
  }
  const palms = plantPalms(scene);
  for (const { x, z } of rails) {
    rod(scene, chrome, point(x - 2, 0.1, z), point(x - 2, 0.84, z), 0.042);
    rod(scene, chrome, point(x + 2, 0.1, z), point(x + 2, 0.84, z), 0.042);
    rod(scene, chrome, point(x - 2, 0.84, z), point(x + 2, 0.84, z), 0.055);
  }
  const launch = new T.PlaneGeometry(14, 8, 84, 48).rotateX(-Math.PI / 2);
  const verts = launch.attributes.position!;
  for (let i = 0; i < verts.count; i++)
    verts.setY(i, launchHeight(verts.getX(i) - 16, verts.getZ(i) + 6.4) + 0.045);
  launch.computeVertexNormals();
  const launchPaint = tex(796, 512, (c) => {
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
  mesh(scene, launch, concrete(launchPaint, 3, 3), -16, 0, 6.4);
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
  mesh(scene, bank, concrete(checker, 3, 3), -6, 0, 8.6);
  const flowerTile = tex(384, 384, (c) => {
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
  mesh(scene, new T.PlaneGeometry(19, 5.4).rotateX(-Math.PI / 2), concrete(flowerTile, 5, 2), 8, 0.034, -7.3);
  const pink = material('#ee809e');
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
  const bands = tex(512, 512, (c) => {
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
  mesh(scene, roller, concrete(bands, 2, 2));
  for (const texture of [checker, flowerTile]) texture.anisotropy = 4;
  const skateShade = mesh(scene, horizontal, shade, 0, 0.064, 0);
  skateShade.scale.set(1.8, 1, 1.25);
  batchPark(scene);
  const updateCoast = await coast;
  const tracks = skidMarks(scene);
  const splash = splashEffect(scene);
  const pose = skater(scene);
  const rider = spawn();
  const input = { steer: 0, brake: false, push: false };
  const chase = point(0, 0, 0);
  let paused = false,
    time = 0,
    steer = 0,
    startX = 0;
  let pointer: number | undefined;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let chaseYaw = rider.viewYaw;
  function aimChase(dt?: number) {
    const length = 4.55;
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
    camera.lookAt(rider.x + lead * dx, rider.y + 0.94, rider.z + lead * dz);
  }
  const session = document.querySelector<HTMLElement>('#session')!;
  function release() {
    steer = 0;
    pointer = undefined;
    keys.clear();
    rider.buffer = 0;
    for (const button of holds) button.setAttribute('aria-pressed', 'false');
  }
  const holds: HTMLButtonElement[] = [];
  function hold(label: string) {
    const button = btn(label, () => {});
    button.className = 'touch-ride';
    holds.push(button);
    const reset = () => button.setAttribute('aria-pressed', 'false');
    reset();
    button.onpointerdown = (e) => {
      button.setPointerCapture(e.pointerId);
      button.setAttribute('aria-pressed', 'true');
    };
    button.onlostpointercapture = button.onpointerup = button.onpointercancel = reset;
    return () => button.getAttribute('aria-pressed') === 'true';
  }
  const pushing = hold('Push'),
    braking = hold('Brake');
  function leap() {
    if (!paused) rider.buffer = 0.14;
  }
  const ollie = btn('Ollie', leap);
  ollie.className = 'ollie';
  function pause(value: boolean) {
    paused = value;
    release();
    pauseButton.textContent = paused ? 'Resume' : 'Pause';
    for (const button of [...holds, ollie]) button.disabled = paused;
    canvas.focus({ preventScroll: true });
    invalidate();
  }
  const pauseButton = btn('Pause', () => pause(!paused), session);
  btn(
    'Restart',
    () => {
      tracks.clear();
      Object.assign(rider, spawn());
      time = 0;
      pose(rider, 0, 0, input);
      aimChase();
      pause(false);
    },
    session,
  );
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.code === 'KeyP' || e.code === 'Escape') pause(!paused);
    if (e.code !== 'Space' || e.target instanceof HTMLButtonElement) return;
    e.preventDefault();
    leap();
  });
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);
  drag({
    start: (x, _y, id) => {
      if (paused || pointer !== undefined) return;
      pointer = id;
      startX = x;
    },
    move: (x, _y, _dx, _dy, id) => {
      if (pointer === id) steer = clamp((startX - x) / 65, -1, 1);
    },
    end: (_x, _y, id) => {
      if (pointer === id) {
        pointer = undefined;
        steer = 0;
      }
    },
  });
  const touch = matchMedia('(pointer: coarse)');
  aimChase();
  const invalidate = animate(
    renderer,
    scene,
    camera,
    (dt, seconds) => {
      if (!paused) {
        time += dt;
        input.push = pushing() || keys.has('w') || keys.has('arrowup');
        input.brake = braking() || keys.has('s') || keys.has('arrowdown');
        input.steer =
          steer +
          Number(keys.has('a') || keys.has('arrowleft')) -
          Number(keys.has('d') || keys.has('arrowright'));
        const reset = advance(rider, input, seconds, palms);
        if (reset) {
          tracks.clear();
          release();
          time = 0;
        }
        aimChase(reset ? undefined : dt);
        updateCoast(camera.position, reduced ? 0 : dt, rider);
        const wheels = pose(rider, time, dt, input);
        tracks.update(rider, wheels, input.brake, time);
        splash(rider);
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
      setReadout(
        rider.points +
          ' pts  /  ' +
          Math.round(3.6 * rider.speed) +
          ' km/h' +
          (paused
            ? '  /  Paused'
            : rider.splash > 0
              ? '  /  Splash!'
              : rider.grinding
                ? '  /  Grind'
                : rider.jumped
                  ? '  /  Ollie'
                  : ''),
      );
      instructions(
        paused
          ? 'Resume to keep skating'
          : touch.matches
            ? 'Drag to steer'
            : '← → Steer   ↑ Push   ↓ Brake   Space Ollie',
      );
    },
    6,
    () => !paused,
  );
});
