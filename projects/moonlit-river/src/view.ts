// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Where the visitor stands. The camera turns round a point on the river and never goes under the
// water, into a rock or through the trees.
import {MathUtils, PerspectiveCamera, Vector3} from 'three';
import {across, behind, clamp, ground, half, smooth, surface} from './land.ts';
import type {Rock} from './stones';

type Point = readonly [number, number, number];
export const PLACES = {
  overlook: {name: 'Overlook', at: [18, 16.5, -18], to: [.2, 0, -1.6]},
  bank: {name: 'Riverbank', at: [4.4, 1.5, -6.6], to: [-14, 2.7, 8]},
  rapids: {name: 'Rapids', at: [1.4, 1.35, -1.6], to: [-9.5, -.25, 3.6]},
  moon: {name: 'Moon', at: [15, 1.5, -9.4], to: [0, 6.2, 5.2], wide: 64},
} as const satisfies Record<string, {name: string; at: Point; to: Point; wide?: number}>;
export type Place = keyof typeof PLACES;

const NEAR = 3, FAR = 46;

export class View {
  readonly camera = new PerspectiveCamera(42, 1, .15, 320);
  /** Changes whenever the picture has to be drawn again. */
  moved = true;
  private readonly centre = new Vector3();
  private readonly wantCentre = new Vector3();
  private yaw = 0;
  private pitch = 0;
  private far = 30;
  private want = {yaw: 0, pitch: 0, far: 30, wide: 42};
  private wide = 42;
  private lift = 0;
  private readonly rocks: () => readonly Rock[];

  constructor(rocks: () => readonly Rock[]) { this.rocks = rocks; this.go('overlook', true); }

  go(place: Place, now = false): void {
    const {at, to, wide = 42} = PLACES[place] as {at: Point; to: Point; wide?: number}, back = new Vector3(at[0] - to[0], at[1] - to[1], at[2] - to[2]);
    this.wantCentre.fromArray(to);
    const yaw = Math.atan2(back.z, back.x), far = back.length();
    // Turn the short way round.
    this.want = {yaw: this.yaw + Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)), pitch: Math.asin(back.y / far), far, wide};
    if (now) {
      this.centre.copy(this.wantCentre);
      ({yaw: this.yaw, pitch: this.pitch, far: this.far, wide: this.wide} = this.want);
      this.lift = 0;
      this.frame();
    }
    this.moved = true;
  }
  /** Both in radians. */
  turn(yaw: number, pitch: number): void {
    this.want.yaw += yaw;
    this.want.pitch = clamp(this.want.pitch + pitch, -.34, 1.36);
  }
  zoom(times: number): void { this.want.far = clamp(this.want.far * times, NEAR, FAR); }

  size(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.frame();
    this.moved = true;
  }
  private frame(): void {
    const {camera} = this;
    // A tall screen sees more above and below, so that it keeps most of the river's width.
    camera.fov = 2 * MathUtils.RAD2DEG * Math.atan(Math.tan(this.wide / 2 * MathUtils.DEG2RAD) / Math.min(1, camera.aspect) ** .55);
    camera.updateProjectionMatrix();
  }

  /** The lowest the camera may be here. */
  private floor(x: number, z: number): number {
    const d = across(x, z), edge = (Math.abs(d) - 1) * half(x);
    const trees = d > 0 ? 8.6 * smooth(.6, 5, edge) : (x < -4 ? 6 : 3.4) * smooth(1.4, 5.5, edge - behind(x));
    let low = Math.max(ground(x, z) + .8 + trees, surface(x) + .75);
    for (const r of this.rocks()) {
      const away = Math.hypot(x - r.x, z - r.z) / r.size;
      if (away < 1.7) low = Math.max(low, r.y + r.size * r.tall * 1.25 * smooth(1.7, .9, away) + .4);
    }
    return low;
  }
  update(seconds: number): void {
    const {want, camera, centre} = this, k = 1 - Math.exp(-seconds * 7), slow = 1 - Math.exp(-seconds * 3.2);
    const before = [camera.position.x, camera.position.y, camera.position.z, camera.quaternion.y, camera.quaternion.x];
    this.yaw += (want.yaw - this.yaw) * k;
    this.pitch += (want.pitch - this.pitch) * k;
    this.far += (want.far - this.far) * k;
    centre.lerp(this.wantCentre, slow);
    if (Math.abs(want.wide - this.wide) > .01) { this.wide += (want.wide - this.wide) * slow; this.frame(); this.moved = true; }
    const flat = Math.cos(this.pitch) * this.far;
    const x = clamp(centre.x + Math.cos(this.yaw) * flat, -42, 38), z = clamp(centre.z + Math.sin(this.yaw) * flat, -30, 30), y = centre.y + Math.sin(this.pitch) * this.far;
    const need = Math.max(0, this.floor(x, z) - y);
    // Climb over what is in the way at once, and come down again gently.
    this.lift = need > this.lift ? need : this.lift + (need - this.lift) * slow;
    camera.position.set(x, y + this.lift, z);
    camera.lookAt(centre);
    camera.updateMatrixWorld();
    if (Math.abs(before[0]! - camera.position.x) + Math.abs(before[1]! - camera.position.y) + Math.abs(before[2]! - camera.position.z) > 1e-4
      || Math.abs(before[3]! - camera.quaternion.y) + Math.abs(before[4]! - camera.quaternion.x) > 1e-5) this.moved = true;
  }
}
