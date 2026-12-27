// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import * as T from 'three';
import {loadModel} from './model.js';
import {finish} from './finish.js';
import {reflections} from './reflections.js';
import {explore} from './explore.js';

// Match Blender's four render passes. Only the active panorama is visible.
const skip = [[3],[10,11,12],[1,4,5,6,8,10,11,12],[0,1,3,4]];
// The lettering sits 7 mm in front of its backing (timber.plaque). Reserve
// depth precision for distant facades, retaining close focus inside and on the bridge.
const nearByShot = [1.2, .8, .4, .25, .09, .09, .09, .09, .6, .6];
const duration = 60;
const fps = 24;

function lighting(scene, small) {
  const sun = new T.DirectionalLight(0xffe7cc,2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  sun.shadow.normalBias = .034;
  sun.shadow.bias = -.00014;
  const sky = new T.HemisphereLight(0xd8e8ff,0xffe6cb,1.25);
  const lantern = new T.PointLight(0xffe7bf,0,30);
  scene.add(sky,sun,sun.target,lantern);
  scene.background = new T.Color();
  scene.fog = new T.FogExp2(0xc3ced2,.00115);
  return (chapter,part) => {
    const interior = part === 2, evening = chapter >= 8;
    // Small seams behind the interior beams open into the dark roof cavity.
    scene.background.setHex(interior ? 0x211812 : 0x9ab1c3);
    const span = [94,59,44,35,24,17,56,66,85,108][chapter];
    Object.assign(sun.shadow.camera, {left:-span,right:span,top:span,bottom:-span,near:1,far:450});
    sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.set(part === 3 ? -90 : 0,part === 3 ? 130 : chapter === 1 ? -40 : 0,0);
    sun.position.copy(sun.target.position).add(evening ? new T.Vector3(-160,-31,39) : new T.Vector3(130,-90,110));
    sun.intensity = evening ? 2.9 : 3.1;
    sun.color.setHex(evening ? 0xffbc84 : 0xffedd7);
    sky.intensity = interior ? 1.12 : evening ? .9 : 1.12;
    scene.fog.color.setHex(evening ? 0xd5a581 : 0xc3ced2);
    lantern.position.set(0,-2,chapter === 5 ? 13.4 : 9);
    lantern.intensity = interior ? 59 : 0;
  };
}

export async function createTour(canvas, clock, gl) {
  const small = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
  const renderer = new T.WebGLRenderer({canvas,context:gl,antialias:false});
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(45,1,.09,8300);
  const time = {value:0};
  const {objects,frames,materials} = await loadModel(scene,small,time);
  const light = lighting(scene,small);
  const render = finish(renderer,scene,camera,small);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  function stage(part, panoramas) {
    for (const obj of objects) {
      const group = obj.userData.group;
      obj.visible = group === 7 ? panoramas.includes(obj.name) :
        !skip[part].includes(group) && (!obj.isReflector || part === 3);
    }
    renderer.shadowMap.needsUpdate = true;
  }
  // The throne hall, lit and furnished, for the gold leaf and clay floor to mirror.
  light(4,2); stage(2,[]);
  const reflect = reflections(renderer,scene,materials);
  const matrix = new T.Matrix4(), pos = new T.Vector3(), scale = new T.Vector3(), q = new T.Quaternion();
  const opening = document.createElement('canvas');
  opening.setAttribute('aria-hidden','true');
  canvas.after(opening);
  const blend = opening.getContext('2d');
  const cuts = palaceChapters.map(([seconds]) => fps*seconds);
  let chapter = -1, previous = -1, pending = 0, last = 0, quality = 1;
  let slow = 0, sampled = 0;
  function size() {
    const w = Math.max(1,innerWidth), h = Math.max(1,innerHeight);
    const ratio = Math.min(devicePixelRatio, Math.sqrt((small ? 1100000 : 2400000)/(w*h))) * quality;
    renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
    camera.aspect = w/h;
    // Capture the actual first frame for the dissolve, including after rotation.
    draw(0,0,false);
    opening.width = canvas.width; opening.height = canvas.height;
    blend.drawImage(canvas,0,0);
    redraw();
  }
  function draw(seconds, dt, interactive = true) {
    const t = Math.max(0,Math.min(seconds,duration-1/fps));
    const frame = Math.floor(t*fps);
    const shot = cuts.findLastIndex(cut => frame >= cut);
    const part = shot === 0 ? 0 : shot < 4 ? 1 : shot < 6 ? 2 : 3;
    const [transform,lens,panoramas] = frames[frame];
    if (shot !== chapter) {
      chapter = shot;
      camera.near = nearByShot[shot];
      light(chapter,part);
      reflect(chapter);
      stage(part,panoramas);
    }
    // Interpolate within shots only, never fly through a wall across a cut.
    const next = frames[frame+1];
    const mix = next && !cuts.includes(frame+1) ? t*fps-frame : 0;
    matrix.fromArray(transform).decompose(camera.position,camera.quaternion,scale);
    let focal = lens;
    if (mix) {
      matrix.fromArray(next[0]).decompose(pos,q,scale);
      camera.position.lerp(pos,mix);
      camera.quaternion.slerp(q,mix);
      focal += (next[1]-focal)*mix;
    }
    camera.fov = T.MathUtils.radToDeg(2*Math.atan(10.125/focal* Math.min(1.45,Math.max(1,1.45/camera.aspect))));
    const moving = manual(camera,chapter,dt,interactive);
    camera.updateProjectionMatrix();
    if (frame !== previous) {
      for (const obj of objects) {
        const {track} = obj.userData;
        if (!track || !obj.visible) continue;
        const {poses,first} = track;
        const offset = T.MathUtils.clamp((frame-first)*16,0,poses.length-16);
        obj.matrix.fromArray(poses,offset);
        obj.matrixWorldNeedsUpdate = true;
      }
      renderer.shadowMap.needsUpdate = true;
      previous = frame;
    }
    time.value = t / duration;
    render(chapter);
    const fade = canvas.dataset.exploring ? 0 : T.MathUtils.smoothstep(seconds,58,60);
    opening.style.opacity = String(fade);
    return moving;
  }
  canvas.addEventListener('ww-redraw',redraw);
  function redraw() {
    if (!pending && !document.hidden) pending = requestAnimationFrame(tick);
  }
  function tick(now) {
    pending = 0;
    const elapsed = now-last;
    if (!clock.paused && elapsed < 15) return redraw();
    last = now;
    const moving = draw(clock.currentTime, Math.min(elapsed/1000,.06));
    if (!clock.paused && elapsed < 150 && quality > .7) {
      if (elapsed > 39) slow++;
      if (++sampled === 80) {
        if (slow > 20) { quality *= .8; size(); }
        sampled = slow = 0;
      }
    }
    if (!clock.paused || moving) redraw();
  }
  const manual = explore(canvas,clock,redraw);
  for (const event of ['play','pause','seeked','seeking']) clock.addEventListener(event,redraw);
  window.addEventListener('resize',size);
  document.addEventListener('visibilitychange',()=> {
    if (document.hidden) { cancelAnimationFrame(pending); pending = 0; }
    else redraw();
  });
  size();
}
