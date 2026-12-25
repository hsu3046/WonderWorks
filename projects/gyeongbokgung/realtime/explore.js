// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import {MathUtils, Vector3, Quaternion} from 'three';
import {announce} from '../../shared/runtime/walk-keys.js';

const up = new Vector3(0,0,1);
const ranges = [18,18,10,7,4,2,6,3,17,8];
// Usable world bearings (clockwise from north) inside both horizon.py layers.
// Leave room for parallax over each camera path and its WASD radius. The two
// interior shots are enclosed and the ceiling camera must be free to look up.
const horizons = [
  [-45,44], [-46,49], [-47,56], [-52,56], null, null,
  [-58,74], [-141,-36], [-10,84], [-108,-4]
].map(pair => pair?.map(MathUtils.degToRad));
const clamp = MathUtils.clamp;

// WASD moves and the arrows look around, as a drag does. Shift turns the faster pace on and off.
// Offsets are relative to the current shot. Seeking or resuming returns to the tour.
export function explore(canvas, clock, redraw) {
  const keys = new Set(), pointers = new Map();
  const offset = new Vector3(), right = new Vector3(), forward = new Vector3();
  const turn = new Quaternion(), look = new Quaternion();
  let yaw = 0, pitch = 0, zoom = 1, dragged = false, revealOnly = false, started = false, fast = false;
  function stopInput() {
    pointers.clear();
    keys.clear();
  }
  function reset() {
    stopInput();
    yaw = pitch = 0;
    zoom = 1;
    offset.set(0,0,0);
    delete canvas.dataset.exploring;
    redraw();
  }
  function takeOver() {
    if (!clock.paused) clock.pause();
    canvas.dataset.exploring = 'true';
    redraw();
  }
  function rotate(x,y) {
    yaw = clamp(yaw + x, -1.15, 1.15);
    pitch = clamp(pitch + y, -.78, .78);
  }
  function magnify(factor) {
    zoom = clamp(zoom * factor, .84, 4);
    takeOver();
  }
  const distance = () => {
    const [a,b] = pointers.values();
    return Math.max(1, Math.hypot(a.x-b.x,a.y-b.y));
  };
  canvas.addEventListener('pointerdown', e => {
    if (!started || e.button !== 0 || pointers.size >= 2) return;
    if (!pointers.size) {
      dragged = false;
      revealOnly = e.pointerType !== 'mouse' && (document.querySelector('#ww-player.idle') ||
        document.documentElement.classList.contains('ww-full-idle'));
    } else dragged = true;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, {x:e.clientX,y:e.clientY});
  });
  canvas.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!dragged && Math.hypot(dx,dy) < 5) return;
    dragged = true;
    const before = pointers.size === 2 ? distance() : 0;
    p.x = e.clientX; p.y = e.clientY;
    if (before) return magnify(distance()/before);
    const gain = 1.2 / (Math.min(canvas.clientHeight, canvas.clientWidth) * zoom);
    rotate(dx * gain, dy * gain);
    takeOver();
  });
  canvas.addEventListener('pointerup', e => {
    if (!pointers.delete(e.pointerId) || dragged || revealOnly) return;
    document.querySelector('#ww-player')?.shadowRoot.querySelector('.toggle').click();
  });
  canvas.addEventListener('lostpointercapture', e => pointers.delete(e.pointerId));
  canvas.addEventListener('pointercancel', stopInput);
  canvas.addEventListener('wheel', e => {
    if (!started || e.ctrlKey) return;
    e.preventDefault();
    magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode ? 16 : 1), -140,140)*.0018));
  }, {passive:false});
  window.addEventListener('keydown', e => {
    if (!started || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') ||
      e.composedPath()[0].matches?.('input,textarea')) return;
    if (e.code === 'KeyR') return reset();
    if (e.code.startsWith('Shift') && !e.repeat) {
      fast = !fast;
      return announce(fast ? 'Fast walk on' : 'Fast walk off');
    }
    if (e.code === 'Equal' || e.code === 'Minus') return magnify(e.code === 'Equal' ? 1.12 : 1/1.12);
    if (!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) return;
    e.preventDefault();
    keys.add(e.code);
    takeOver();
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', stopInput);
  document.addEventListener('visibilitychange', stopInput);
  document.addEventListener('focusin', e => { if (e.target.closest('dialog')) stopInput(); });
  clock.addEventListener('play', () => { started = true; reset(); });
  clock.addEventListener('seeking', reset);
  return (camera, chapter, dt, interactive) => {
    const active = interactive && !!canvas.dataset.exploring;
    const axis = (a,b) => Number(keys.has(a))-Number(keys.has(b));
    if (active) rotate(axis('ArrowLeft','ArrowRight')*1.4*dt/zoom, axis('ArrowUp','ArrowDown')*dt/zoom);
    let pan = active ? yaw : 0, tilt = active ? pitch : 0;
    camera.zoom = active ? zoom : 1;
    if (horizons[chapter]) {
      const [west,east] = horizons[chapter];
      camera.getWorldDirection(forward);
      const bearing = Math.atan2(forward.x,forward.y);
      const elevation = Math.asin(forward.z);
      // At a tilt, the outermost rays are the corners nearest the zenith
      // or nadir. Fit those corners even on ultrawide screens and on resize.
      const slope = Math.tan(MathUtils.degToRad(camera.fov)/2);
      const span = Math.min(bearing-west,east-bearing);
      const minZoom = slope*(camera.aspect/Math.tan(span)+Math.abs(Math.sin(elevation)))/Math.cos(elevation);
      const fit = Math.max(1,minZoom);
      camera.zoom = Math.max(camera.zoom*fit,minZoom);
      if (active) zoom = camera.zoom/fit;
      const v = slope/camera.zoom, h = v*camera.aspect;
      const halfHeight = Math.atan(v);
      const maxTilt = Math.acos(clamp(h/Math.tan((east-west)/2)/Math.hypot(1,v),0,1))-halfHeight;
      // Avoid tilting completely past the textured sky into its flat cap.
      const ceiling = Math.min(maxTilt,.86-halfHeight,.27+halfHeight);
      // The pond mirrors the sky. A steep downward view can see over the
      // panorama in the reflection even when every direct ray hits water.
      const floor = Math.max(-maxTilt,halfHeight-(chapter >= 6 ? .86 : 1.35));
      const angle = clamp(elevation+tilt,floor,ceiling);
      tilt = angle-elevation;
      const edge = Math.atan2(h,Math.cos(angle)-v*Math.abs(Math.sin(angle)));
      pan = clamp(pan,bearing-east+edge,bearing-west-edge);
    }
    if (!active) return false;
    // Keep the stored gesture at the boundary so reversing reacts immediately.
    yaw = pan;
    pitch = tilt;
    camera.quaternion.premultiply(turn.setFromAxisAngle(up,yaw));
    camera.quaternion.multiply(look.setFromAxisAngle(right.set(1,0,0),pitch));
    const range = ranges[chapter];
    right.applyQuaternion(camera.quaternion);
    forward.crossVectors(up,right);
    const pace = range*(fast ? 2.2 : 1.1)*dt;
    offset.addScaledVector(right,axis('KeyD','KeyA')*pace)
      .addScaledVector(forward,axis('KeyW','KeyS')*pace).clampLength(0,range);
    camera.position.add(offset);
    return keys.size > 0;
  };
}
