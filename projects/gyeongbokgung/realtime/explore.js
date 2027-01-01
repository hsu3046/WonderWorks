// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import {MathUtils, Vector3} from 'three';
import {announce, stretch} from '../../shared/runtime/walk-keys.js';

const EYE = 1.6, WALK = 3.6, FAST = 7.5;
// From high above, come down on the royal path before the gate or on the bridge to the pavilion.
const ARRIVALS = [[0,-108],[-74,105]];
const controls = new Set(['KeyW','KeyA','KeyS','KeyD',
  'ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);

// The camera takes a copy of the last visible pose. Playback, including the
// automatic loop seek, is independent of this pose until an explicit return.
// Looking around keeps the camera where the tour left it, which may be high in the
// air. The first step brings the visitor down to the nearest floor.
export function explore(canvas, clock, camera, ground, redraw) {
  const keys = new Set(), taps = new Set(), pointers = new Map();
  const position = new Vector3(), forward = new Vector3();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // Where the eyes come down, and how far along they are.
  let landing = null, onFoot = false;
  let vx = 0, vy = 0, stride = 0, weight = 0;
  let active = false, started = false, fast = false, dragged = false, revealOnly = false;
  let yaw = 0, pitch = 0, zoom = 1, fov = 45;
  const back = document.createElement('button');
  back.id = 'palace-return';
  const lang = document.querySelector('#ww-signature')?.lang || document.documentElement.lang;
  back.textContent = ({ko:'투어로 복귀',ja:'ツアーに戻る'})[lang] || 'Return to tour';
  back.hidden = true;
  back.onclick = reset;
  canvas.after(back);

  function stopInput() {
    pointers.clear();
    keys.clear();
    taps.clear();
  }
  function reset() {
    stopInput();
    active = onFoot = false;
    landing = null;
    vx = vy = weight = 0;
    back.hidden = true;
    delete canvas.dataset.exploring;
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
      back.hidden = false;
      canvas.dataset.exploring = 'true';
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
    zoom = MathUtils.clamp(zoom*factor,Math.max(.35,fov/100),5);
  }
  function stepDown() {
    if (onFoot || landing) return;
    const away = ([x,y]) => Math.hypot(x-position.x,y-position.y);
    const high = position.z-ground.height(position.x,position.y) > 10;
    const goal = high ? ARRIVALS.toSorted((a,b)=>away(a)-away(b))[0] : [position.x,position.y];
    const [x,y] = ground.nearest(...(away(goal)<45 ? goal : [position.x,position.y]));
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
  // Across and ahead in metres, always level.
  function move(across,ahead) {
    if (!onFoot) return stepDown();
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
      revealOnly = e.pointerType!=='mouse' && (document.querySelector('#ww-player.idle') ||
        document.documentElement.classList.contains('ww-full-idle'));
    } else dragged = true;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,travel:e.button===2});
  });
  canvas.addEventListener('pointermove',e=>{
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx=e.clientX-p.x, dy=e.clientY-p.y;
    if (!dragged && Math.hypot(dx,dy)<5) return;
    dragged = true;
    const before = pointers.size===2 ? distance() : 0;
    p.x=e.clientX; p.y=e.clientY;
    takeOver();
    const span = Math.min(canvas.clientHeight,canvas.clientWidth);
    if (before || p.travel) {
      // Two-finger centre motion translates, finger separation changes zoom.
      const gain = (fast ? 28 : 14) / (span*pointers.size);
      move(dx*gain,-dy*gain);
      if (before) magnify(distance()/before);
    } else rotate(dx*1.2/(span*zoom),dy*1.2/(span*zoom));
  });
  canvas.addEventListener('pointerup',e=>{
    if (!pointers.delete(e.pointerId) || dragged || revealOnly) return;
    document.querySelector('#ww-player')?.shadowRoot.querySelector('.toggle').click();
  });
  canvas.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId));
  canvas.addEventListener('pointercancel',stopInput);
  canvas.addEventListener('wheel',e=>{
    if (!started || e.ctrlKey) return;
    e.preventDefault();
    magnify(Math.exp(-MathUtils.clamp(e.deltaY*(e.deltaMode?16:1),-140,140)*.0018));
  },{passive:false});
  window.addEventListener('keydown',e=>{
    if (!started || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') ||
        e.composedPath()[0].matches?.('input:not([type=range]),textarea,[contenteditable]')) return;
    if (e.code==='KeyR') return reset();
    if (e.code.startsWith('Shift') && !e.repeat) {
      fast=!fast;
      const speed = {ko:['걷기','빠른 걸음'],ja:['歩く','早歩き']}[lang] || ['Walk','Fast walk'];
      return announce(speed[Number(fast)]);
    }
    if (e.code==='Equal'||e.code==='Minus') return magnify(e.code==='Equal'?1.12:1/1.12);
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
  clock.addEventListener('ww-return',reset);
  return {
    get active(){return active},
    update(dt) {
      // A quick tap can start and end between two rendered frames.
      const down=code=>keys.has(code)||taps.has(code);
      const axis=(a,b)=>Number(down(a))-Number(down(b));
      rotate(axis('ArrowLeft','ArrowRight')*1.4*dt/zoom,axis('ArrowUp','ArrowDown')*dt/zoom);
      let across=axis('KeyD','KeyA'), ahead=axis('KeyW','KeyS');
      taps.clear();
      const pressed=Math.hypot(across,ahead);
      if (pressed) stepDown();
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
