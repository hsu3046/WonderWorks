// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { warm } from '../../shared/runtime/quality';
import './style.css';
import { studyHidden } from './reference';

export const clamp = T.MathUtils.clamp;
export const mix = T.MathUtils.lerp;
export const smooth = (start: number, end: number, t: number) => T.MathUtils.smoothstep(t, start, end);
export const point = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function material(color: T.ColorRepresentation, roughness = 0.65, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}
export function mesh<M extends T.Material>(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  mat: M,
  x = 0,
  y = 0,
  z = 0,
) {
  const object = new T.Mesh(geometry, mat);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}
const cube = new T.BoxGeometry();
export function box(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const object = mesh(parent, cube, mat, x, y, z);
  object.scale.set(w, h, d);
  return object;
}
const sphere = new T.SphereGeometry(1, 24, 16);
export function oval(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const object = mesh(parent, sphere, mat, x, y, z);
  object.scale.set(w, h, d);
  return object;
}
export function rod(
  parent: T.Object3D,
  mat: T.Material,
  a: T.Vector3,
  b: T.Vector3,
  radius: number,
  tip = radius,
  sides = 8,
) {
  const delta = b.clone().sub(a);
  const object = mesh(parent, new T.CylinderGeometry(tip, radius, delta.length(), sides), mat);
  object.position.copy(a).lerp(b, 0.5);
  object.quaternion.setFromUnitVectors(point(0, 1, 0), delta.normalize());
  return object;
}
export function tex(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('A 2D drawing context is unavailable.');
  paint(ctx);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
export function lamp(
  parent: T.Object3D,
  color: T.ColorRepresentation,
  power: number,
  range: number,
  x: number,
  y: number,
  z: number,
) {
  const light = new T.PointLight(color, power, range, 2);
  light.position.set(x, y, z);
  parent.add(light);
  return light;
}
export function daylight(
  scene: T.Scene,
  sky: T.ColorRepresentation,
  ground: T.ColorRepresentation,
  intensity: number,
) {
  scene.add(new T.HemisphereLight(sky, ground, intensity));
  const sun = new T.DirectionalLight(0xffeed4, 2.4);
  sun.position.set(-7, 12, 6);
  scene.add(sun);
  return sun;
}
export function btn(label: string, action: () => void, host: HTMLElement = controls) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', action);
  host.append(b);
  return b;
}
export const controls = document.querySelector<HTMLElement>('#controls')!;
export const readout = document.querySelector<HTMLElement>('#readout')!;
export const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
export function instructions(value: string) {
  const hint = document.querySelector<HTMLElement>('#hint')!;
  if (hint.textContent !== value) hint.textContent = value;
}
export function setReadout(value: string) {
  if (readout.textContent !== value) readout.textContent = value;
}
export function fail(e: unknown) {
  const status = document.querySelector<HTMLElement>('#status')!;
  status.hidden = false;
  status.textContent = e instanceof Error ? e.message : 'This scene could not start.';
  document.body.dataset.state = 'error';
}
export function run(init: () => void | Promise<void>) {
  Promise.resolve().then(init).catch(fail);
}
export function dimensions() {
  return { w: Math.max(1, canvas.clientWidth), h: Math.max(1, canvas.clientHeight) };
}
export interface Surface {
  setDrawingBufferSize: (w: number, h: number, ratio: number) => void;
  render: (scene: T.Scene, cam: T.Camera) => void;
  /** Get the shaders ready. The first frame waits for this. */
  prepare?: (scene: T.Scene, cam: T.Camera) => Promise<void>;
}
export function webgl() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  return Object.assign(renderer, {
    prepare: (scene: T.Scene, camera: T.Camera) => warm(renderer, scene, camera),
  });
}
export function animate(
  renderer: Surface,
  scene: T.Scene,
  camera: T.PerspectiveCamera | T.OrthographicCamera,
  update: (dt: number, wallSeconds: number) => void,
  orthoSize = 6,
  continuous: () => boolean = () => true,
) {
  let width = 0, height = 0, pixelRatio = 0;
  let id = 0, previous = 0, first = true, failed = false, ready = !renderer.prepare;
  // A paused study gets one frame on input or resize, with no elapsed idle time.
  function invalidate() {
    if (!id && ready && !failed && !studyHidden()) id = requestAnimationFrame(draw);
  }
  const resize = () => {
    const { w, h } = dimensions();
    const ratio = Math.min(devicePixelRatio, 1.75, Math.sqrt(2400000 / (w * h)));
    if (width === w && height === h && ratio === pixelRatio) return;
    width = w;
    height = h;
    pixelRatio = ratio;
    renderer.setDrawingBufferSize(w, h, ratio);
    if (camera instanceof T.PerspectiveCamera) camera.aspect = w / h;
    else {
      camera.top = orthoSize;
      camera.bottom = -orthoSize;
      camera.left = (-orthoSize * w) / h;
      camera.right = (orthoSize * w) / h;
    }
    camera.updateProjectionMatrix();
    invalidate();
  };
  function draw(now: number) {
    id = 0;
    try {
      const wallSeconds = previous ? Math.max(0, (now - previous) / 1000) : 0;
      previous = now;
      update(Math.min(0.065, wallSeconds), wallSeconds);
      renderer.render(scene, camera);
      if (first) {
        document.body.dataset.state = 'ready';
        document.querySelector<HTMLElement>('#status')!.hidden = true;
        first = false;
      }
      if (continuous()) id = requestAnimationFrame(draw);
      else previous = 0;
    } catch (e) {
      failed = true;
      fail(e);
    }
  }
  resize();
  canvas.addEventListener('ww-redraw', invalidate);
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize);
  const stop = () => {
    cancelAnimationFrame(id);
    id = previous = 0;
  };
  const visibility = () => {
    stop();
    invalidate();
  };
  document.addEventListener('visibilitychange', visibility);
  document.addEventListener('study-visibility', visibility);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) visibility();
  });
  void renderer
    .prepare?.(scene, camera)
    // The first frame reports whatever stopped the shaders.
    .catch(() => {})
    .then(() => {
      ready = true;
      invalidate();
    });
  return invalidate;
}
export function keyboard() {
  const down = new Set<string>();
  const ignored = (e: KeyboardEvent) =>
    e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
  window.addEventListener('keydown', (e) => {
    if (ignored(e)) return;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key) &&
      !(e.target instanceof HTMLButtonElement)
    )
      e.preventDefault();
    down.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => down.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => down.clear());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) down.clear();
  });
  return down;
}
export function drag(handlers: {
  start?: (x: number, y: number, id: number) => void;
  move?: (x: number, y: number, dx: number, dy: number, id: number) => void;
  end?: (x: number, y: number, id: number) => void;
}) {
  const positions = new Map<number, [number, number]>();
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    positions.set(e.pointerId, [e.clientX, e.clientY]);
    handlers.start?.(e.clientX, e.clientY, e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const prev = positions.get(e.pointerId);
    if (!prev) return;
    positions.set(e.pointerId, [e.clientX, e.clientY]);
    handlers.move?.(e.clientX, e.clientY, e.clientX - prev[0], e.clientY - prev[1], e.pointerId);
  });
  const finish = (e: PointerEvent) => {
    if (positions.delete(e.pointerId)) handlers.end?.(e.clientX, e.clientY, e.pointerId);
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('lostpointercapture', finish);
}
export function pointerRay(camera: T.Camera, x: number, y: number) {
  const rect = canvas.getBoundingClientRect();
  const ray = new T.Raycaster();
  ray.setFromCamera(
    new T.Vector2(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2),
    camera,
  );
  return ray;
}
