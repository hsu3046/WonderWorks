// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { finish } from './finish';
import { archive } from './export';
import { courtyard } from './court';
import { essence, drawCurtains } from './essence';
import { serum } from './serum';
import { atelier } from './atelier';
import { captureSalon } from './flacon';
import { productLighting } from './products';
import { ritual } from './ritual';
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clock, day } from './materials';
import { exterior } from './exterior';
import { streetTextures } from './street';
import {
  essenceView,
  lockFovScale,
  lockView,
  move,
  testingView,
  viewCode,
  viewIndex,
  views as shots,
} from './plan';
import './style.css';

const find = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s)!;
const canvas = find<HTMLCanvasElement>('canvas');
const status = find('output');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const rad = T.MathUtils.degToRad;
const clamp = T.MathUtils.clamp;
const settings = new URLSearchParams(location.search);
const dialog = find<HTMLDialogElement>('dialog');
const menu = find('aside');
const veil = find('#veil');

async function start() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const scene = new T.Scene();
  renderer.transmissionResolutionScale = 0.91;
  const camera = new T.PerspectiveCamera(54, 1, 0.025, 195);
  const hdr =
    renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const render = finish(renderer, camera, hdr);
  if (hdr) {
    const env = new RoomEnvironment();
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(env, 0.016).texture;
    env.dispose();
    productLighting(pmrem);
    pmrem.dispose();
    scene.environmentIntensity = 0.59;
  } else {
    // PMREM also needs a float buffer. Fill the shaded sides on basic WebGL 2 devices.
    scene.add(new T.HemisphereLight(0xfffbf7, 0xd0c3b9, 1.68));
  }
  const main = new T.DirectionalLight(0xffe9cd, 1.16);
  main.position.set(-5, 7, 4);
  scene.add(main, new T.HemisphereLight(0xfffaff, 0xc28b69, 0.52));
  const dayButton = find('#day');
  const { street, updateExterior, prepareEntry } = exterior(scene, await streetTextures(renderer));
  const court = courtyard(scene);
  const { intro, room, door } = essence(scene);
  const { hall, resizeMirrors } = serum(scene, hdr);
  const { salon, island } = atelier(scene);
  const bar = ritual(scene);
  function zones({ x, z }: T.Vector3) {
    // Mirrors and refractive glass each need extra passes. Cull entire closed
    // rooms before collecting the render list, including on reflected views.
    const west = x < -6.37;
    const inWater = west && z < -20.65;
    const inHall = z < -30.96 && !west;
    const inCircle = Math.hypot(x - 4.4, z + 25.9) < 3.96;
    const deep = inWater || inHall;
    dayButton.hidden = z < -18;
    hall.visible = z < -29.97 || (!west && z < -27.82 && x > 2.75);
    room.visible = inWater || inHall;
    intro.visible = west && z > -26.1 && z < -14.25;
    bar.visible = !deep && z < -6.3;
    salon.visible = !inWater && (!inHall || x > 1);
    island.visible = inCircle || (!west && z < -23.54 && x > -3.25);
    court.visible = !deep;
    street.visible = !deep && !inCircle && z > -25;
    captureSalon(renderer, scene, salon, island, hdr);
  }
  const keys = new Set<string>();
  let lost = false;
  const pointers = new Map<number, T.Vector2>();
  let index = 0,
    yaw = 0,
    pitch = 0,
    shift = 0,
    fov = 54,
    zoom = 1,
    changed = true,
    prev = 0,
    lastRender = -Infinity;
  let dest: T.Vector3 | null = null;
  let tap: T.Vector2 | null = null,
    tapTime = 0,
    lastTap = 0,
    span = 0,
    transition = 0;
  let lastPoint = new T.Vector2();
  function cancel() {
    keys.clear();
    pointers.clear();
    tap = null;
    dest = null;
    span = 0;
    clearTimeout(transition);
    veil.classList.remove('cover');
  }
  function resize() {
    cancel();
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight);
    // Let high-DPI displays resolve the finer storefront detail.
    const coarse = matchMedia('(pointer:coarse)').matches;
    const budget = coarse ? 3200000 : 5760000;
    const d = Math.min(2, devicePixelRatio, Math.sqrt(budget / (w * h)));
    renderer.setSize(Math.round(w * d), Math.round(h * d), false);
    resizeMirrors(canvas.width, canvas.height, coarse, render.samples);
    camera.aspect = w / h;
    changed = true;
  }
  function setDay(on: boolean) {
    day.value = +on;
    updateExterior();
    dayButton.setAttribute('aria-label', on ? 'Switch to night' : 'Switch to day');
    find('#day svg').innerHTML = on
      ? '<path d="M20.5 14.5A9 9 0 0 1 9.5 3.5a9 9 0 1 0 11 11Z"/>'
      : '<circle cx="12" cy="12" r="4.2"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.2 2.2m11.6 11.6L20 20M4 20l2.2-2.2M17.8 6.2L20 4"/>';
    changed = true;
  }
  function toggleMenu(visible: boolean) {
    menu.hidden = !visible;
    find('#list').setAttribute('aria-expanded', String(visible));
  }
  function select(next: number, immediate = false) {
    cancel();
    toggleMenu(false);
    const place = () => {
      index = (next + shots.length) % shots.length;
      const s = shots[index];
      camera.position.set(s.x, s.y, s.z);
      yaw = rad(s.yaw);
      pitch = 0;
      shift = s.shift;
      fov = s.fov;
      zoom = 1;
      find('#current small').textContent = viewCode(index);
      find('#current span').textContent = s.name;
      Array.from(menu.children).forEach((e, i) => e.setAttribute('aria-current', String(i === index)));
      veil.classList.remove('cover');
      changed = true;
      document.body.dataset.shot = viewCode(index).replace(/^0/, '');
    };
    if (immediate || reduce.matches) place();
    else {
      veil.classList.add('cover');
      transition = window.setTimeout(place, 165);
    }
  }
  function project() {
    const portrait = T.MathUtils.smoothstep(1 - camera.aspect, 0.18, 0.55);
    const offset = index === 0 ? 3 : index === 2 ? 11 : 0;
    camera.rotation.set(pitch, yaw + portrait * rad(offset), 0, 'YXZ');
    // Give portraits more vertical room without bending the facade at the edges.
    const limit =
      index === 0
        ? 2.27
        : index === 2
          ? 1.98
          : shots[index] === essenceView
            ? 1
            : shots[index] === testingView
              ? 2.02
              : 1.72;
    const k =
      shots[index] === lockView ? lockFovScale(camera.aspect) : Math.min(limit, Math.max(1, 1.19 / camera.aspect));
    camera.fov = (2 * Math.atan((Math.tan(rad(fov) * 0.5) * k) / zoom)) / rad(1);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9] = shift * camera.projectionMatrix.elements[5];
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  }
  function walk(dx: number, dz: number) {
    const p = camera.position;
    const next = move(p.x, p.z, dx, dz);
    const dist = Math.hypot(p.x - next.x, p.z - next.z);
    camera.position.set(next.x, T.MathUtils.lerp(p.y, 1.52, 1 - Math.exp(-dist * 1.4)), next.z);
    changed = true;
    return dist;
  }
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  function tick(now: number) {
    const dt = prev ? Math.min(0.08, (now - prev) / 1000) : 0;
    prev = now;
    if (!lost && !document.hidden && !dialog.open) {
      const x = held('d', 'arrowright') - held('a', 'arrowleft'),
        z = held('s', 'arrowdown') - held('w', 'arrowup');
      if (x || z) {
        const speed = ((keys.has('shift') ? 5 : 2.35) * dt) / Math.hypot(x, z);
        walk(
          (x * Math.cos(camera.rotation.y) + z * Math.sin(camera.rotation.y)) * speed,
          (z * Math.cos(camera.rotation.y) - x * Math.sin(camera.rotation.y)) * speed,
        );
      } else if (dest) {
        const a = dest.clone().sub(camera.position);
        a.y = 0;
        const d = a.length();
        a.normalize().multiplyScalar(Math.min(d, dt * 4.2));
        if (d < 0.033 || walk(a.x, a.z) < 0.00001) dest = null;
      }
      const p = camera.position;
      // Keep input responsive while limiting idle light animation outside the film rooms.
      const film = p.z < -18 && p.x < 5.5 && (p.x < -6.4 || p.z < -31);
      if (!reduce.matches) clock.value += dt;
      if (changed || (!reduce.matches && (film || now - lastRender >= 1000 / 24))) {
        lastRender = now;
        project();
        zones(p);
        drawCurtains(p);
        const reach = Math.hypot(p.x + 6.49, p.z + 33.11);
        door.position.z = -33.11 + 2.03 * (1 - T.MathUtils.smoothstep(reach, 1.17, 2.75));
        render(scene);
        if (!status.hidden) status.hidden = true;
        changed = false;
      }
    }
    requestAnimationFrame(tick);
  }
  const pt = (e: PointerEvent) => new T.Vector2(e.clientX, e.clientY);
  function distance() {
    const [a, b] = Array.from(pointers.values());
    return a && b ? a.distanceTo(b) : 0;
  }
  function hide() {
    toggleMenu(false);
    document.body.classList.toggle('hidden');
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    if (!menu.hidden) {
      toggleMenu(false);
      return;
    }
    if (!pointers.size) cancel();
    if (pointers.size) lastTap = 0;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, pt(e));
    dest = null;
    tap = pointers.size === 1 ? pt(e) : null;
    tapTime = performance.now();
    span = distance();
  };
  canvas.onpointermove = (e) => {
    const from = pointers.get(e.pointerId);
    if (!from) return;
    const to = pt(e);
    pointers.set(e.pointerId, to);
    if (pointers.size === 2) {
      const next = distance();
      if (span > 3) zoom = clamp((zoom * next) / span, 0.74, 5);
      span = next;
    } else if (pointers.size === 1) {
      if (tap && tap.distanceTo(to) < 4) return;
      const d = to.clone().sub(tap || from);
      tap = null;
      const sensitivity = (2.1 * Math.tan(rad(camera.fov) * 0.5)) / canvas.clientHeight;
      yaw += d.x * sensitivity;
      pitch = clamp(pitch + d.y * sensitivity, -1.43, 1.43);
    }
    changed = true;
  };
  canvas.onpointerup = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (tap && tap.distanceTo(pt(e)) < 5 && performance.now() - tapTime < 360) {
      const now = performance.now();
      if (now - lastTap < 290 && lastPoint.distanceTo(tap) < 18) {
        hide();
        dest = null;
        lastTap = 0;
      } else {
        const rect = canvas.getBoundingClientRect();
        const ray = new T.Raycaster();
        ray.setFromCamera(
          new T.Vector2(
            (2 * (e.clientX - rect.left)) / rect.width - 1,
            1 - (2 * (e.clientY - rect.top)) / rect.height,
          ),
          camera,
        );
        const hit = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3());
        if (hit && hit.distanceTo(camera.position) < 28) dest = hit;
        lastTap = now;
        lastPoint = tap;
      }
    }
    tap = null;
  };
  canvas.onpointercancel = cancel;
  canvas.onlostpointercapture = (e) => {
    if (pointers.has(e.pointerId)) cancel();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    dest = null;
    zoom = clamp(zoom * Math.exp(-e.deltaY * (e.deltaMode ? 0.045 : 0.0017)), 0.74, 5);
    changed = true;
  };
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || dialog.open) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      toggleMenu(false);
      document.body.classList.remove('hidden');
      return;
    }
    if (/^[0-9]$/.test(k) && !e.repeat) select(viewIndex(k === '0' ? '10' : k));
    else if (k === 'r') select(index, true);
    else if (k === 'h' && !e.repeat) hide();
    else if (k === 'l' && !e.repeat) setDay(!day.value);
    else if (['a', 'd', 's', 'w', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
      keys.add(k);
      dest = null;
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', cancel);
  document.addEventListener('visibilitychange', () => {
    cancel();
    changed = true;
    prev = 0;
  });
  window.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    cancel();
    lost = true;
    status.hidden = false;
    status.textContent = 'Graphics connection lost. Reload the page to resume the tour.';
  });
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  shots.forEach((s, i) => {
    const btn = document.createElement('button');
    btn.innerHTML = `<small>${viewCode(i)}</small>${s.name}`;
    btn.onclick = () => select(i);
    menu.append(btn);
  });
  find('#prev').onclick = () => select(index - 1);
  find('#next').onclick = () => select(index + 1);
  find('#current').onclick = () => select(index, true);
  dayButton.onclick = () => setDay(!day.value);
  find('#help').onclick = () => {
    cancel();
    toggleMenu(false);
    dialog.showModal();
  };
  find('#close').onclick = () => dialog.close();
  find('#list').onclick = () => toggleMenu(!!menu.hidden);
  const download = find<HTMLButtonElement>('#download');
  download.onclick = async () => {
    download.disabled = true;
    download.textContent = 'Preparing your 3D model…';
    await new Promise((resolve) => setTimeout(resolve, 36));
    try {
      prepareEntry(renderer);
      const url = URL.createObjectURL(await archive(scene, renderer));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Lock-in-Youth.glb';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      download.textContent = 'Download 3D model (.glb)';
    } catch (error) {
      console.error(error);
      download.textContent = 'Download failed · Try again';
    } finally {
      download.disabled = false;
      changed = true;
    }
  };
  find('#full').hidden = !document.fullscreenEnabled;
  find('#full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (err) {
      console.error(err);
      find('#full').hidden = true;
    }
  };
  resize();
  setDay(settings.has('day'));
  select(viewIndex(settings.get('view')), true);
  if (settings.has('clean')) hide();
  find('#tools').hidden = find('nav').hidden = false;
  tick(performance.now());
}
start().catch((e: unknown) => {
  console.error(e);
  status.hidden = false;
  status.textContent = 'Unable to open the tour. Reload in a browser that supports WebGL 2.';
});
