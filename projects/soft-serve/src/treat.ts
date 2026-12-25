// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Group, Raycaster, Vector2, Vector3, type Camera} from 'three';
import {Bites} from './bite.ts';
import {buildContainer, CONTAINERS, floorOf, type Container, type ContainerID} from './container.ts';
import {Crumbs, type Stand} from './crumbs.ts';
import {deform, upright} from './deform.ts';
import {Drips} from './drips.ts';
import {Pile} from './pile.ts';
import {Sauce} from './sauce.ts';
import {Strand} from './strand.ts';
import {SUN, SUN_COLOR, SUN_POWER} from './studio.ts';

const ray = new Raycaster(), p = new Vector3(), d = new Vector3();

/** The cone and everything on it. Its origin is the center of the rim. */
export class Treat {
  readonly group = new Group();
  readonly turn = new Group();
  readonly pile = new Pile();
  readonly strand: Strand;
  readonly crumbs: Crumbs;
  readonly sauce: Sauce;
  readonly bites: Bites;
  readonly drips = new Drips();
  container: Container = CONTAINERS.waffle;
  /** Radians the cone has turned, and how fast it is turning. */
  angle = 0;
  spin = 0;
  melt = 0;
  readonly lean = new Vector2();
  /** Stops the swaying for visitors who asked for less motion. */
  calm = false;
  private readonly sway = new Vector2();
  private readonly before = new Vector3();
  private readonly speed = new Vector3();
  private readonly moved = new Vector3();
  private lastAngle = 0;
  private readonly middle = new Vector3();
  private measured = -1;
  private wide = 0;
  private body: Group;

  constructor() {
    this.strand = new Strand(this.pile, {direction: SUN.clone(), color: new Vector3(SUN_COLOR.r, SUN_COLOR.g, SUN_COLOR.b).multiplyScalar(SUN_POWER)});
    this.crumbs = new Crumbs(this.pile.field, this.strand.uniforms);
    this.sauce = new Sauce(this.pile, this.strand);
    this.bites = new Bites(this.pile, this.strand);
    this.body = buildContainer('waffle');
    this.turn.add(this.body, this.strand.mesh, this.crumbs.group, this.bites.group, this.drips.mesh);
    this.group.add(this.turn, this.sauce.stream);
    this.setContainer('waffle');
  }

  setContainer(id: ContainerID): void {
    this.container = CONTAINERS[id];
    this.turn.remove(this.body);
    this.body = buildContainer(id);
    this.turn.add(this.body);
    this.pile.field.base = floorOf(this.container);
    // Radius inside the wall at the rim, and how much it narrows for each centimeter down.
    const {outside, height, rim} = this.container;
    (this.strand.uniforms.uWall.value as Vector2).set(rim - .23, (outside(height) - outside(height - 2)) / 2);
  }

  /** The ice cream glows from inside on the side that faces the light. */
  lightFrom(direction: Vector3): void { (this.strand.uniforms.uSun.value as Vector3).copy(direction); }

  get empty(): boolean { return this.pile.count === 0 && !this.pile.busy; }
  /** Height of the ice cream above the rim. */
  get tall(): number { return this.empty ? 0 : this.pile.top; }

  /** Where to drop something so that it lands on the ice cream: a circle in the room, seen from the cone. */
  aim(): {x: number; z: number; radius: number} {
    const {pile, middle} = this, c = Math.cos(this.angle), s = Math.sin(this.angle);
    pile.middle(middle);
    if (this.measured !== pile.count) { this.measured = pile.count; this.wide = pile.covered(middle.x, middle.z); }
    deform(middle, this.lean, this.melt, middle);
    return {x: middle.x * c + middle.z * s, z: middle.z * c - middle.x * s, radius: Math.max(.5, this.wide * .85)};
  }

  clear(): void {
    this.measured = -1;
    this.pile.clear();
    this.crumbs.clear();
    this.sauce.clear();
    this.bites.clear();
    this.drips.clear();
    this.melt = 0;
    this.lean.set(0, 0);
    this.sway.set(0, 0);
  }

