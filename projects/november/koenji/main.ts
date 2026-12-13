// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import './player.css';
import * as T from 'three';
import { animate, btn, canvas, clamp, controls, drag, instructions, run, smooth } from '../shared/studio';
import { audioControl } from './player';
import { Kit } from './geometry';
import { platform } from './platform';
import { signs, posterStand } from './signs';
import { fixtures } from './kiosk';
import { district } from './neighbourhood';
import { opening, whiteout } from './rail';
import { train } from './train';
import { sunset } from './sunset';
import { view, duration, leadIn } from './walk';

run(async () => {
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.04, 160);
  const query = new URLSearchParams(location.search);
  const capture = query.has('capture');
  if (capture) document.body.dataset.capture = 'true';
  const lens = sunset(world, capture);
  const k = new Kit();
  const platformDoors = platform(k).mount(world, 1.214, -0.118);
  signs(k);
  posterStand(k);
  fixtures(k);
  k.build(world);
  district(world);
  const approach = await train(world);
  let time = clamp(Number(query.get('t')) || 0, 0, duration),
    playing = false,
    requested = false;
  let yaw = 0,
    tilt = 0;
  const toggle = btn('Play', () => {
    requested = !playing;
    if (requested && time >= duration) reset();
    if (requested) sound.prepare();
    refresh();
  });
  const start = btn('Play with sound', () => toggle.click(), document.querySelector('main')!);
  start.id = 'start-film';
  start.hidden = true;
  const slider = document.createElement('input');
  controls.append(slider);
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(duration);
  slider.step = 'any';
  slider.setAttribute('aria-label', 'Film position in seconds');
  slider.oninput = () => {
    sound.silence();
    time = slider.valueAsNumber;
    invalidate();
  };
  const reset = () => {
    sound.silence();
    yaw = tilt = time = 0;
    invalidate();
  };
  btn('Replay', () => {
    reset();
    if (!playing) toggle.click();
  });
  const sound = audioControl(refresh);
  function refresh() {
    playing = requested && sound.ready();
    if (!playing) sound.silence();
    toggle.textContent = playing ? 'Pause' : 'Play';
    start.hidden = !requested || !sound.blocked();
    showControls();
    invalidate();
  }
  instructions('Drag to look around · Space to pause');
  drag({
    move: (_x, _y, dx, dy) => {
      yaw = clamp(yaw - dx * 0.14, -85, 85);
      tilt = clamp(tilt + dy * 0.14, -47, 53);
      invalidate();
    },
  });
  const chrome = document.querySelector<HTMLElement>('#chrome')!;
  let idle = 0;
  function showControls() {
    chrome.classList.remove('quiet');
    clearTimeout(idle);
    if (playing) idle = window.setTimeout(() => chrome.classList.add('quiet'), 2400);
  }
  for (const event of ['pointermove', 'pointerdown', 'keydown', 'focusin'])
    window.addEventListener(event, showControls);
  toggle.addEventListener('click', showControls);
  showControls();
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement) return;
    if (e.code === 'Space') {
      e.preventDefault();
      toggle.click();
    }
    if (e.key === 'Escape') {
      yaw = tilt = 0;
      invalidate();
    }
  });
  function sample(t: number) {
    const [north, west, heading, pitch, roll, height] = view(t),
      rad = Math.PI / 180;
    const action = t - leadIn;
    const portrait = 1 - smooth(0.48, 1.4, camera.aspect);
    // Widen into the sprint, then settle on the first pair of doors.
    const fov =
      56 +
      portrait * (26 - 22 * smooth(16.96, 19.1, action)) +
      8 * smooth(3.94, 6.55, action) -
      12 * smooth(17.46, 19.63, action) -
      17 * smooth(18.97, 20.93, action);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.position.set(north, height, -west);
    const shift = -8 * (1 - smooth(1.72, 2.26, action));
    camera.rotation.set((pitch + tilt) * rad, -(heading + yaw + shift * portrait) * rad, roll * rad, 'YXZ');
    const open = opening(t);
    platformDoors(open);
    approach(t, open);
    const before = view(t - 1 / 120),
      after = view(t + 1 / 120);
    const exposure = playing || capture ? rad * 60 : 0;
    lens.setShot(
      action,
      open,
      whiteout(t),
      (after[2] - before[2]) * exposure,
      (after[3] - before[3]) * exposure,
      fov,
    );
    slider.value = String(t);
  }
  const invalidate = animate(
    lens,
    world,
    camera,
    (dt) => {
      if (playing && document.body.dataset.state === 'ready') time = sound.position(time, dt);
      if (playing && time >= duration) {
        requested = false;
        refresh();
      }
      sample(time);
    },
    6,
    () => playing,
  );
  if (!document.body.dataset.wwWork && !capture && !query.has('t') && !matchMedia('(prefers-reduced-motion: reduce)').matches) toggle.click();
  if (capture)
    Object.assign(window, {
      renderAt: (t: number) => {
        playing = false;
        time = clamp(t, 0, duration);
        sample(time);
        lens.render(world, camera);
        return canvas.toDataURL('image/jpeg', 0.97).split(',')[1];
      },
    });
});
