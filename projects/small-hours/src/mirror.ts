// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What still water mirrors: the scene once more, seen from below its surface.
import * as T from 'three';

export class Mirror {
  readonly target = new T.WebGLRenderTarget(16, 16, {type: T.HalfFloatType});
  /** From a place on the water to its place in the picture. */
  readonly matrix = new T.Matrix4();
  private readonly eye = new T.PerspectiveCamera();
  private readonly seen = new T.Matrix4();
  constructor(private readonly renderer: T.WebGLRenderer, private readonly share: number, private readonly level: number) {}
  /** Draw it. Call before the picture itself. */
  reflect(scene: T.Scene, camera: T.PerspectiveCamera, hidden: readonly T.Object3D[], size: T.Vector2) {
    const w = Math.max(16, Math.round(size.x * this.share)), h = Math.max(16, Math.round(size.y * this.share));
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    const {eye, level} = this;
    // Reflect the camera itself, then turn the picture upside down, which keeps faces the right way round.
    const m = this.seen.set(1, 0, 0, 0, 0, -1, 0, 2 * level, 0, 0, 1, 0, 0, 0, 0, 1).multiply(camera.matrixWorld);
    m.scale(flip);
    eye.matrixAutoUpdate = false;
    eye.matrixWorldAutoUpdate = false;
    eye.matrixWorld.copy(m);
    eye.matrixWorldInverse.copy(m).invert();
    eye.projectionMatrix.copy(camera.projectionMatrix);
    // Cut away everything below the surface.
    const plane = clip.set(up, -level + .03).applyMatrix4(eye.matrixWorldInverse), p = eye.projectionMatrix.elements;
    const q = corner.set((Math.sign(plane.normal.x) + p[8]!) / p[0]!, (Math.sign(plane.normal.y) + p[9]!) / p[5]!, -1, (1 + p[10]!) / p[14]!);
    const c = edge.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    c.multiplyScalar(2 / c.dot(q));
    p[2] = c.x; p[6] = c.y; p[10] = c.z + 1; p[14] = c.w;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    this.matrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(eye.matrixWorldInverse);
    const {renderer} = this, before = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate;
    const shown = hidden.filter(o => o.visible);
    for (const o of shown) o.visible = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(before);
    renderer.shadowMap.autoUpdate = shadows;
    for (const o of shown) o.visible = true;
  }
}
const flip = new T.Vector3(1, -1, 1), up = new T.Vector3(0, 1, 0), clip = new T.Plane(), corner = new T.Vector4(), edge = new T.Vector4();
