// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Matrix4, Ray, Sphere, Vector3, type Raycaster} from 'three';
import type {ChameleonRig} from './chameleon.ts';
import type {BranchData} from './habitat.ts';

type Region = 'head' | 'skin' | 'branch' | 'air';
type Actions = {
  walk: (t: number) => void;
  feed: (point: Vector3) => void;
  display: () => void;
  brush: (point: Vector3) => void;
};

// Hover uses the silhouette of the torso, head and casque. Only a deliberate
// tap needs the full skinned triangle test for the thin tail and toes.
const volumes: [Region, Vector3, Vector3][] = [
  ['head', new Vector3(0, 0.299, 0.308), new Vector3(0.096, 0.091, 0.105)],
  ['head', new Vector3(0, 0.386, 0.241), new Vector3(0.059, 0.094, 0.058)],
  ['skin', new Vector3(0, 0.226, 0.024), new Vector3(0.099, 0.151, 0.238)],
  ['skin', new Vector3(0, 0.199, -0.163), new Vector3(0.083, 0.085, 0.106)],
];
const unit = new Sphere(new Vector3(), 1);

export class Observation {
  private readonly rig: ChameleonRig;
  private readonly actions: Actions;
  private readonly local = new Ray();
  private readonly scaled = new Ray();
  private readonly inverse = new Matrix4();
  private readonly hit = new Vector3();
  private readonly near = new Vector3();
  private readonly interest = new Vector3();
  private readonly head = new Vector3();
  private cached?: BranchData;
  private path: Vector3[] = [];
  private station = 0;
  private region: Region = 'air';
  private last = -Infinity;
  private x = 0;
  private y = 0;
  private stroke = 0;
  private dwell = 0;
  private hold = 0;
  private cooldown = 0;

  constructor(rig: ChameleonRig, actions: Actions) {
    this.rig = rig;
    this.actions = actions;
  }

  private trace(pointer: Raycaster, tap: boolean, slack: number): Region {
    const model = this.rig.root;
    const ray = pointer.ray;
    model.updateWorldMatrix(true, false);
    this.inverse.copy(model.matrixWorld).invert();
    this.local.copy(ray).applyMatrix4(this.inverse);
    const scale = this.rig.scale;
    this.local.origin.divideScalar(scale);
    for (const [region, center, radius] of volumes) {
      this.scaled.origin.subVectors(this.local.origin, center).divide(radius);
      this.scaled.direction.copy(this.local.direction).divide(radius).normalize();
      if (this.scaled.intersectSphere(unit, this.hit)) {
        this.hit.multiply(radius).add(center);
        return region;
      }
    }
    if (tap) {
      const contact = pointer.intersectObject(model, true)[0];
      if (contact) {
        this.hit.copy(contact.point).applyMatrix4(this.inverse).divideScalar(scale);
        return 'skin';
      }
    }

    const {branch, t} = this.rig.getPerch();
    if (this.cached !== branch) {
      this.cached = branch;
      this.path = branch.curve.getSpacedPoints(96);
    }
    let nearest = Infinity;
    for (let i = 1; i < this.path.length; i++) {
      const a = this.path[i - 1]!,
        b = this.path[i]!;
      const distanceSq = ray.distanceSqToSegment(a, b, undefined, this.near);
      if (distanceSq >= nearest) continue;
      nearest = distanceSq;
      this.station = (i - 1 + a.distanceTo(this.near) / a.distanceTo(b)) / (this.path.length - 1);
    }
    const delta = Math.abs(this.station - t) * branch.curve.getLength();
    if (nearest < (branch.radiusAt(this.station) + slack) ** 2 && delta > 0.1) return 'branch';
    return 'air';
  }

  move(pointer: Raycaster, e: PointerEvent, viewSize: number): boolean {
    const region = this.trace(pointer, false, 0.014);
    const elapsed = e.timeStamp - this.last;
    const distance = elapsed > 180 ? 0 : Math.hypot(e.clientX - this.x, e.clientY - this.y) / viewSize;
    const speed = (distance * 1000) / Math.max(8, elapsed);
    this.last = e.timeStamp;
    this.x = e.clientX;
    this.y = e.clientY;
    this.hold = 1.2;
    this.rig.getHeadWorldPosition(this.head);
    // Project onto a plane slightly closer than the animal's visible eye.
    const reach = this.head.sub(pointer.ray.origin).dot(pointer.ray.direction);
    pointer.ray.at(Math.max(0.04, reach - 0.2), this.interest);

    if (region !== 'skin' || speed > 1.1) this.stroke = 0;
    if (region === 'branch' && this.region !== 'branch') this.dwell = 0.64;
    if (region !== 'branch') this.dwell = 0;
    if (region === 'head' && this.region !== 'head' && speed > 1.04 && !this.cooldown) {
      this.actions.display();
      this.cooldown = 3.2;
    } else if (region === 'skin' && speed <= 1.1 && !this.cooldown) {
      this.stroke += distance;
      if (this.stroke > 0.035) {
        this.actions.brush(this.hit);
        this.cooldown = 2.6;
        this.stroke = 0;
      }
    }
    this.region = region;
    return region !== 'air';
  }

  tap(pointer: Raycaster, touch: boolean) {
    const target = this.trace(pointer, true, touch ? 0.049 : 0.022);
    this.reset();
    if (target === 'head') this.actions.display();
    else if (target === 'skin') this.actions.brush(this.hit);
    else if (target === 'branch') this.actions.walk(this.station);
    else {
      const depth = pointer.ray.origin.distanceTo(this.rig.getHeadWorldPosition(this.head));
      this.actions.feed(this.rig.root.worldToLocal(pointer.ray.at(depth, this.hit)));
    }
  }

  update(dt: number): Vector3 | null {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.hold = Math.max(0, this.hold - dt);
    if (this.dwell > 0) {
      this.dwell = Math.max(0, this.dwell - dt);
      if (!this.dwell) this.actions.walk(this.station);
    }
    return this.hold > 0 ? this.interest : null;
  }

  reset() {
    this.dwell = this.hold = this.stroke = 0;
    this.last = -Infinity;
    this.region = 'air';
  }
}
