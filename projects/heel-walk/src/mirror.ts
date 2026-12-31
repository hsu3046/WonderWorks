// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What the polished floor and the mirrors behind the gate show: the room drawn once more from the other side of them, small.
import {
  HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, PerspectiveCamera, Plane, Vector3, Vector4, WebGLRenderTarget, type Object3D, type Scene, type WebGLRenderer,
} from 'three';

/** Things on this layer are left out of the reflection. */
export const UNSEEN = 1;

export class Mirror {
  readonly target = new WebGLRenderTarget(4, 4, {type: HalfFloatType, generateMipmaps: true, samples: 4, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter});
  /** From a point in the room to its place in the picture. */
  readonly matrix = new Matrix4();
  private readonly eye = new PerspectiveCamera();
  private readonly plane = new Plane();
  private readonly v = new Vector3();
  private readonly look = new Vector3();
  private readonly cut = new Vector4();
  private readonly q = new Vector4();
  private readonly hidden: readonly Object3D[];
  private readonly axis: 'y' | 'z';
  private readonly at: number;

  /** `hidden` is left out of the picture, first of all the mirror itself. The mirror is level at height `at`, or it stands across the runway at z = `at`. */
  constructor(hidden: readonly Object3D[], axis: 'y' | 'z' = 'y', at = 0) { this.hidden = hidden; this.axis = axis; this.at = at; }

  size(width: number, height: number, most = 720): void {
    const k = Math.min(.5, most / height); this.target.setSize(Math.max(4, Math.round(width * k)), Math.max(4, Math.round(height * k)));
  }

  draw(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): void {
    const {eye, v, look, plane, cut, q, axis, at} = this;
    camera.updateMatrixWorld();
    v.setFromMatrixPosition(camera.matrixWorld); if (v[axis] <= at + .002) return;
    // The same view from as far behind the mirror as the camera is in front of it. Its picture is turned left to right.
    look.set(0, 0, -1).transformDirection(camera.matrixWorld).add(v); look[axis] = 2 * at - look[axis];
    eye.position.copy(v); eye.position[axis] = 2 * at - v[axis]; eye.up.set(0, 1, 0).transformDirection(camera.matrixWorld); eye.up[axis] = -eye.up[axis];
    eye.near = camera.near; eye.far = camera.far; eye.lookAt(look); eye.updateMatrixWorld(); eye.projectionMatrix.copy(camera.projectionMatrix);
    this.matrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    // Move the near plane onto the mirror, so that nothing behind it is seen (Lengyel, Oblique View Frustum).
    plane.setFromNormalAndCoplanarPoint(this.v.set(0, 0, 0).setComponent(axis === 'y' ? 1 : 2, 1), this.look.copy(this.v).multiplyScalar(at + .0005)).applyMatrix4(eye.matrixWorldInverse);
    cut.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = eye.projectionMatrix.elements;
    q.set((Math.sign(cut.x) + p[8]!) / p[0]!, (Math.sign(cut.y) + p[9]!) / p[5]!, -1, (1 + p[10]!) / p[14]!);
    cut.multiplyScalar(2 / cut.dot(q)); p[2] = cut.x; p[6] = cut.y; p[10] = cut.z + 1; p[14] = cut.w;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();

    const before = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate, shown = this.hidden.map(o => o.visible);
    for (const o of this.hidden) o.visible = false;
    renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(scene, eye);
    renderer.shadowMap.autoUpdate = shadows; renderer.setRenderTarget(before);
    this.hidden.forEach((o, i) => { o.visible = shown[i]!; });
  }
}