  /** Jump without a jolt, for example when the scene changes. */
  place(x: number, y: number, z: number): void {
    this.group.position.set(x, y, z);
    this.before.copy(this.group.position);
    this.speed.set(0, 0, 0);
  }

  update(dt: number, time: number, ground: Stand['ground']): void {
    const {pile, strand, crumbs, container, group} = this;
    this.angle += this.spin * dt;
    this.turn.rotation.y = this.angle;
    const turned = this.angle - this.lastAngle;
    this.lastAngle = this.angle;
    this.moved.subVectors(group.position, this.before);
    this.before.copy(group.position);
    pile.update(dt);

    // Off-center ice cream leans, and every push sets it swaying.
    const ax = dt ? (this.moved.x / dt - this.speed.x) : 0, az = dt ? (this.moved.z / dt - this.speed.z) : 0;
    if (dt) this.speed.copy(this.moved).divideScalar(dt);
    const cos = Math.cos(this.angle), sin = Math.sin(this.angle), load = Math.min(1, pile.top / 8);
    const heavy = Math.hypot(pile.balance.x, pile.balance.z), reach = Math.min(.34, heavy * .16 * load) / Math.max(1e-5, heavy);
    if (this.calm) this.lean.lerp(new Vector2(pile.balance.x * reach, pile.balance.z * reach), 1 - Math.exp(-dt * 4));
    else {
      const jolt = .0011 * load;
      this.sway.x -= Math.max(-40, Math.min(40, ax * cos - az * sin)) * jolt * 6;
      this.sway.y -= Math.max(-40, Math.min(40, ax * sin + az * cos)) * jolt * 6;
      const steps = 3, h = dt / steps;
      for (let i = 0; i < steps; i++) {
        this.sway.x += ((pile.balance.x * reach - this.lean.x) * 95 - this.sway.x * 6.5) * h;
        this.sway.y += ((pile.balance.z * reach - this.lean.y) * 95 - this.sway.y * 6.5) * h;
        this.lean.x += this.sway.x * h; this.lean.y += this.sway.y * h;
      }
      if (this.lean.length() > .42) this.lean.setLength(.42);
    }
    const u = strand.uniforms;
    (u.uLean.value as Vector2).copy(this.lean);
    u.uMelt.value = this.melt;
    u.uTime.value = time;

    crumbs.update(dt, {at: group.position, angle: this.angle, moved: this.moved, turned, rim: container.rim, height: container.height, outside: container.outside, ground});
    this.sauce.update(dt);
    this.drips.update(this.melt, container);
    strand.sync();
  }

  /** Follow a pointer to the ice cream. Returns the point and its slope in the upright shape. */
  touch(pointer: Vector2, camera: Camera): {point: Vector3; normal: Vector3} | undefined {
    if (this.pile.count === 0) return;
    ray.setFromCamera(pointer, camera);
    this.turn.updateWorldMatrix(true, false);
    p.copy(ray.ray.origin);
    this.turn.worldToLocal(p);
    d.copy(ray.ray.direction).transformDirection(this.turn.matrixWorld.clone().invert());
    const middle = new Vector3(0, 5, 0), start = Math.max(0, middle.clone().sub(p).dot(d) - 11), rest = new Vector3();
    p.addScaledVector(d, start);
    const field = this.pile.field;
    for (let i = 0; i < 140; i++) {
      upright(p, this.lean, this.melt, rest);
      const near = field.at(rest.x, rest.y, rest.z);
      if (near < .06) {
        const normal = new Vector3(0, 1, 0);
        field.slope(rest, normal);
        return {point: rest, normal};
      }
      p.addScaledVector(d, Math.max(.08, near * .7));
      if (p.distanceTo(middle) > 14) return;
    }
    return;
  }

  /** World position of a point on the upright shape. */
  world(x: number, y: number, z: number, out: Vector3): Vector3 {
    deform({x, y, z}, this.lean, this.melt, out);
    return this.turn.localToWorld(out);
  }
}
