// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { PerspectiveCamera, Vector3 } from 'three';

export function navigation(canvas: HTMLCanvasElement, camera: PerspectiveCamera, takeControl: () => void) {
  const keys = new Set<string>();
  const move = new Vector3();
  const blocked = () => !!document.querySelector('dialog[open], #ww-guide[open]');
  let pan: { id: number; x: number; y: number } | undefined;
  let radius = 4;
  window.addEventListener('keydown', e => {
    if (blocked() || e.metaKey || e.ctrlKey || e.altKey ||
        (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable=true]'))) return;
    if (!/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Home)$/.test(e.code)) return;
    e.preventDefault();
    takeControl();
    if (e.code === 'Home') {
      keys.clear();
      camera.position.set(0, 0, radius = 4);
      camera.quaternion.identity();
    } else keys.add(e.code);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  function release() {
    keys.clear();
    pan = undefined;
    canvas.classList.remove('is-panning');
  }
  window.addEventListener('blur', release);
  document.addEventListener('study-visibility', release);
  document.addEventListener('visibilitychange', release);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 2) return;
    takeControl();
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('is-panning');
    pan = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointermove', e => {
    if (pan?.id !== e.pointerId) return;
    const scale = 2 * radius * Math.tan(camera.getEffectiveFOV() * Math.PI / 360) / canvas.clientHeight;
    camera.translateX((pan.x - e.clientX) * scale);
    camera.translateY((e.clientY - pan.y) * scale);
    pan.x = e.clientX;
    pan.y = e.clientY;
  });
  for (const event of ['pointercancel', 'lostpointercapture', 'pointerup'] as const)
    canvas.addEventListener(event, e => {
      if (pan?.id !== e.pointerId) return;
      pan = undefined;
      canvas.classList.remove('is-panning');
    });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    takeControl();
    const next = Math.max(.3, Math.min(12, radius * Math.exp(e.deltaY * .001)));
    camera.translateZ(next - radius);
    radius = next;
  }, { passive: false });
  const axis = (plus: string, minus: string) => Number(keys.has(plus)) - Number(keys.has(minus));
  return {
    setRadius(distance: number) { radius = distance; },
    orbit(dx: number, dy: number) {
      camera.translateZ(-radius);
      camera.rotateY(-dx * .004);
      camera.rotateX(-dy * .004);
      camera.translateZ(radius);
    },
    update(dt: number) {
      if (!keys.size) return;
      if (blocked()) return release();
      camera.rotateY(axis('ArrowLeft', 'ArrowRight') * dt * 1.45);
      camera.rotateX(axis('ArrowUp', 'ArrowDown') * dt * 1.45);
      move.set(axis('KeyD', 'KeyA'), 0, axis('KeyS', 'KeyW')).normalize();
      camera.position.addScaledVector(move.applyQuaternion(camera.quaternion), dt * 1.65);
    },
  };
}
