// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A camera held low behind the car, as by somebody who lies on the counter with it.
import * as T from 'three';
import {clamp, mix, outline, type Near} from './place';
import type {Ride} from './drive';
import type {Stage} from './stage';

const near: Near = {d: 0, nx: 0, nz: 0}, shown = new T.Vector3();
export class View {
  readonly camera = new T.PerspectiveCamera(36, 1, .6, 900);
  /** Where the visitor looks, away from straight ahead. */
  yaw = 0; pitch = 0;
  private bearing = 0; private distance = 15; private lift = 0; private idle = 0; private bump = 0; private watch = 0; private own = false;
  private readonly look = new T.Vector3(); private started = false;
  focus = 14; iris = 1;
  /** Somebody winds the car up: come close to the key, from behind and beside. */
  close = false; private side = 0; private near = 0; private nearing = 0;
  constructor(public stage: Stage) {}
  turn(dx: number, dy: number) { this.yaw += dx; this.pitch = clamp(this.pitch + dy, -.18, .85); this.idle = 0; this.own = true; }
  shake(power: number) { this.bump = Math.min(1, this.bump + power); }
  /** How far the camera may stand back that way before something tall is between, or the room ends. */
  private room(r: Ride, tx: number, ty: number, tz: number, angle: number, rise: number, reach: number) {
    const {view: room} = this.stage;
    for (let l = 1.6; l <= reach; l += .8) {
      const x = tx - Math.cos(angle) * Math.cos(rise) * l, z = tz - Math.sin(angle) * Math.cos(rise) * l, y = ty + Math.sin(rise) * l;
      if (z < room.z[0] || z > room.z[1] || x > room.x[1] || x < room.x[0]) return l - .8;
      for (const s of r.solids) if (!s.bare && s.top > y - .8 && s.kind !== 'ramp' && outline(s, x, z, near).d < 1.0) return l - .8;
    }
    return reach;
  }
  update(r: Ride, dt: number, held: boolean, aspect: number, calm: boolean, home: number, awake: boolean) {
    const {view: room} = this.stage, show = awake ? this.stage.show : undefined;
    this.idle = held ? 0 : this.idle + dt;
    // Look ahead again once the drive goes on.
    if (this.idle > 1.6 && Math.abs(r.speed) > 3) {
      this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
      const k = 1 - Math.exp(-dt * 1.7);
      this.yaw -= this.yaw * k; this.pitch -= this.pitch * k;
    }
    const want = r.yaw;
    if (!this.started) this.bearing = want;
    let d = want - this.bearing; d = Math.atan2(Math.sin(d), Math.cos(d));
    const tall = clamp(1 / aspect, .75, 2.1), portrait = clamp((tall - 1) / 1.1, 0, 1);
    // When there is something to watch, turn to it until the visitor looks elsewhere.
    if (!show) this.own = false;
    const watching = show && !this.own && Math.abs(r.speed) < 4;
    this.watch += (Number(!!watching) - this.watch) * (1 - Math.exp(-dt * 1.5));
    if (show && watching) {
      const to = Math.atan2(show.z - r.z, show.x - r.x) - .30 * (1 - .8 * portrait) - this.bearing - this.yaw, k = 1 - Math.exp(-dt * 1.6);
      this.yaw += Math.atan2(Math.sin(to), Math.cos(to)) * k; this.pitch += (.02 - this.pitch) * k;
    }
    // A narrow picture has no room for the car to swing out to the side.
    this.bearing += d * (1 - Math.exp(-dt * (3.1 + 3.2 * portrait)));
    // From high up the car itself is what there is to see.
    const low = 1 - clamp(this.lift / .5, 0, 1), lead = 1.7 * (1 - portrait * .75) * low;
    const fast = clamp((Math.abs(r.speed) - 18) / 14, 0, 1);
    let reach = (14.2 + 4.6 * portrait + 1.6 * fast) * (1 + home * (-.12 + .14 * portrait)), angle = this.bearing + this.yaw + home * mix(room.title, room.tall ?? room.title, portrait), rise = .235 + this.pitch + home * room.rise;
    if (show) reach *= mix(1, show.reach, this.watch);
    // A spring without a swing, so that it neither starts nor stops with a jerk, whenever it is called back.
    for (let i = 0; i < 3; i++) { this.nearing += ((Number(this.close) - this.near) * 27 - this.nearing * 10.4) * dt / 3; this.near = clamp(this.near + this.nearing * dt / 3, 0, 1); }
    const key = this.near;
    if (key > 0) { reach = mix(reach, 7.4 + 3.4 * portrait, key); angle = mix(angle, this.bearing + this.yaw + .74 * (this.side || -1), key); rise = mix(rise, .36 + this.pitch, key); }
    const whole = reach;
    const along = mix(lead * (1 - home * .88), -.95, key), tx = r.x + Math.cos(r.yaw) * along, tz = r.z + Math.sin(r.yaw) * along, ty = r.y + mix(1.75, 1.62, key);
    // Come close from whichever side is open. Usually that is the left one.
    if (!this.close && key < .02) this.side = 0;
    else if (this.close && !this.side) {
      const free = (side: number) => this.room(r, tx, ty, tz, this.bearing + this.yaw + .74 * side, .36 + this.pitch, reach);
      this.side = free(1) > free(-1) + 1 ? 1 : -1;
      angle += (.74 * this.side + .74) * key;
    }
    // Look over anything tall that would stand between, or else step in front of it. Stay off the tiles.
    let over = 0, clear = 0;
    for (let up = 0; up < .9; up += .22) {
      const free = this.room(r, tx, ty, tz, angle, rise + up, reach);
      if (free > clear + .5) { clear = free; over = up; }
      if (free >= reach * .8) break;
    }
    clear = Math.max(4.6, clear);
    this.distance += (clear - this.distance) * (1 - Math.exp(-dt * (clear < this.distance ? 13 : 2.2)));
    const short = 1 - this.distance / reach;
    this.lift += (Math.max(over, short * .38) - this.lift) * (1 - Math.exp(-dt * 5));
    if (!this.started) { this.distance = clear; this.started = true; }
    reach = this.distance; rise += this.lift;
    const {camera} = this;
    camera.position.set(tx - Math.cos(angle) * Math.cos(rise) * reach, Math.max(.75, ty + Math.sin(rise) * reach), tz - Math.sin(angle) * Math.cos(rise) * reach);
    camera.position.z = Math.max(room.z[0] - .2, camera.position.z);
    if (room.roof) camera.position.y = Math.min(camera.position.y, room.roof(camera.position.x, camera.position.z));
    // Aim past the car, so that the road and the room fill the upper half.
    const ahead = 4.5 * low * (1 - key) * (1 - home) * (1 - .5 * portrait) * clear / whole * Math.max(0, Math.cos(this.yaw));
    this.look.set(tx + Math.cos(this.bearing) * ahead, ty + .30 + home * .5 - this.pitch * 2.2, tz + Math.sin(this.bearing) * ahead);
    if (show) this.look.lerp(shown.set(mix(r.x, show.x, .62), show.y, mix(r.z, show.z, .62)), this.watch);
    this.bump *= Math.exp(-dt * 9);
    if (!calm && this.bump > .01) { const t = performance.now() * .05; camera.position.y += Math.sin(t) * this.bump * .16; camera.position.x += Math.cos(t * 1.3) * this.bump * .09; }
    camera.lookAt(this.look);
    camera.fov = 34 + 14 * portrait + (calm ? 0 : 4 * fast);
    camera.aspect = aspect;
    // The title stands beside the car, or below it.
    if (home) camera.setViewOffset(1000 * aspect, 1000, -home * (1 - portrait) * 125 * aspect, home * portrait * 205, 1000 * aspect, 1000);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.focus = camera.position.distanceTo(this.look.set(r.x - Math.cos(r.yaw) * 1.1 * key, r.y + 1.1 + .6 * key, r.z - Math.sin(r.yaw) * 1.1 * key)) - .5 * (1 - key);
    if (show) this.focus = mix(this.focus, camera.position.distanceTo(shown.set(show.x, show.y * .87, show.z)) - 3, this.watch * .8);
    // From further back, more of the depth is sharp.
    this.iris = (show ? mix(1, 1 / show.reach ** 1.6, this.watch) : 1) * (room.iris ?? 1) * mix(1, .62, key);
  }
  reset() { this.started = false; this.yaw = this.pitch = this.watch = this.near = this.nearing = this.side = 0; }
}
