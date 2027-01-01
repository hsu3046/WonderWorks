// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import {MathUtils, Vector3} from 'three';
import {announce, stretch} from '../../shared/runtime/walk-keys.js';

const EYE = 1.6, WALK = 2.6, FAST = 5.5;
// From above: how far away the camera stands, how steeply it looks down, and the part of the palace it covers.
const RANGE = 104, NEAR = 36, FAR = 165, TILT = 1.02, WEST = -142, EAST = 48, SOUTH = -118, NORTH = 138;
const controls = new Set(['KeyW','KeyA','KeyS','KeyD',
  'ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);

// The camera takes a copy of the last visible pose. Playback, including the
// automatic loop seek, is independent of this pose until an explicit return.
// Leaving the tour, by the pause button or by any gesture, brings the visitor down
// to the nearest floor that leads somewhere. ww-bird lifts the camera above the palace, and a
// click on the ground there brings it down to that place. The gallery's play button ends the walk with ww-return.
export function explore(canvas, clock, camera, ground, redraw, sight) {
  const keys = new Set(), taps = new Set(), pointers = new Map();
  const position = new Vector3(), forward = new Vector3();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // Where the eyes come down, and how far along they are.
  let landing = null, onFoot = false;
  // The camera above the palace, where it is going, and the flight between there and the ground.
  let bird = null, goal = null, flight = null, home = null, hover = null, spot = null, moved = true;
  let vx = 0, vy = 0, stride = 0, weight = 0;
  let active = false, started = false, fast = false, dragged = false, revealOnly = false;
  let yaw = 0, pitch = 0, zoom = 1, fov = 45;
  const lang = document.querySelector('#ww-signature')?.lang || document.documentElement.lang;

  function stopInput() {
    pointers.clear();
    keys.clear();
    taps.clear();
  }
  function reset() {
    stopInput();
    active = onFoot = false;
    landing = bird = goal = flight = hover = spot = null;
    vx = vy = weight = 0;
    delete canvas.dataset.exploring;
    canvas.style.cursor = '';
    redraw();
  }
  function takeOver() {
    if (!active) {
      position.copy(camera.position);
      camera.getWorldDirection(forward);
      yaw = Math.atan2(-forward.x,forward.y);
      pitch = Math.asin(MathUtils.clamp(forward.z,-1,1));
      zoom = 1;
      fov = camera.getEffectiveFOV();
      active = true;
      canvas.dataset.exploring = 'true';
      stepDown();
      clock.dispatchEvent(new Event('ww-explore'));
    }
    redraw();
  }
  function rotate(dx,dy) {
    yaw += dx;
    // Stop just short of the poles to keep a stable upright horizon.
    pitch = MathUtils.clamp(pitch+dy,-Math.PI/2+.001,Math.PI/2-.001);
  }
  function magnify(factor) {
    takeOver();
    if (bird) {
      if (!flight) goal.range = MathUtils.clamp(goal.range/factor,NEAR,FAR);
      return;
    }
    zoom = MathUtils.clamp(zoom*factor,Math.max(.35,fov/100),5);
  }
  function stepDown() {
    const [x,y] = ground.arrive(...position);
    const to = new Vector3(x,y,ground.height(x,y)+EYE);
    const metres = position.distanceTo(to);
    landing = {from:position.clone(),to,t:0,seconds:Math.min(1.9,.35+metres*.06),
      // A view from above would end up facing the ground.
      pitch,level:MathUtils.clamp(pitch,-.12,.2),fov,
      // The tour uses long lenses. Walking needs to see what is beside the path.
      wide:Math.max(fov,camera.aspect<1 ? 66 : 54)};
  }
  function land(dt) {
    landing.t = Math.min(1,landing.t+dt/landing.seconds);
    const k = MathUtils.smootherstep(landing.t,0,1);
    position.lerpVectors(landing.from,landing.to,k);
    fov = MathUtils.lerp(landing.fov,landing.wide,k);
    const before = landing.now ?? landing.pitch;
    landing.now = MathUtils.lerp(landing.pitch,landing.level,k);
    rotate(0,landing.now-before);
    if (landing.t===1) { landing = null; onFoot = true; }
  }
  function station() {
    const level = bird.range*Math.cos(bird.tilt);
    return new Vector3(bird.x+Math.sin(yaw)*level,bird.y-Math.cos(yaw)*level,1+bird.range*Math.sin(bird.tilt));
  }
  function show(mode) {
    canvas.dataset.exploring = mode;
    canvas.style.cursor = mode==='bird' ? 'pointer' : '';
    clock.dispatchEvent(new Event('ww-view'));
    redraw();
  }
  /** Leave the ground, looking the same way. */
  function rise() {
    if (!active || bird) return;
    stopInput();
    if (landing) ({wide:fov} = landing);
    // Return to the floor, even if the last landing is not over yet.
    const at = landing?.to ?? position;
    home = {at:at.clone(),yaw};
    landing = null;
    onFoot = false;
    vx = vy = weight = 0;
    // Show more of what lies ahead than of what is behind.
    bird = {x:MathUtils.clamp(at.x-Math.sin(yaw)*22,WEST,EAST),y:MathUtils.clamp(at.y+Math.cos(yaw)*22,SOUTH,NORTH),range:RANGE,tilt:TILT};
    goal = {...bird};
    const to = station();
    const clear = sight.from(to,-bird.tilt,yaw,fov,position);
    flight = {up:true,low:position.clone(),high:to,t:0,seconds:2.9,pitch,zoom,yaw,turn:0};
    // A roof is in the way, or the visitor prefers less motion: dissolve to the view above.
    if (!clear || still.matches) { sight.dissolve(); flight.t = 1; }
    show('bird');
    announce({ko:'가고 싶은 곳을 누르세요',ja:'行きたい場所を選んでください'}[lang] || 'Pick a place to walk');
  }
  /** Come down to a place on the ground, facing `heading`. */
  function dive(x,y,heading,clear) {
    stopInput();
    hover = null;
    const turn = MathUtils.euclideanModulo(heading-yaw+Math.PI,Math.PI*2)-Math.PI;
    flight = {up:false,low:new Vector3(x,y,ground.height(x,y)+EYE),high:station(),t:0,seconds:2.7,pitch:0,zoom:1,yaw,turn};
    if (!clear || still.matches) { sight.dissolve(); flight.t = 1; }
    redraw();
  }
  function fly(dt) {
    flight.t = Math.min(1,flight.t+dt/flight.seconds);
    const k = MathUtils.smootherstep(flight.t,0,1), e = flight.up ? k : 1-k;
    // Near the ground every metre counts. Higher up the camera covers more of them in the same time.
    const way = flight.low.distanceTo(flight.high);
    position.lerpVectors(flight.low,flight.high,7*(Math.pow(1+way/7,e)-1)/way);
    pitch = MathUtils.lerp(flight.pitch,-bird.tilt,e);
    zoom = MathUtils.lerp(flight.zoom,1,e);
    yaw = flight.yaw+flight.turn*k;
    flight.share = e;
    if (flight.t<1) return;
    const {up} = flight;
    flight = null;
    moved = true;
    if (up) return;
    bird = goal = spot = null;
    onFoot = true;
    show('true');
  }
  function soar(dt,across,ahead) {
    const c = Math.cos(yaw), s = Math.sin(yaw), metres = bird.range*.62*(fast?1.8:1)*dt;
    drift((across*c-ahead*s)*metres,(across*s+ahead*c)*metres);
    const ease = 1-Math.exp(-9*dt);
    moved = false;
    for (const key in bird) {
      const step = goal[key]-bird[key];
      if (Math.abs(step)<.002) bird[key] = goal[key];
      else { bird[key] += step*ease; moved = true; }
    }
    pitch = -bird.tilt;
    moved ||= !position.equals(station());
    position.copy(station());
  }
  function drift(dx,dy) {
    goal.x = MathUtils.clamp(goal.x+dx,WEST,EAST);
    goal.y = MathUtils.clamp(goal.y+dy,SOUTH,NORTH);
  }
  /** Drag the ground itself, so that it stays under the finger. */
  function pull(dx,dy) {
    const metres = 2*bird.range*Math.tan(MathUtils.degToRad(fov/2))/canvas.clientHeight;
    const c = Math.cos(yaw), s = Math.sin(yaw), across = -dx*metres, ahead = dy*metres/Math.sin(bird.tilt);
    drift(across*c-ahead*s,across*s+ahead*c);
  }
  function incline(d) { goal.tilt = MathUtils.clamp(goal.tilt+d,.78,1.45); }
  const place = e => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX-r.left)/r.width,1-(e.clientY-r.top)/r.height];
  };
  // Across and ahead in metres, always level.
  function move(across,ahead) {
    if (!onFoot) return;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    [position.x,position.y] = ground.walk(position.x,position.y,across*c-ahead*s,across*s+ahead*c);
  }
  function distance() {
    const [a,b] = pointers.values();
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    if (!started || ![0,2].includes(e.button) || pointers.size>=2) return;
    if (!pointers.size) {
      dragged = e.button===2;
      revealOnly = e.pointerType!=='mouse' && document.documentElement.classList.contains('ww-full-idle');
    } else dragged = true;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,travel:e.button===2});
  });
  canvas.addEventListener('pointermove',e=>{
    const p = pointers.get(e.pointerId);
    if (!p) {
      if (bird && e.pointerType==='mouse') { hover = place(e); redraw(); }
      return;
    }
    const dx=e.clientX-p.x, dy=e.clientY-p.y;
    if (!dragged && Math.hypot(dx,dy)<5) return;
    dragged = true;
    const before = pointers.size===2 ? distance() : 0;
    p.x=e.clientX; p.y=e.clientY;
    takeOver();
    const span = Math.min(canvas.clientHeight,canvas.clientWidth);
    if (bird) {
      if (flight) return;
      spot = hover = null;
      if (p.travel) { yaw += dx*2.4/span; incline(-dy*1.6/span); }
      else pull(dx/pointers.size,dy/pointers.size);
      if (before) magnify(distance()/before);
    } else if (before || p.travel) {
      // Two-finger centre motion translates, finger separation changes zoom.
      const gain = (fast ? 20 : 10) / (span*pointers.size);
      move(dx*gain,-dy*gain);
      if (before) magnify(distance()/before);
    } else rotate(dx*1.2/(span*zoom),dy*1.2/(span*zoom));
  });
  canvas.addEventListener('pointerup',e=>{
    if (!pointers.delete(e.pointerId) || dragged || revealOnly) return;
    if (bird) {
      if (flight) return;
      const found = sight.find(...place(e),moved);
      if (!found) return announce({ko:'여기에는 내려설 수 없습니다',ja:'ここには降りられません'}[lang] || 'There is no way down here');
      spot = found.place;
      const [x,y] = spot, dx = found.hit[0]-x, dy = found.hit[1]-y;
      // After a click on a building, come down in front of it and face it.
      return dive(x,y,Math.hypot(dx,dy)>1.5 ? Math.atan2(-dx,dy) : yaw,true);
    }
    // A tap leaves the tour. Once on foot it does nothing, so that a stray one cannot end the walk.
    takeOver();
  });
  canvas.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId));
  canvas.addEventListener('pointercancel',stopInput);
  canvas.addEventListener('pointerleave',()=>{hover = null; redraw()});
  canvas.addEventListener('wheel',e=>{
    if (!started || e.ctrlKey) return;
    e.preventDefault();
    magnify(Math.exp(-MathUtils.clamp(e.deltaY*(e.deltaMode?16:1),-140,140)*.0018));
  },{passive:false});
  window.addEventListener('keydown',e=>{
    if (!started || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') ||
        e.composedPath()[0].matches?.('input:not([type=range]),textarea,[contenteditable]')) return;
    if (e.code.startsWith('Shift') && !e.repeat) {
      fast=!fast;
      const speed = {ko:['걷기','빠른 걸음'],ja:['歩く','早歩き']}[lang] || ['Walk','Fast walk'];
      return announce(speed[Number(fast)]);
    }
    if (e.code==='Equal'||e.code==='Minus') return magnify(e.code==='Equal'?1.12:1/1.12);
    if (active && (e.code==='KeyV' || e.code==='Escape' && bird)) return e.repeat || turnAround();
    if (!controls.has(e.code)) return;
    e.preventDefault();
    if (!keys.has(e.code)) taps.add(e.code);
    keys.add(e.code);
    takeOver();
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',stopInput);
  document.addEventListener('visibilitychange',stopInput);
  document.addEventListener('focusin',e=>{if(e.target.closest('dialog'))stopInput()});
  clock.addEventListener('play',()=>{started=true});
  // The same button goes up, and back down to where the visitor left the ground.
  function turnAround() {
    if (!bird) return rise();
    if (flight) {
      // Turn back half way, along the same line.
      if (flight.up) flight.low.copy(home.at);
      flight.yaw += flight.turn;
      flight.turn *= -1;
      flight.up = !flight.up;
      flight.t = 1-flight.t;
      return;
    }
    sight.find(0,0,moved);
    dive(home.at.x,home.at.y,home.yaw,sight.sees(home.at));
  }
  clock.addEventListener('ww-walk',takeOver);
  clock.addEventListener('ww-bird',turnAround);
  clock.addEventListener('ww-return',reset);
  return {
    get active(){return active},
    /** How far above the walk the camera is, from 0 to 1. */
    get share(){return !bird ? 0 : flight ? flight.share ?? 0 : 1},
    /** What the light and the shadows follow. */
    centre(to) {
      if (!bird) return to.copy(position);
      return to.set(bird.x,bird.y,1).lerp(flight?.low ?? to,1-this.share);
    },
    /** Where a click would bring the visitor, and how large to draw the mark. */
    get mark(){return bird && spot && {place:spot,size:position.z/RANGE}},
    update(dt) {
      // A quick tap can start and end between two rendered frames.
      const down=code=>keys.has(code)||taps.has(code);
      const axis=(a,b)=>Number(down(a))-Number(down(b));
      const turn=axis('ArrowLeft','ArrowRight'), nodding=axis('ArrowUp','ArrowDown');
      let across=axis('KeyD','KeyA'), ahead=axis('KeyW','KeyS');
      taps.clear();
      const pressed=Math.hypot(across,ahead);
      if (bird) {
        if (flight) fly(dt);
        else {
          yaw+=turn*1.1*dt;
          incline(-nodding*.7*dt);
          soar(dt,pressed ? across/pressed : 0,pressed ? ahead/pressed : 0);
          if (moved) spot=null;
          else if (hover) spot=sight.find(...hover,false)?.place ?? null;
          else if (!pointers.size) spot=null;
        }
        camera.position.copy(position);
        camera.rotation.set(Math.PI/2+pitch,0,yaw,'ZXY');
        camera.fov=fov;
        camera.zoom=zoom;
        return Boolean(flight) || moved || keys.size>0;
      }
      rotate(turn*1.4*dt/zoom,nodding*dt/zoom);
      if (landing) {
        land(dt);
        across=ahead=0;
      }
      // Gather speed over the first step and lose it over the last.
      const pace=pressed ? (fast?FAST:WALK)/pressed : 0, ease=1-Math.exp(-9*dt);
      vx+=(across*pace-vx)*ease;
      vy+=(ahead*pace-vy)*ease;
      if (Math.hypot(vx,vy)<.02) vx=vy=0;
      const {x,y}=position;
      if (onFoot) {
        if (vx||vy) move(vx*dt,vy*dt);
        // Knees take the edge off each stair.
        const floor=ground.height(position.x,position.y)+EYE;
        position.z+=(floor-position.z)*(1-Math.exp(-11*dt));
        if (Math.abs(floor-position.z)<.001) position.z=floor;
      }
      // Steps follow the ground that was covered, so a visitor against a wall stands still.
      const speed=onFoot && dt ? Math.hypot(position.x-x,position.y-y)/dt : 0;
      stride+=speed*dt/(.74*stretch(speed));
      weight+=(MathUtils.smoothstep(speed,.2,1.6)-weight)*(1-Math.exp(-8*dt));
      if (weight<.002) weight=0;
      const sway=still.matches ? 0 : weight*(fast?1.25:1), step=stride*Math.PI;
      // The head rises over each foot and leans towards it: two rises to one sway.
      const side=Math.sin(step)*.017*sway;
      camera.position.set(position.x+Math.cos(yaw)*side,position.y+Math.sin(yaw)*side,
        position.z-Math.cos(2*step)*.022*sway);
      const nod=Math.sin(2*step)*.0022*sway, lean=-Math.sin(step)*.0032*sway;
      camera.rotation.set(Math.PI/2+pitch+nod,0,yaw,'ZXY');
      camera.rotateZ(lean);
      camera.fov=fov;
      camera.zoom=zoom;
      return keys.size>0 || Boolean(landing || vx || vy || weight) ||
        onFoot && position.z!==ground.height(position.x,position.y)+EYE;
    }
  };
}
