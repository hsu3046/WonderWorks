// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import {MathUtils, Vector3} from 'three';
import {announce} from '../../shared/runtime/walk-keys.js';

const up = new Vector3(0,0,1);
const controls = new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE',
  'ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);

// The camera takes a copy of the last visible pose. Playback, including the
// automatic loop seek, is independent of this pose until an explicit return.
export function explore(canvas, clock, camera, redraw) {
  const keys = new Set(), taps = new Set(), pointers = new Map();
  const position = new Vector3(), right = new Vector3(), forward = new Vector3();
  const delta = new Vector3();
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
    active = false;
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
  function move(across,ahead,vertical) {
    right.set(Math.cos(yaw),Math.sin(yaw),0);
    forward.crossVectors(up,right).multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch));
    position.addScaledVector(right,across).addScaledVector(forward,ahead);
    position.z = Math.max(.16,position.z+vertical);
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
      const gain = (fast ? 48 : 16) / (span*pointers.size);
      move(dx*gain,-dy*gain,0);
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
      const speed = {ko:['기본 속도','빠른 이동'],ja:['通常速度','高速移動']}[lang] || ['Normal speed','Fast travel'];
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
      delta.set(axis('KeyD','KeyA'),axis('KeyW','KeyS'),axis('KeyE','KeyQ')).normalize();
      taps.clear();
      delta.multiplyScalar((fast?26:6)*dt);
      move(delta.x,delta.y,delta.z);
      camera.position.copy(position);
      camera.rotation.set(Math.PI/2+pitch,0,yaw,'ZXY');
      camera.fov=fov;
      camera.zoom=zoom;
      return keys.size>0;
    }
  };
}
