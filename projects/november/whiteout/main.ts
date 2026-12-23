// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {
  animate,
  btn,
  canvas,
  clamp,
  daylight,
  instructions,
  keyboard,
  run,
  setReadout,
  webgl,
} from '../shared/studio';
import { studyHidden } from '../shared/reference';
import { city, glowMap } from './city';
import { fleet, snowfall, trails } from './effects';
import { chase, step, tick } from './physics';
import { createChaseSound, hear } from './sound';
import './style.css';

run(() => {
  const renderer = webgl(),
    scene = new T.Scene(),
    camera = new T.OrthographicCamera();
  renderer.toneMapping = T.NoToneMapping;
  daylight(scene, '#edf3ff', '#8599cc', 2.25).intensity = 1.65;
  let state: 'ready' | 'playing' | 'paused' | 'over' = 'ready';
  let game = chase(),
    elapsed = 0,
    remainder = 0,
    pullback = 0,
    lookX = 0,
    lookZ = 0;
  const light = glowMap(),
    drawCity = city(scene, game, light),
    drawCars = fleet(scene, light);
  const tracks = trails(scene),
    snow = snowfall(scene),
    keys = keyboard();
  let steering: number | undefined,
    drifting: number | undefined,
    startX = 0,
    steer = 0;
  const start = btn('Drive', () => {
    if (state === 'playing') {
      state = 'paused';
      start.textContent = 'Resume';
      release();
    } else if (state === 'paused') {
      state = 'playing';
      canvas.focus({ preventScroll: true });
      start.textContent = 'Pause';
    } else restart();
    invalidate();
  });
  const reset = btn('Restart', restart);
  const center = document.createElement('button');
  const inGallery = document.body.dataset.wwWork === 'whiteout';
  if (inGallery) {
    center.id = 'ww-game-start';
    center.textContent = 'START';
    center.onclick = restart;
    document.body.append(center);
    start.hidden = reset.hidden = true;
  }
  // Give the arrow keys back to the taxi after the speaker is pressed.
  const speaker = btn('Sound', () => {
    if (state === 'playing') canvas.focus({ preventScroll: true });
  });
  speaker.id = 'sound';
  const sound = createChaseSound(speaker);
  const drift = btn('Drift', () => {});
  drift.setAttribute('aria-label', 'Hold to drift');
  function release() {
    steering = drifting = undefined;
    steer = 0;
    keys.clear();
  }
  function restart() {
    delete document.body.dataset.outcome;
    release();
    game = chase();
    center.hidden = true;
    start.hidden = reset.hidden = false;
    tracks.clear();
    elapsed = remainder = pullback = lookX = lookZ = 0;
    state = 'playing';
    canvas.focus({ preventScroll: true });
    start.textContent = 'Pause';
    invalidate();
  }
  drift.addEventListener('pointerdown', (e) => {
    if (drifting !== undefined || e.button !== 0) return;
    if (state === 'ready') restart();
    if (state !== 'playing') return;
    drifting = e.pointerId;
    drift.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (steering !== undefined || e.button !== 0) return;
    if (state === 'ready') restart();
    if (state !== 'playing') return;
    steering = e.pointerId;
    startX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === steering) steer = clamp((startX - e.clientX) / 48, -1, 1);
  });
  function finish(e: PointerEvent) {
    if (e.pointerId === steering) {
      steering = undefined;
      steer = 0;
    }
    if (e.pointerId === drifting) drifting = undefined;
  }
  for (const el of [canvas, drift] as HTMLElement[]) {
    el.addEventListener('lostpointercapture', finish);
    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
  }
  window.addEventListener('blur', release);
  for (const event of ['visibilitychange', 'study-visibility'])
    document.addEventListener(event, () => {
      if (studyHidden()) release();
    });
  window.addEventListener('keydown', (e) => {
    if (studyHidden()) {
      keys.clear();
      return;
    }
    if (
      e.code === 'Space' &&
      state === 'playing' &&
      (e.target === start || e.target === drift || e.target === canvas)
    )
      e.preventDefault();
    if (e.repeat) return;
    if (['ArrowUp', 'KeyW'].includes(e.code) && state === 'ready') restart();
    if (e.code === 'KeyP' && (state === 'paused' || state === 'playing')) start.click();
  });
  const hud = document.querySelector<HTMLElement>('#chrome')!;
  camera.up.set(0, 0, 1);
  const touchLayout = matchMedia('(max-width: 650px), (pointer: coarse)');
  let lastDanger = -1;
  const invalidate = animate(
    renderer,
    scene,
    camera,
    (_, wallSeconds) => {
      const dt = state === 'paused' || state === 'over' ? 0 : Math.min(wallSeconds, 0.125);
      elapsed += dt;
      const input = {
        turn:
          steer +
          Number(keys.has('arrowleft') || keys.has('a')) -
          Number(keys.has('arrowright') || keys.has('d')),
        brake: keys.has('arrowdown') || keys.has('s'),
        drift: keys.has(' ') || drifting !== undefined,
      };
      if (state === 'playing') {
        remainder += dt;
        while (remainder + 1e-10 >= step) {
          tick(game, input);
          tracks.advance(game);
          remainder -= step;
          if (game.pressure >= 1) {
            state = 'over';
            if (inGallery) {
              start.hidden = reset.hidden = true;
              document.body.dataset.outcome = 'caught';
              center.textContent = 'RESTART';
              center.hidden = false;
            } else start.textContent = 'Drive again';
            release();
            break;
          }
        }
      }
      const p = game.cars[0];
      const report = state === 'over' ? 'Caught · ' : state === 'paused' ? 'Paused · ' : '';
      setReadout(
        state === 'ready' && inGallery ? '' : report +
          Math.floor(game.ticks * step) +
          ' s · ' +
          Math.round(game.distance) +
          ' m · ' +
          game.traps +
          ' ice traps · ' +
          game.hits +
          ' cones',
      );
      const driftingNow = state === 'playing' && input.drift;
      if (drift.getAttribute('aria-pressed') !== String(driftingNow))
        drift.setAttribute('aria-pressed', String(driftingNow));
      const danger = Math.round(game.pressure * 20);
      if (danger !== lastDanger) {
        hud.style.setProperty('--danger', String(danger / 20));
        lastDanger = danger;
      }
      instructions(
        p.boost > 0
          ? 'Boost'
          : driftingNow
            ? p.charge > 0.09
              ? 'Release to boost'
              : 'Steer to charge'
            : touchLayout.matches
              ? 'Drag to steer · Hold Drift to slide'
              : '← → steer · ↓ brake · Hold Space to drift',
      );
      drawCity(game);
      drawCars(game, elapsed);
      const follow = 1 - Math.exp(-dt * 3.5);
      lookX += (p.vx * 0.2 - lookX) * follow;
      lookZ += (p.vz * 0.2 - lookZ) * follow;
      const x = p.x + lookX,
        z = p.z + lookZ;
      const aspect = camera.right / camera.top;
      pullback += ((p.boost > 0 ? 0.065 : 0) - pullback) * (1 - Math.exp(-dt * 7));
      if (pullback < 0.0001) pullback = 0;
      const zoom = clamp(aspect * 1.65, 0.86, 1.18) / (1 + pullback);
      if (camera.zoom !== zoom) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
      }
      camera.position.set(x, 32, z - 9.3);
      camera.lookAt(x, 0, z);
      snow(dt, x, z, elapsed);
      sound.update(state !== 'paused', () => hear(game, elapsed, state === 'playing', state === 'over'));
    },
    11.4,
    () => state === 'ready' || state === 'playing',
  );
});
