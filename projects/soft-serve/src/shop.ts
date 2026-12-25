// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BoxGeometry, Color, Euler, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Plane, Quaternion, Raycaster, Scene, Vector2, Vector3, type Object3D, type Texture, type WebGLRenderer} from 'three';
import {buildContainer, CONTAINERS} from './container.ts';
import {upright} from './deform.ts';
import {Machine, metals, OUTLET, type Star} from './machine.ts';
import {CONTAINER_ORDER, FLAVORS, SAUCES, TOPPINGS} from './menu.ts';
import {GUSH, TRICKLE} from './pile.ts';
import {Shelves, type Item} from './shelf.ts';
import {buildRoom, localLight, SUN} from './studio.ts';
import type {Treat} from './treat.ts';

/** How far the arm slides out, so that a jar fits above the cone. */
const FRONT = 14, FRONT_RIM = 17.6, JAR_MOUTH = 7.9, SPOUT = 12.1;
/** How far the cone can move to a side, and how fast the keys move it, in centimeters. */
const SIDE = 1.6, PUSH = 3.4;
/** A jar closer than CATCH is drawn over the ice cream. Past LOOSE it follows the hand alone. */
const CATCH = 6, LOOSE = 8.5;
const STAR: Star = {lobes: 8, depth: .24, power: .62};
const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const sweep = (t: number) => t * t * (3 - 2 * t);

export type Aim = {target: Vector3; high: number; wide: number; yaw: number; pitch: number};
export type Zone = 'machine' | 'treat' | undefined;

type Tool = {
  item: Item; model: Group; mode: 'carry' | 'auto' | 'back'; time: number;
  /** Where the opening of the jar should be. */
  want: Vector3; mouth: Vector3; tilt: number; speed: number; far: number; owed: number;
  from: Vector3; turned: Quaternion; pouring: boolean;
};

const down = new Quaternion(), euler = new Euler(), v = new Vector3(), w = new Vector3();

export class Shop {
  readonly scene = new Scene();
  readonly machine = new Machine(STAR);
  readonly shelves = new Shelves();
  readonly camera = new PerspectiveCamera(24, 1, 10, 600);
  chosen: number[] = [1, 0];
  containerIndex = 0;
  over: Item | undefined;
  /** What was used, for the poster. */
  readonly used = {toppings: new Set<number>(), sauces: new Set<number>(), flavors: new Set<number>()};
  /** One-off events for the sound: picking, placing and choosing. */
  readonly events = {pick: 0, place: 0, choose: 0};
  tool: Tool | undefined;
  held = false;
  /** How far down the lever goes while it is held, from 0 to 1. */
  strength = .6;
  /** -1 or 1 while an arrow key pushes the cone to a side. */
  push = 0;
  /** 0 when the cone is under the nozzle, 1 when it is out in front. */
  out = 0;
  narrow = false;
  calm = false;
  readonly orbit = {yaw: 0, pitch: 0, zoom: 1};

  private readonly treat: Treat;
  private steer = 0;
  private pushed = 0;
  private offset = 0;
  private readonly aim: Aim = {target: new Vector3(0, 23.5, 0), high: 27, wide: 49, yaw: 0, pitch: .058};
  private readonly ray = new Raycaster();
  private readonly tanks = [new Color(), new Color()];
  private wantFront = false;
  private rim = OUTLET - 4.7;
  private arriving = 0;
  private swap: {model: Group; index: number; time: number; from: Vector3} | undefined;
  private gone = 1;
  private vanish: (() => void) | undefined;
  private readonly zones: Mesh[] = [];
  private started = false;

