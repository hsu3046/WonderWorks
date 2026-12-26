// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { asset } from './assets.ts';
import { palette, dropCache } from './kit.ts';
import { readTracks } from './track.ts';
import { room } from './room.ts';
import { workshop } from './objects.ts';
import { prints } from './printing.ts';
import { workshopCourse } from './course.ts';
import { machine } from './machine.ts';
import { dust } from './window.ts';
import { receiverLights } from './fireworks.ts';
import { trail } from './observation.ts';
import { glassLight } from './optics.ts';
import { lighting, reflections } from './light.ts';
import { darkroom } from './lens.ts';
import { daylight, illuminate } from './radiance.ts';
import { direct } from './camera.ts';
import { settled } from '../runtime/quality.ts';

export async function createWorld(
  canvas: HTMLCanvasElement,
  gl: WebGL2RenderingContext,
  signal: AbortSignal,
  notice: (text: string) => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, context: gl, powerPreference: 'high-performance' });
  renderer.debug.onShaderError = (ctx, program, vs, fs) => {
    const error = [ctx.getProgramInfoLog(program), ctx.getShaderInfoLog(vs), ctx.getShaderInfoLog(fs)]
      .filter(Boolean)
      .join(' ');
    throw new Error('This graphics driver failed to compile a workshop material. ' + error);
  };
  const camera = new T.PerspectiveCamera(35, 1, 0.35, 2200);
  const scene = new T.Scene(),
    target = new T.Vector3();
  const [m, grid, data] = await Promise.all([
    palette(),
    daylight(signal),
    fetch(asset('motion.bin'), { signal }).then(r => {
      if (!r.ok) throw Error('motion.bin HTTP ' + r.status);
      return r.arrayBuffer();
    }),
  ]);
  notice('구슬과 장치를 조립하는 중');
  const tracks = readTracks(new Float32Array(data));
  const p = prints(),
    tools = workshop(m, p);
  const sun = lighting(scene, renderer, m);
  workshopCourse(scene, m, p, tools);
  const { reveal, tick, sky, fill } = room(scene, m, p, tools);
  const engine = machine(scene, m, p, tools, tracks);
  dropCache();
  illuminate(scene, grid, sky);
  const probe = reflections(scene, renderer, m, engine.moving);
  engine.addGlass(probe.texture, probe.cradle);
  const scratches = glassLight(scene, engine.actors, sun);
  const motes = dust(scene),
    lightReceiver = receiverLights(scene),
    paths = trail(scene, tracks);
  const lens = darkroom(renderer, camera);
  renderer.info.autoReset = false;
  const frameDesk = () => {
    target.set(0, 15, 0);
    camera.fov = 36;
    const w = 163 / Math.max(0.12, camera.aspect),
      d = Math.max(w, 113) / Math.tan((camera.fov * Math.PI) / 360) + 70;
    camera.position.set(0.132, 0.435, 0.92).normalize().multiplyScalar(d).add(target);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    return d;
  };
  const aim = (t: number) => direct(camera, tracks, t, target);
  let lastWidth = 0,
    lastHeight = 0;
  const size = (scale = 1, proof = false) => {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight);
    const pixelRatio = proof ? 1 : Math.min(devicePixelRatio, 2, Math.sqrt(2460000 / (w * h))) * scale;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const sw = Math.round(w * pixelRatio),
      sh = Math.round(h * pixelRatio);
    if (sw !== lastWidth || sh !== lastHeight) {
      renderer.setSize(sw, sh, false);
      lastWidth = sw;
      lastHeight = sh;
    }
  };
  const roomFog = scene.fog;
  const outsideFog = new T.FogExp2('#f1d7b2', 0.000155);
  let lastTime = -1;
  const render = (t: number, look = false, clarity = 1) => {
    renderer.info.reset();
    if (t !== lastTime) {
      engine.position(t);
      lightReceiver(t);
      tick(t);
      renderer.shadowMap.needsUpdate = true;
      lastTime = t;
    }
    const focus = camera.position.distanceTo(target);
    // Preserve close inspection of the mechanism and spend the available
    // depth precision on distant furniture as the camera draws back.
    const near = T.MathUtils.clamp(Math.max(Math.min(focus * 0.045, 5), (focus - 125) * 0.15), 0.35, 72);
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    const { inside, changed } = reveal(camera.position);
    if (changed) renderer.shadowMap.needsUpdate = true;
    // As the camera draws back, preserve contrast across the desk without
    // switching haze at the point where we take the front wall away.
    outsideFog.density = T.MathUtils.lerp(0.00082, 0.00011, T.MathUtils.smoothstep(focus, 125, 405));
    scene.fog = focus > 125 ? outsideFog : roomFog;
    const aperture = (look ? 1 - clarity : 1) * Math.min(1, 79 / focus);
    motes.update(t, canvas.height, inside);
    paths.update(t, canvas.width / Math.max(1, canvas.clientWidth));
    lens(scene, focus, aperture, t);
    return { triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
  };
  const ray = new T.Raycaster();
  function pick(x: number, y: number) {
    const bounds = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(((x - bounds.left) / bounds.width) * 2 - 1, 1 - (2 * (y - bounds.top)) / bounds.height),
      camera,
    );
    const hits = ray.intersectObjects(
      scene.children.filter(o => o.visible),
      true,
    );
    return hits.find(h => h.distance > 1.8 && h.object instanceof T.Mesh && !h.object.material.transparent)?.point;
  }
  const dispose = () => {
    const mats = new Set<T.Material>(),
      tex = new Set<T.Texture>();
    scene.traverse(o => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      mats.add(o.material);
    });
    for (const mat of mats) {
      for (const t of Object.values(mat)) if (t instanceof T.Texture && !t.isRenderTargetTexture) tex.add(t);
      mat.dispose();
    }
    for (const t of tex) t.dispose();
    m.hdr.dispose();
    probe.dispose();
    sun.shadow.dispose();
    fill.shadow.dispose();
    grid.dispose();
    scratches.dispose();
    motes.dispose();
    paths.dispose();
    lens.dispose();
    renderer.dispose();
  };
  notice('창가의 빛을 맞추는 중');
  size();
  aim(0);
  await lens.prepare(scene);
  render(0);
  await settled(gl);
  if (signal.aborted) {
    dispose();
    throw signal.reason;
  }
  return { T, engine, camera, scene, target, tracks, paths, direct, frameDesk, aim, pick, render, size, dispose };
}
export type World = Awaited<ReturnType<typeof createWorld>>;
