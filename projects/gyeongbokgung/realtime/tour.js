// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import * as T from 'three';
import {loadModel} from './model.js';
import {finish} from './finish.js';
import {reflections} from './reflections.js';
import {explore} from './explore.js';
import {ambience} from './ambience.js';
import {surround} from './surround.js';
import {loadGround} from './ground.js';
import {surveyor} from './survey.js';

// Match Blender's four render passes. Only the active panorama is visible.
const skip = [[3],[10,11,12],[1,4,5,6,8,10,11,12],[0,1,3,4]];
// The lettering sits 7 mm in front of its backing (timber.plaque). Reserve
// depth precision for distant facades, retaining close focus inside and on the bridge.
const nearByShot = [1.2, .8, .4, .25, .09, .09, .09, .09, .6, .6];
// On foot the shadows reach this far to every side, which takes in the whole court.
const REACH = 110;
const duration = 60;
const fps = 24;

// Shadows thin out towards the edge of their map, so that walking never makes one appear at once.
T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace(
  'return mix( 1.0, shadow, shadowIntensity );', `
  vec2 rim = min(shadowCoord.xy, 1. - shadowCoord.xy);
  return mix(1., shadow, shadowIntensity * smoothstep(0., .1, min(rim.x, rim.y)));`);

/** 0 outdoors, 1 in the throne hall. It rises over the last steps to a door. */
function indoors({x,y,z}) {
  const out = Math.max(Math.abs(x)-15,Math.abs(y)-10.5);
  return T.MathUtils.smoothstep(-out,-3,3)*T.MathUtils.smoothstep(z,2.8,4.4)*(1-T.MathUtils.smoothstep(z,18,20));
}

function lighting(scene, small) {
  const sun = new T.DirectionalLight(0xffd39a,5.65);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 2048 : 4096);
  sun.shadow.normalBias = .034;
  sun.shadow.bias = -.00014;
  const sky = new T.HemisphereLight(0xd8e8ff,0xffe6cb,1.25);
  const lantern = new T.PointLight(0xffe7bf,0,30);
  // The model is Z-up. Warm light from the pavement reaches the shaded side
  // of the robes and the undersides of the eaves.
  const bounce = new T.DirectionalLight(0xffd9a9);
  bounce.position.set(-.42,.76,-.46);
  scene.add(sky,sun,sun.target,lantern,bounce);
  scene.background = new T.Color();
  scene.fog = new T.FogExp2(0xc3ced2,.00115);
  const {lerp} = T.MathUtils, beam = new T.Vector3();
  const across = new T.Vector3(), along = new T.Vector3(), centre = new T.Vector3();
  // Move by whole texels of the shadow map, or its edges crawl with every step.
  function follow(focus,reach) {
    const texel = 2*reach/sun.shadow.mapSize.x;
    across.crossVectors(T.Object3D.DEFAULT_UP,beam).normalize();
    along.crossVectors(beam,across).normalize();
    const snap = (axis,step) => Math.round(focus.dot(axis)/step)*step;
    const [u,v,w] = [snap(across,texel),snap(along,texel),snap(beam.normalize(),1)];
    return centre.copy(across).multiplyScalar(u).addScaledVector(along,v).addScaledVector(beam,w);
  }
  // `hall` blends the daylight of the court with the lamplight of the throne hall.
  return (chapter,part,focus=null,hall=part === 2 ? 1 : 0,reach=REACH) => {
    const interior = part === 2, evening = chapter >= 8;
    // Small seams behind the interior beams open into the dark roof cavity.
    scene.background.setHex(interior ? 0x211812 : 0x9ab1c3);
    const span = focus ? reach : [94,59,44,35,24,17,56,66,85,108][chapter];
    Object.assign(sun.shadow.camera, {left:-span,right:span,top:span,bottom:-span,near:1,far:450});
    sun.shadow.camera.updateProjectionMatrix();
    // A small map has 13 cm texels on a walk, which stripe a low sun's light on the paving.
    sun.shadow.normalBias = focus && small ? .085 : .034;
    const courtY = [-48,-44,-34,-11][chapter] ?? 0;
    sun.target.position.set(part === 3 ? -90 : 0,part === 3 ? 130 : courtY,0);
    if (evening) beam.set(-160,-31,39); else beam.set(165,-62,76);
    sun.position.copy(beam);
    if (focus) sun.target.position.copy(follow(focus,reach));
    sun.position.add(sun.target.position);
    sun.intensity = evening ? 2.9 : 5.65;
    sun.color.setHex(evening ? 0xffbc84 : 0xffd39a);
    sky.position.set(0,evening ? 1 : 0,evening ? 0 : 1);
    sky.color.setHex(evening ? 0xd8e8ff : 0xd2e5ff);
    sky.groundColor.setHex(evening ? 0xffe6cb : 0xffdbac);
    sky.intensity = lerp(evening ? .9 : 1.28,1.03,hall);
    bounce.intensity = lerp(evening ? 0 : .72,evening ? 0 : .49,hall);
    scene.fog.color.setHex(evening ? 0xd5a581 : 0xf6dcc0);
    lantern.position.set(.65,-3.5,chapter === 5 ? 13.4 : 8.5);
    lantern.intensity = 92*hall;
  };
}

