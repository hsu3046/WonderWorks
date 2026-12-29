// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {MathUtils, Vector3, type PerspectiveCamera} from 'three';

/** Translation is a world-space offset from the moving subject. A drag
 * grabs the scene, while the keys move the camera along its right/up axes. */
export class ViewPan {
  readonly offset = new Vector3();
  private readonly delta = new Vector3();
  private readonly keys = new Set<string>();
  private quietTime = 0;

  get manual() {
    return this.quietTime > 0 || this.keys.size > 0;
  }

  hold() {
    this.quietTime = 3;
  }

  reset() {
    this.release();
    this.offset.set(0, 0, 0);
    this.quietTime = 0;
  }

  release(key?: string) {
    if (key) this.keys.delete(key);
    else this.keys.clear();
  }

  press(key: string, camera: PerspectiveCamera, distance: number) {
    if (this.keys.has(key)) return;
    this.keys.add(key);
    // A quick tap can start and finish between two animation frames.
    this.keyboard(0.038, camera, distance);
  }

  update(dt: number, camera: PerspectiveCamera, distance: number) {
    this.quietTime = Math.max(0, this.quietTime - dt);
    if (this.keys.size) this.keyboard(dt, camera, distance);
  }

  drag(dx: number, dy: number, height: number, camera: PerspectiveCamera, distance: number) {
    this.translate(-dx / height, dy / height, camera, distance);
  }

  private keyboard(dt: number, camera: PerspectiveCamera, distance: number) {
    const x = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'));
    const y = Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS'));
    const step = (0.62 * dt * Math.min(1, camera.aspect)) / Math.max(1, Math.hypot(x, y));
    this.translate(x * step, y * step, camera, distance);
  }

  private translate(x: number, y: number, camera: PerspectiveCamera, distance: number) {
    this.hold();
    const span = 2 * distance * Math.tan(MathUtils.degToRad(camera.fov) * 0.5);
    this.delta.set(x, y, 0).multiplyScalar(span).applyQuaternion(camera.quaternion);
    this.offset.add(this.delta).clampLength(0, 3.6);
    this.offset.y = MathUtils.clamp(this.offset.y, -1.94, 2.65);
  }
}