  constructor(renderer: WebGLRenderer, treat: Treat, environment: Texture) {
    this.treat = treat;
    const {scene, machine, shelves} = this;
    scene.environment = environment;
    scene.environmentIntensity = .6;
    buildRoom(scene);
    scene.add(machine.group, shelves.group, treat.group, treat.sauce.puddles);
    const zone = (name: Zone, size: [number, number, number], at: [number, number, number]) => {
      const m = new Mesh(new BoxGeometry(...size), new MeshBasicMaterial({visible: false}));
      m.position.set(...at);
      m.userData.zone = name;
      this.zones.push(m);
      scene.add(m);
    };
    zone('machine', [26, 46, 28], [0, 23, -8]);
    zone('treat', [10, 27, 10], [0, 0, 0]);
    this.paintTanks(true);
    treat.group.visible = false;
    const metal = localLight(renderer, scene, new Vector3(0, 20, 9), [treat.group]);
    treat.group.visible = true;
    for (const m of metals) { m.envMap = metal; m.envMapIntensity = 1; }
    this.colors();
    machine.ring.scale.setScalar(treat.container.hold);
    treat.place(0, this.rim, 0);
  }

  private colors(): void {
    const [a, b = a] = this.chosen;
    this.treat.pile.colors = [FLAVORS[a].tint, FLAVORS[b].tint];
  }
  private paintTanks(now = false): void {
    const {chosen} = this;
    for (let i = 0; i < 2; i++) {
      const t = FLAVORS[chosen[i] ?? chosen[0]].tint, c = new Color().setRGB(t[0] / 255, t[1] / 255, t[2] / 255, 'srgb');
      if (now) { this.tanks[i].copy(c); this.machine.setTank(i, c); }
      else this.tanks[i].copy(c);
    }
  }

  get item(): Item | undefined { return this.tool?.item; }
  get pouring(): boolean { return this.treat.pile.busy; }

  toggleFlavor(index: number): void {
    const at = this.chosen.indexOf(index);
    if (at >= 0) { if (this.chosen.length > 1) this.chosen.splice(at, 1); }
    else { if (this.chosen.length > 1) this.chosen.shift(); this.chosen.push(index); }
    this.events.choose++;
    this.colors();
    this.paintTanks();
  }

  /** A tap, a key press or a button in the tray. */
  choose(item: Item): void {
    if (item.kind === 'flavor') return this.toggleFlavor(item.index);
    if (item.kind === 'container') return this.setCone(item.index, item.home);
    if (this.treat.empty) { this.events.choose++; return; }
    if (this.tool?.item === item && this.tool.mode === 'auto') { this.tool.time = Math.min(this.tool.time, .5); return; }
    this.take(item, 'auto');
  }

  private setCone(index: number, from: Vector3): void {
    if (index === this.containerIndex && !this.swap) { this.events.choose++; return; }
    this.events.pick++;
    if (this.swap) this.scene.remove(this.swap.model);
    const model = buildContainer(CONTAINER_ORDER[index]);
    model.position.copy(from);
    this.scene.add(model);
    this.swap = {model, index, time: 0, from: from.clone()};
  }

  private take(item: Item, mode: Tool['mode']): void {
    // A jar turns around in the air. A cone is a copy, so the old one has to go.
    if (this.tool && (this.tool.item !== item || item.kind === 'container')) this.putBack();
    let model = item.group;
    if (item.kind === 'container') { model = buildContainer(CONTAINER_ORDER[item.index]); model.position.copy(item.home); this.scene.add(model); }
    this.tool = {item, model, mode, time: 0, want: new Vector3(), mouth: model.position.clone(), tilt: 0, speed: 0, far: 0, owed: 0, from: model.position.clone(), turned: model.quaternion.clone(), pouring: false};
    this.events.pick++;
  }
  /** Drop whatever is in hand at once, so the next thing can be picked up. */
  putBack(): void {
    const {tool} = this;
    if (!tool) return;
    this.treat.sauce.stop();
    if (tool.item.kind === 'container') this.scene.remove(tool.model);
    else {
      tool.model.position.copy(tool.item.home); tool.model.quaternion.identity();
      const contents = tool.model.userData.contents as Object3D | undefined;
      if (contents) contents.position.y = 0;
    }
    this.tool = undefined;
  }