export async function createTour(canvas, clock, gl) {
  const small = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
  const renderer = new T.WebGLRenderer({canvas,context:gl,antialias:false});
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(45,1,.09,8300);
  const time = {value:0};
  const [{objects,frames,materials},floor] = await Promise.all([loadModel(scene,small,time),loadGround()]);
  const light = lighting(scene,small);
  const listen = ambience(clock);
  const wrap = surround(objects);
  const ground = new T.Mesh(new T.PlaneGeometry(6500,6500),
    new T.MeshStandardMaterial({color:0x837656,roughness:1}));
  ground.position.z=-1.65;
  scene.add(ground);
  const render = finish(renderer,scene,camera,small);
  // The ring on the ground where a click from above would bring the visitor.
  const mark = new T.Mesh(new T.RingGeometry(.72,1,48).translate(0,0,.12),
    new T.MeshBasicMaterial({color:0xfff3dc,transparent:true,opacity:.95,depthTest:false,depthWrite:false,fog:false,toneMapped:false}));
  mark.add(new T.Mesh(new T.CircleGeometry(.26,24).translate(0,0,.12),mark.material));
  mark.visible = false;
  scene.add(mark);
  const survey = surveyor(renderer,camera,render.depth);
  const veil = document.createElement('canvas');
  veil.setAttribute('aria-hidden','true');
  canvas.after(veil);
  let surveyed = false;
  // Room to stand, and for a building enough distance to see it.
  // Under the eaves the floor may be in the picture while a visitor's head is not.
  const head = new T.Vector3();
  const stands = room => (x,y,z) => floor.room(x,y)>room && Math.abs(floor.height(x,y)-z)<.35 &&
    survey.sees(head.set(x,y,z+1.6)) && survey.sees(head.set(x,y,z+3.4));
  const open = stands(.6), apart = stands(2);
  const sight = {
    /** Look from above for a moment, and tell whether the visitor below is in the open. */
    from(position,pitch,yaw,fov,visitor) {
      const kept = camera.clone();
      camera.position.copy(position);
      camera.rotation.set(Math.PI/2+pitch,0,yaw,'ZXY');
      Object.assign(camera,{fov,zoom:1,near:.8});
      camera.updateProjectionMatrix();
      render(chapter);
      survey.read();
      const clear = survey.sees(visitor);
      camera.copy(kept);
      camera.updateProjectionMatrix();
      surveyed = false;
      return clear;
    },
    /** What is under the pointer, and the nearest floor in the picture to stand on. */
    find(u,v,moving) {
      if (moving || !surveyed) survey.read();
      surveyed = !moving;
      const hit = survey.at(u,v);
      const place = hit && ((open(...hit) ? hit : survey.nearest(hit[0],hit[1],24,apart)) ||
        survey.nearest(hit[0],hit[1],28,open));
      return place && {hit,place};
    },
    sees:place => survey.sees(place),
    /** Keep the last picture on top and let it fade. */
    dissolve() {
      render(chapter);
      veil.width = canvas.width; veil.height = canvas.height;
      veil.getContext('2d').drawImage(canvas,0,0);
      veil.animate([{opacity:1},{opacity:0}],{duration:700,easing:'ease-in-out'});
    }
  };
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  function stage(part, panoramas, free=false) {
    ground.visible=free;
    wrap(panoramas);
    for (const obj of objects) {
      const group = obj.userData.group;
      obj.visible = group === 7 ? panoramas.includes(obj.name) :
        free || !skip[part].includes(group) && (!obj.isReflector || part === 3);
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
  const focus = new T.Vector3(), centre = new T.Vector3();
  let freeView = false, lastShot = 0;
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
    const free = interactive && manual.active;
    // Hold the view and time of day across cuts. Water, officials and the
    // soundtrack keep running on the real frame, including across the loop.
    if (!free && interactive) lastShot=cuts.findLastIndex(cut=>frame>=cut);
    const shot=interactive ? lastShot : 0;
    const part=shot===0 ? 0 : shot<4 ? 1 : shot<6 ? 2 : 3;
    const changed=shot!==chapter || free!==freeView;
    if (changed) {
      chapter=shot;
      freeView=free;
      if (!free) camera.near=nearByShot[shot];
      stage(part,frames[cuts[shot]][2],free);
      previous=-1;
    }
    let moving=false;
    if (free) {
      moving=manual.update(dt);
      const {x,y,z}=camera.position;
      // The closer the near plane, the coarser the depth of a distant facade. Keep it just
      // short of whatever stands beside the visitor, who never comes within .27 m of it.
      camera.near=manual.share ? T.MathUtils.clamp((z-30)*.2,.17,.8) : T.MathUtils.clamp(floor.room(x,y)*.55,.17,.8);
      if (moving) surveyed=false;
      const target=manual.mark;
      mark.visible=Boolean(target);
      if (target) {
        mark.position.fromArray(target.place);
        mark.scale.setScalar(1.5*target.size);
      }
      const hall=indoors(camera.position);
      light(shot,1,manual.centre(centre),hall,REACH+60*manual.share);
      reflect(shot,hall);
      // Match the zenith of the cylindrical landscape shader.
      if (shot>=8) scene.background.setRGB(.275,.31,.409);
      else scene.background.setRGB(.224,.404,.647);
      if (changed || moving && manual.share || centre.distanceToSquared(focus)>1) {
        focus.copy(centre);
        renderer.shadowMap.needsUpdate=true;
      }
    } else {
      mark.visible=false;
      if (changed) {
        light(shot,part);
        reflect(shot);
      }
      // Interpolate within shots only, never fly through a wall across a cut.
      const [transform,lens]=frames[frame];
      const next=frames[frame+1];
      const mix=next && !cuts.includes(frame+1) ? t*fps-frame : 0;
      matrix.fromArray(transform).decompose(camera.position,camera.quaternion,scale);
      let focal=lens;
      if (mix) {
        matrix.fromArray(next[0]).decompose(pos,q,scale);
        camera.position.lerp(pos,mix);
        camera.quaternion.slerp(q,mix);
        focal+=(next[1]-focal)*mix;
      }
      camera.zoom=1;
      camera.fov=T.MathUtils.radToDeg(2*Math.atan(10.125/focal*Math.min(1.45,Math.max(1,1.45/camera.aspect))));
    }
    if (interactive) listen(camera.position);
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
  const manual = explore(canvas,clock,camera,floor,redraw,sight);
  for (const event of ['play','pause','seeked','seeking']) clock.addEventListener(event,redraw);
  window.addEventListener('resize',size);
  document.addEventListener('visibilitychange',()=> {
    if (document.hidden) { cancelAnimationFrame(pending); pending = 0; }
    else redraw();
  });
  size();
}
