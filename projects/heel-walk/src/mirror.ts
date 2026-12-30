// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What the polished floor shows: the room drawn once more from below it, small, and read softly.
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

  constructor(private readonly floor: readonly Object3D[]) {}

  size(width: number, height: number): void {
    const k = Math.min(.5, 720 / height); this.target.setSize(Math.max(4, Math.round(width * k)), Math.max(4, Math.round(height * k)));
  }

  draw(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): void {
    const {eye, v, look, plane, cut, q} = this;
    camera.updateMatrixWorld();
    v.setFromMatrixPosition(camera.matrixWorld); if (v.y <= .002) return;
    // The same view from as far below the floor as the camera is above it. Its picture is turned left to right.
    look.set(0, 0, -1).transformDirection(camera.matrixWorld).add(v); look.y = -look.y;
    eye.position.set(v.x, -v.y, v.z); eye.up.set(0, 1, 0).transformDirection(camera.matrixWorld); eye.up.y = -eye.up.y;
    eye.near = camera.near; eye.far = camera.far; eye.lookAt(look); eye.updateMatrixWorld(); eye.projectionMatrix.copy(camera.projectionMatrix);
    this.matrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    // Move the near plane onto the floor, so that nothing under it is seen (Lengyel, Oblique View Frustum).
    plane.setFromNormalAndCoplanarPoint(this.v.set(0, 1, 0), this.look.set(0, .0005, 0)).applyMatrix4(eye.matrixWorldInverse);
    cut.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = eye.projectionMatrix.elements;
    q.set((Math.sign(cut.x) + p[8]!) / p[0]!, (Math.sign(cut.y) + p[9]!) / p[5]!, -1, (1 + p[10]!) / p[14]!);
    cut.multiplyScalar(2 / cut.dot(q)); p[2] = cut.x; p[6] = cut.y; p[10] = cut.z + 1; p[14] = cut.w;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();

    const before = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate, shown = this.floor.map(o => o.visible);
    for (const o of this.floor) o.visible = false;
    renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(scene, eye);
    renderer.shadowMap.autoUpdate = shadows; renderer.setRenderTarget(before);
    this.floor.forEach((o, i) => { o.visible = shown[i]!; });
  }
}
