// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Where the visitor stands. The camera turns round a point in front of it and stays above the
// ground. It may go into the fog: that is half the fun.
import {MathUtils, PerspectiveCamera, Vector3} from 'three';
import {EAST, NORTH, SOUTH, WEST, clamp, type Land} from './land.ts';

type Point = readonly [number, number, number];
export const PLACES = {
  hilltop: {name: 'Hilltop', at: [23.5, 62, 36], to: [20.4, 49.1, 2.5]},
  shore: {name: 'Fog line', at: [-14, 34.5, -34], to: [10, 30, -70]},
  pines: {name: 'Pines', at: [1, 41, -137], to: [-43, 35.5, -192]},
  high: {name: 'High', at: [70, 205, 175], to: [6, 40, -90]},
} as const satisfies Record<string, {name: string; at: Point; to: Point; wide?: number}>;
export type Place = keyof typeof PLACES;

const NEAR = 5, FAR = 420, WIDE = 42;

export class View {
  readonly camera = new PerspectiveCamera(WIDE, 1, .3, 4200);
  /** Changes whenever the picture has to be drawn again. */
  moved = true;
  private readonly centre = new Vector3();
  private readonly wantCentre = new Vector3();
  private yaw = 0;
  private pitch = 0;
  private far = 30;
  private want = {yaw: 0, pitch: 0, far: 30, wide: WIDE};
  private wide = WIDE;
  private lift = 0;
  private readonly land: Land;

  constructor(land: Land) { this.land = land; this.go('hilltop', true); }

  go(place: Place, now = false): void {
    const {at, to, wide = WIDE} = PLACES[place] as {at: Point; to: Point; wide?: number}, back = new Vector3(at[0] - to[0], at[1] - to[1], at[2] - to[2]);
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
    this.want.pitch = clamp(this.want.pitch + pitch, -.42, 1.4);
  }
  zoom(times: number): void { this.want.far = clamp(this.want.far * times, NEAR, FAR); }

  size(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.frame();
    this.moved = true;
  }
  private frame(): void {
    const {camera} = this;
    // A tall screen sees more above and below, so that it keeps most of the glen's width.
    camera.fov = 2 * MathUtils.RAD2DEG * Math.atan(Math.tan(this.wide / 2 * MathUtils.DEG2RAD) / Math.min(1, camera.aspect) ** .55);
    camera.updateProjectionMatrix();
  }
  update(seconds: number): void {
    const {want, camera, centre} = this, k = 1 - Math.exp(-seconds * 7), slow = 1 - Math.exp(-seconds * 2.4);
    const before = [camera.position.x, camera.position.y, camera.position.z, camera.quaternion.y, camera.quaternion.x];
    this.yaw += (want.yaw - this.yaw) * k;
    this.pitch += (want.pitch - this.pitch) * k;
    this.far += (want.far - this.far) * k;
    centre.lerp(this.wantCentre, slow);
    if (Math.abs(want.wide - this.wide) > .01) { this.wide += (want.wide - this.wide) * slow; this.frame(); this.moved = true; }
    const flat = Math.cos(this.pitch) * this.far;
    const x = clamp(centre.x + Math.cos(this.yaw) * flat, WEST + 300, EAST - 300), z = clamp(centre.z + Math.sin(this.yaw) * flat, NORTH + 400, SOUTH - 90), y = centre.y + Math.sin(this.pitch) * this.far;
    // Eyes are 1.7 m above the ground, on the highest step around them.
    let floor = -Infinity;
    for (const [a, b] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]] as const) floor = Math.max(floor, this.land.ground(x + a, z + b) + 1.7);
    const need = Math.max(0, floor - y);
    // Climb over what is in the way at once, and come down again gently.
    this.lift = need > this.lift ? need : this.lift + (need - this.lift) * slow;
    camera.position.set(x, y + this.lift, z);
    camera.lookAt(centre);
    camera.updateMatrixWorld();
    if (Math.abs(before[0]! - camera.position.x) + Math.abs(before[1]! - camera.position.y) + Math.abs(before[2]! - camera.position.z) > 3e-4
      || Math.abs(before[3]! - camera.quaternion.y) + Math.abs(before[4]! - camera.quaternion.x) > 1e-5) this.moved = true;
  }
}