  /** Start dragging. Flavors stay on the shelf. */
  grab(item: Item): boolean {
    if (item.kind === 'flavor' || ((item.kind === 'topping' || item.kind === 'sauce') && this.treat.empty)) return false;
    this.take(item, 'carry');
    return true;
  }
  carry(pointer: Vector2): void {
    const {tool} = this;
    if (!tool || tool.mode !== 'carry') return;
    this.ray.setFromCamera(pointer, this.camera);
    const depth = tool.item.home.z + (this.treat.group.position.z - tool.item.home.z) * sweep(clamp(tool.time / .35, 0, 1));
    this.ray.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), -depth), tool.want);
  }
  release(): void {
    const {tool} = this;
    if (!tool || tool.mode !== 'carry') return;
    if (tool.item.kind === 'container') {
      const near = Math.hypot(tool.model.position.x - this.treat.group.position.x, (tool.model.position.y - this.rim) * .6) < 9;
      const from = tool.model.position.clone(), {index} = tool.item;
      this.scene.remove(tool.model);
      this.tool = undefined;
      if (near) this.setCone(index, from);
    } else this.send(tool);
  }
  private send(tool: Tool): void {
    tool.mode = 'back';
    tool.time = 0;
    tool.from.copy(tool.model.position);
    tool.turned.copy(tool.model.quaternion);
    tool.pouring = false;
    this.treat.sauce.stop();
  }

  private clock = 0;

  pull(on: boolean): void {
    if (on && !this.held) {
      this.steer = 0;
      if (this.tool && this.tool.mode !== 'back') this.send(this.tool);
      this.wantFront = false;
    }
    this.held = on;
    if (!on) { this.started = false; this.treat.pile.stop(); }
  }
  /** Move the cone under the nozzle, in centimeters. It returns to the middle after the pour. */
  guide(x: number): void { this.steer = clamp(x, -SIDE, SIDE); }
  /** Push the lever further down, or let it come up. */
  press(by: number): void { this.strength = clamp(this.strength + by, 0, 1); }
  get ready(): boolean { return this.gone >= 1 && !this.vanish; }
  /** A longer cone can lift a tall swirl past the nozzle. Then it stays in front of the machine. */
  get tooTall(): boolean { const {pile, container} = this.treat; return !pile.busy && !this.treat.empty && pile.top > OUTLET - container.height - 4.4; }

  /** Throw this one away and start again. */
  renew(): void {
    if (this.vanish) return;
    this.pull(false);
    if (this.tool && this.tool.mode !== 'back') this.send(this.tool);
    this.vanish = () => {
      this.treat.clear();
      this.used.toppings.clear(); this.used.sauces.clear(); this.used.flavors.clear();
      this.wantFront = false;
      this.offset = 0;
    };
    this.events.place++;
  }

  hit(pointer: Vector2): {item?: Item; zone: Zone} {
    this.ray.setFromCamera(pointer, this.camera);
    const [first] = this.ray.intersectObjects<Object3D>([...this.shelves.hits, ...this.zones], false);
    const item = first?.object.userData.item as Item | undefined, zone = first?.object.userData.zone as Zone;
    if (zone === 'machine' && !this.treat.empty) {
      // The cone stands inside the machine's own area. Once there is ice cream to turn, it comes first.
      const [cone] = this.ray.intersectObject(this.zones[1], false);
      if (cone && cone.point.y < OUTLET) return {zone: 'treat'};
    }
    return {item, zone};
  }

  /** Changes whenever something that casts a shadow has moved. */
  get stir(): number {
    const {treat, tool, swap, gone, out, rim, offset} = this, {pile, crumbs, sauce, drips} = treat;
    if (pile.busy || crumbs.busy || sauce.busy || tool || swap || this.vanish) return this.clock;
    const lifted = this.shelves.items.reduce((sum, i) => sum + i.group.position.y, 0);
    return Math.round((treat.angle * 1.7 + gone * 3 + out * 7 + rim * 11 + offset * 13 + treat.lean.x * 19 + treat.lean.y * 23 + lifted * 29 + this.containerIndex * 31 + pile.count * 37 + treat.melt * 41 + this.machine.stir) * 2e3) + (drips.mesh.visible ? .5 : 0);
  }

  /** Height of the counter, or of the machine's foot. */
  readonly ground = (x: number, z: number): number => Math.abs(x) < 12.6 && z < 9.8 ? 3.32 : 0;

  update(dt: number, time: number): void {
    this.clock = time;
    const {treat, machine, shelves} = this, {pile, group} = treat;
    this.moveTool(dt, time);
    this.moveCone(dt);

    // The arm
    const inHand = !!this.tool && this.tool.item.kind !== 'container';
    if (inHand && this.tool!.mode !== 'back' && !pile.busy) this.wantFront = true;
    const goal = this.wantFront || this.tooTall ? 1 : 0;
    this.out += clamp(goal - this.out, -dt * 1.9, dt * 1.9);
    const slide = sweep(this.out);
    const lowest = treat.container.height + 4.4, gap = pile.phase === 'pinch' ? 5.6 : pile.busy ? 4.2 : 4.7;
    const level = pile.busy ? Math.max(0, pile.landing.y) : treat.empty ? 0 : pile.top - 1.6;
    const under = Math.max(lowest, OUTLET - gap - level);
    this.rim += (under - this.rim) * ease(dt, 5);
    pile.power = TRICKLE + (GUSH - TRICKLE) * this.strength;
    // Keys push the cone while they are down, and it slides back when they are not.
    // The peak winds up where the strand came down, so the cone waits until that is done.
    if (this.held || !pile.busy) this.pushed += clamp((this.held ? this.push : 0) * SIDE - this.pushed, -PUSH * dt, PUSH * dt);
    this.offset += ((pile.busy ? clamp(this.steer + this.pushed, -SIDE, SIDE) : 0) - this.offset) * ease(dt, 6);
    group.position.set(this.offset, this.rim + (FRONT_RIM + Math.max(0, treat.container.height - 12.4) - this.rim) * slide, FRONT * slide);
    machine.carriage.position.set(group.position.x, group.position.y - treat.container.grip, 0);
    machine.reach(group.position.z);
    machine.ring.scale.setScalar(machine.ring.scale.x + (treat.container.hold - machine.ring.scale.x) * ease(dt, 14));

    // Pour only when the cone is where it should be.
    if (this.held && !this.started && this.out < .02 && Math.abs(under - this.rim) < .5 && !this.swap && this.ready && !pile.busy) {
      this.started = true;
      this.treat.crumbs.sweep();
      this.treat.sauce.sweep();
      pile.start();
    }
    const c = Math.cos(treat.angle), s = Math.sin(treat.angle), x = -group.position.x, z = -group.position.z;
    if (this.out < .02) { pile.nozzle.x = x * c - z * s; pile.nozzle.z = x * s + z * c; pile.nozzle.y = OUTLET - group.position.y; }
    machine.turnTip(pile.roll - treat.angle);

    // Throwing one away: it shrinks, and a fresh cone pops up.
    if (this.vanish) { this.gone -= dt * 6; if (this.gone <= 0) { this.gone = 0; this.vanish(); this.vanish = undefined; } }
    else this.gone = Math.min(1, this.gone + dt * 3.4);
    const t = this.gone, pop = this.vanish ? t : 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI) * .12;
    treat.turn.scale.setScalar(Math.max(.001, pop));

    treat.update(dt, time, this.ground);
    // Flavors count once they have landed, even when they change halfway.
    if (pile.busy && pile.phase !== 'drop') for (const i of this.chosen) this.used.flavors.add(i);
    this.zones[1].position.set(group.position.x, group.position.y - 1, group.position.z);

    for (let i = 0; i < 2; i++) if (machine.level(i) < .06) machine.setTank(i, this.tanks[i]);
    machine.update(dt, {flow: pile.flow, pulled: this.held ? .3 + .7 * this.strength : 0, height: treat.tall, filled: [0, 1].map(i => i < this.chosen.length && this.tankMatches(i))});
    shelves.update(dt, this.over, this.chosen, new Set(this.tool ? [this.tool.model] : []));
    this.look(dt);
  }

  private readonly shown = [new Color(-1, 0, 0), new Color(-1, 0, 0)];
  private tankMatches(i: number): boolean {
    if (this.shown[i].r < 0) this.shown[i].copy(this.tanks[i]);
    if (this.shown[i].equals(this.tanks[i])) return true;
    if (this.machine.level(i) < .06) { this.shown[i].copy(this.tanks[i]); return true; }
    return false;
  }

  private moveCone(dt: number): void {
    const {swap, treat} = this;
    if (!swap) return;
    swap.time += dt / (this.calm ? .18 : .5);
    const t = Math.min(1, swap.time), u = sweep(t), to = treat.group.position;
    swap.model.position.lerpVectors(swap.from, to, u);
    swap.model.position.y += Math.sin(t * Math.PI) * 4 * (1 - t * .4);
    swap.model.position.z += Math.sin(t * Math.PI) * 9;
    if (t < 1) return;
    this.scene.remove(swap.model);
    this.swap = undefined;
    this.containerIndex = swap.index;
    treat.setContainer(CONTAINER_ORDER[swap.index]);
    this.events.place++;
  }

  private moveTool(dt: number, time: number): void {
    const {tool, treat} = this;
    if (!tool) return;
    tool.time += dt;
    const {item, model} = tool, cone = treat.group.position;
    // What is in the jar slides down to its shoulder and jumps with every shake.
    const contents = model.userData.contents as Object3D | undefined;
    if (contents) contents.position.y += ((tool.mode !== 'back' && tool.tilt > 1.35 ? 1 + Math.min(.3, tool.speed * .005) * Math.sin(tool.time * 31) : 0) - contents.position.y) * ease(dt, 13);
    if (tool.mode === 'back') {
      const t = Math.min(1, tool.time / .42), u = sweep(t);
      model.position.lerpVectors(tool.from, item.home, u);
      model.quaternion.slerpQuaternions(tool.turned, down.identity(), u);
      if (t >= 1) { this.events.place++; this.putBack(); }
      return;
    }
    if (item.kind === 'container') {
      model.position.lerp(v.copy(tool.want).setZ(Math.max(tool.want.z, 6)), ease(dt, 22));
      return;
    }
    const long = item.kind === 'sauce', length = long ? SPOUT : JAR_MOUTH, spot = treat.aim(), reach = spot.radius, middle = cone.x + spot.x, top = cone.y + Math.max(2.5, treat.tall * (1 - .36 * treat.melt)) + 3;
    if (tool.mode === 'auto') {
      const span = long ? 3.1 : 2.2, t = tool.time - .55;
      // Sweep from side to side while the cone turns underneath.
      tool.want.set(middle + (t < 0 ? 5 : Math.cos(t * (long ? 5.4 : 6.6)) * reach * (long ? .92 : .5)), top + 1.2, FRONT);
      if (t > span) { this.send(tool); return; }
    }
    const aside = tool.want.x - middle, away = Math.min(Math.abs(aside), Math.abs(tool.want.x - cone.x)), close = away < LOOSE && tool.want.y > cone.y - 6, near = close && this.out > .9;
    w.copy(tool.want);
    if (close) {
      // Hold the opening over the ice cream, so that little falls past it.
      const most = reach * (long ? .92 : .45), free = sweep(clamp((away - CATCH) / (LOOSE - CATCH), 0, 1));
      w.x = (middle + most * Math.tanh(aside / most)) * (1 - free) + tool.want.x * free;
      w.z = cone.z + spot.z;
      w.y = clamp(w.y, top, top + 3.5);
    }
    v.copy(tool.mouth);
    tool.mouth.lerp(w, ease(dt, tool.mode === 'auto' ? 9 : 18));
    const moved = tool.mouth.distanceTo(v) / Math.max(dt, .001);
    tool.speed += (Math.min(90, moved) - tool.speed) * ease(dt, 9);
    const ready = near && Math.abs(tool.mouth.x - middle) < reach + .3 && tool.time > .3;
    tool.tilt += ((ready ? long ? Math.PI : 2.05 : near ? .5 : .12) - tool.tilt) * ease(dt, 10);
    model.quaternion.setFromEuler(euler.set(0, 0, long ? -tool.tilt : tool.tilt));
    model.position.copy(tool.mouth).sub(v.set(0, length, 0).applyQuaternion(model.quaternion));
    tool.pouring = ready && tool.tilt > (long ? 2.9 : 1.55);
    if (tool.pouring) treat.spin += ((long ? 1.5 : 1.25) - treat.spin) * ease(dt, 4);
    if (long) {
      const sauce = SAUCES[item.index];
      if (tool.pouring) {
        this.used.sauces.add(item.index);
        const from = {x: tool.mouth.x - cone.x, y: tool.mouth.y - cone.y, z: tool.mouth.z - cone.z + Math.sin(time * 2.7) * reach * .35};
        const tint = new Color().setRGB(sauce.color[0] / 255, sauce.color[1] / 255, sauce.color[2] / 255, 'srgb');
        treat.sauce.pour(dt, from, treat.angle, cone, this.ground(tool.mouth.x, FRONT) - cone.y, sauce.color, tint, time);
      } else treat.sauce.stop();
    } else if (tool.pouring) {
      this.used.toppings.add(item.index);
      tool.owed += dt * TOPPINGS[item.index].rate * (.75 + Math.min(2.6, tool.speed / 16));
      const c = Math.cos(treat.angle), s = Math.sin(treat.angle);
      for (; tool.owed >= 1; tool.owed--) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * Math.min(1.5, reach * .6), x = tool.mouth.x - cone.x + Math.cos(a) * r, z = tool.mouth.z - cone.z + Math.sin(a) * r;
        const vx = (Math.random() - .5) * 12, vz = (Math.random() - .5) * 12;
        upright(v.set(x * c - z * s, tool.mouth.y - cone.y - .2 - Math.random() * .5, x * s + z * c), treat.lean, treat.melt, v);
        treat.crumbs.drop(item.index, v.x, v.y, v.z, vx * c - vz * s, -30 - Math.random() * 30, vx * s + vz * c);
      }
    }
  }

  /** Frame the machine, the shelves or the cone for the current screen. */
  private look(dt: number): void {
    const {aim, camera, orbit, narrow} = this, {pile} = this.treat, tool = this.tool;
    const busy = pile.busy || (this.held && this.started), dressing = !!tool && tool.item.kind !== 'container' && tool.mode !== 'back' && (tool.pouring || tool.mode === 'auto');
    let y = narrow ? 26 : 23.6, high = narrow ? 23 : 27, wide = narrow ? 14.5 : 49, yaw = 0, pitch = .058, z = 0;
    if (narrow && this.out > .5) { y = 20; high = 19; z = 8; }
    if (!this.calm && (busy || dressing)) {
      if (busy) { y = 21.5; high = narrow ? 17.5 : 18.5; wide = narrow ? 11 : 22; yaw = .05; pitch = .09; }
      else { y = 22; high = 17.5; wide = narrow ? 11 : 24; z = 13; pitch = .13; }
    }
    const k = this.arriving ? ease(dt, 2.6) : 1;
    this.arriving = 1;
    aim.target.x = 0;
    aim.target.y += (y - aim.target.y) * k; aim.target.z += (z - aim.target.z) * k;
    aim.high += (high - aim.high) * k; aim.wide += (wide - aim.wide) * k; aim.yaw += (yaw - aim.yaw) * k; aim.pitch += (pitch - aim.pitch) * k;
    const half = Math.tan(camera.fov * Math.PI / 360), far = Math.max(aim.high / half, aim.wide / (half * camera.aspect)) / orbit.zoom;
    const a = aim.yaw + orbit.yaw, b = clamp(aim.pitch + orbit.pitch, .02, .7);
    camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(far).add(aim.target);
    camera.lookAt(aim.target);
  }

  /** Called when the visitor returns from the poster. */
  welcome(): void {
    this.scene.add(this.treat.group);
    this.treat.group.rotation.set(0, 0, 0);
    this.treat.place(0, FRONT_RIM, FRONT);
    this.treat.lightFrom(SUN);
    this.out = 1;
    this.wantFront = true;
  }
  get coneName(): string { return CONTAINERS[CONTAINER_ORDER[this.containerIndex]].name; }
}
