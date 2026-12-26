// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { createShadowMap } from './shadows';
import { forest } from './forest';
import { bird } from './bird';
import { lighting } from './light';
import { sound } from './sound';
import { duration, flight, focal, phase, travel } from './flight';

const canvas = document.querySelector('canvas')!;
const status = document.querySelector('output')!;
const opening = document.querySelector<HTMLImageElement>('#opening')!;
const frame = new URLSearchParams(location.search).get('t');

function start() {
  const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 1);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(70, 1, 0.1, 76);
  const owl = bird();
  const shadow = createShadowMap();
  const light = lighting(renderer, shadow.depth);
  light.prepare(owl.root, camera);
  const woods = forest();
  woods.update(0, 0);
  shadow.bake(renderer, woods.group);
  scene.add(camera, woods.group);
  // Keep the owl and light in the authored moving frame, independent of the viewer.
  const path = new T.Group();
  scene.add(path);
  path.add(owl.root);
  const sun = new T.Vector3();
  const offset = new T.Quaternion();
  const rotation = new T.Euler(0, 0, 0, 'YXZ');
  let elapsed = Number.isFinite(Number(frame)) ? Number(frame) : 0;
  let paused = !!document.body.dataset.wwWork || frame !== null || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const music = sound(
    () => elapsed,
    () => !paused && !document.hidden,
  );
  let previous = 0,
    size = 0,
    request = 0;

  // Use the same clock for manual seeks, the owl and the soundtrack.
  const timeline = document.createElement('input');
  timeline.type = 'range';
  timeline.id = 'canopy-time';
  timeline.max = String(duration);
  timeline.step = 'any';
  timeline.hidden = true;
  timeline.oninput = () => {
    elapsed = timeline.valueAsNumber;
    previous = 0;
    music.sync();
    draw();
  };
  document.body.append(timeline);
  const look = new T.Vector2();
  canvas.addEventListener('ww-look', (event) => {
    const { yaw, pitch } = (event as CustomEvent<{yaw: number; pitch: number}>).detail;
    look.set(yaw, pitch);
    if (paused) draw();
  });
  canvas.addEventListener('ww-redraw', () => { if (paused) draw(); });
  function draw() {
    const t = ((elapsed % duration) + duration) % duration;
    timeline.value = String(t);
    const distance = (t * travel) / duration;
    const pose = flight(t);
    camera.rotation.set(
      0.81 + Math.atan((pose.sy - 0.36) / focal),
      Math.atan((pose.sx - 0.5) / focal),
      0,
      'YXZ',
    );
    path.quaternion.copy(camera.quaternion);
    offset.setFromEuler(rotation.set(look.y, look.x, 0));
    camera.quaternion.multiply(offset);
    sun.set(pose.sx - .5, .5 - pose.sy, -focal).applyQuaternion(offset.invert());
    camera.position.x = 0.28 * Math.sin(phase(t) - 0.5);
    path.position.copy(camera.position);
    woods.update(distance, phase(t));
    owl.update(t);
    light.dust.update(distance, phase(t), size);
    const projection = focal / -sun.z;
    light.render(scene, camera, .5 + sun.x * projection, .5 - sun.y * projection, distance, -owl.root.position.z);
  }
  function resize() {
    // Preserve the vertical field of view and reveal the forest on both sides.
    const ratio = Math.min(devicePixelRatio, 1080 / Math.max(1, canvas.clientHeight));
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (size === h && canvas.width === w) return;
    size = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = (360 / Math.PI) * Math.atan(0.5 / focal);
    camera.updateProjectionMatrix();
    light.resize(w, h, size);
    draw();
  }
  function tick(now: number) {
    if (previous) {
      elapsed = music.clock() ?? elapsed + (now - previous) / 1000;
      draw();
    }
    previous = now;
    request = requestAnimationFrame(tick);
  }
  function sync() {
    music.sync();
    canvas.setAttribute('aria-pressed', String(paused));
    cancelAnimationFrame(request);
    previous = 0;
    if (!paused && !document.hidden) request = requestAnimationFrame(tick);
  }
  function toggle() {
    // A blocked first gesture should start sound without pausing the flight.
    if (!paused && music.unlock()) return;
    paused = !paused;
    sync();
    if (!paused) music.unlock();
  }
  canvas.addEventListener('click', toggle);
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'KeyM') void music.toggle();
    if (e.code === 'Space' || e.code === 'Enter') {
      if (e.target === music.button) return;
      e.preventDefault();
      toggle();
    }
    if (e.code === 'KeyR') {
      elapsed = 0;
      music.sync();
      music.unlock();
      previous = 0;
      draw();
    }
  });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('resize', resize);
  resize();
  opening.remove();
  sync();
}
function boot() {
  try {
    start();
  } catch (error) {
    opening.remove();
    status.value = 'Unable to start the forest. Please enable WebGL 2 and reload.';
    console.error(error);
  }
}

// Show the matching opening frame before the synchronous WebGL work begins.
// A requested still must never flash the start of the loop.
if (frame !== null) {
  opening.remove();
  boot();
} else {
  requestAnimationFrame(() => setTimeout(boot, 0));
}
