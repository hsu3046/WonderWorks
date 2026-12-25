// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What a mouse, a finger or two fingers do: stir the water, slide a rock, look round, come closer.
import {Raycaster, Vector2, Vector3} from 'three';
import {across, ground, surface} from './land.ts';
import type {Rock} from './stones';
import type {View} from './view';
import type {World} from './world';

type Task = {kind: 'look'} | {kind: 'stir'} | {kind: 'rock'; rock: Rock; grip: Vector3; height: number};

/** Seconds that a stroke goes on after the hand lets go. A quick one may begin and end between two frames. */
const FOLLOW = .16;

export class Hand {
  /** Changes since the last frame, for the sound. */
  strokes = 0;
  knocks = 0;
  /** Metres a second of the hand in the water, and where it is on the screen: -1 left, 1 right. */
  sweep = 0;
  side = 0;
  private task: Task | null = null;
  private readonly fingers = new Map<number, Vector2>();
  private readonly ray = new Raycaster();
  private readonly at = new Vector3();
  private readonly goal = new Vector3();
  private readonly speed = new Vector3();
  private lead = -1;
  private plunge = 0;
  private follow = 0;
  private spread = 0;
  private readonly canvas: HTMLCanvasElement;
  private readonly world: World;
  private readonly view: View;
  private readonly playing: () => boolean;

  constructor(canvas: HTMLCanvasElement, world: World, view: View, playing: () => boolean) {
    this.canvas = canvas;
    this.world = world;
    this.view = view;
    this.playing = playing;
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(name, this.up);
    canvas.addEventListener('contextmenu', event => event.preventDefault());
    canvas.addEventListener('wheel', event => {
      event.preventDefault();
      view.zoom(Math.exp(Math.max(-60, Math.min(60, event.deltaY * (event.deltaMode ? 20 : 1))) * (event.ctrlKey ? .012 : .0022)));
    }, {passive: false});
  }

  private aim(x: number, y: number): void {
    const box = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new Vector2((x - box.left) / box.width * 2 - 1, 1 - (y - box.top) / box.height * 2), this.view.camera);
  }
  /** Where the ray meets the land or the water. */
  private meet(): {place: Vector3; far: number; wet: boolean} | null {
    const {origin, direction} = this.ray.ray, p = new Vector3(), top = (x: number, z: number) => Math.max(ground(x, z), surface(x));
    let last = 0;
    for (let t = .4; t < 95; t += .12 + t * .02) {
      p.copy(origin).addScaledVector(direction, t);
      if (p.y > top(p.x, p.z)) { last = t; continue; }
      let high = t;
      for (let i = 0; i < 12; i++) {
        const middle = (last + high) / 2;
        p.copy(origin).addScaledVector(direction, middle);
        if (p.y > top(p.x, p.z)) last = middle; else high = middle;
      }
      return {place: p, far: high, wet: surface(p.x) > ground(p.x, p.z) + .03 && Math.abs(across(p.x, p.z)) < 1.15 && Math.abs(p.x) < 37};
    }
    return null;
  }
  private choose(x: number, y: number): Task {
    this.aim(x, y);
    const land = this.meet(), stone = this.world.stones.strike(this.ray);
    if (stone && (!land || stone.far < land.far + stone.rock.size * 1.5) && stone.far < 60) {
      const height = this.ray.ray.origin.y + this.ray.ray.direction.y * stone.far;
      const grip = this.ray.ray.at(stone.far, new Vector3()).sub(new Vector3(stone.rock.x, 0, stone.rock.z));
      return {kind: 'rock', rock: stone.rock, grip, height};
    }
    if (land?.wet && this.playing()) {
      this.at.copy(land.place);
      this.goal.copy(land.place);
      return {kind: 'stir'};
    }
    return {kind: 'look'};
  }

  private readonly down = (event: PointerEvent): void => {
    this.canvas.setPointerCapture(event.pointerId);
    this.fingers.set(event.pointerId, new Vector2(event.clientX, event.clientY));
    if (this.fingers.size > 1) {
      // A second finger turns whatever the first one was doing into looking.
      this.let();
      this.task = {kind: 'look'};
      this.spread = this.gap();
      return;
    }
    this.lead = event.pointerId;
    this.task = event.button || event.shiftKey || event.ctrlKey || event.altKey ? {kind: 'look'} : this.choose(event.clientX, event.clientY);
    if (this.task.kind === 'stir') { this.strokes++; this.plunge = .16; this.follow = 0; this.speed.set(0, 0, 0); }
    this.sideOf(event.clientX);
    this.canvas.style.cursor = this.task.kind === 'stir' ? 'default' : 'grabbing';
  };
  private readonly move = (event: PointerEvent): void => {
    const finger = this.fingers.get(event.pointerId);
    if (!finger) {
      if (event.pointerType === 'mouse' && !event.buttons) this.hover(event);
      return;
    }
    const dx = event.clientX - finger.x, dy = event.clientY - finger.y;
    finger.set(event.clientX, event.clientY);
    const {task} = this;
    if (!task) return;
    if (task.kind === 'look') {
      const share = this.fingers.size, k = 3.4 / Math.max(420, Math.min(innerWidth, innerHeight));
      this.view.turn(dx * k / share, dy * k * .8 / share);
      if (share > 1) {
        const gap = this.gap();
        if (gap > 20 && this.spread > 20) this.view.zoom(this.spread / gap);
        this.spread = gap;
      }
      return;
    }
    if (event.pointerId !== this.lead) return;
    this.sideOf(event.clientX);
    this.aim(event.clientX, event.clientY);
    if (task.kind === 'stir') {
      const land = this.meet();
      if (land) this.goal.copy(land.place);
      return;
    }
    // Slide the rock along a level plane through the point that was gripped.
    const {origin, direction} = this.ray.ray, far = (task.height - origin.y) / direction.y;
    if (!(far > 0) || far > 90) return;
    const spot = origin.clone().addScaledVector(direction, far).sub(task.grip);
    if (this.world.stones.move(task.rock, spot.x, spot.z)) { this.dirty = true; this.view.moved = true; }
  };
  private readonly up = (event: PointerEvent): void => {
    if (!this.fingers.delete(event.pointerId)) return;
    if (this.fingers.size === 1) { this.spread = 0; return; }
    this.let();
    this.canvas.style.cursor = '';
  };
  /** The held rock has moved: since the last frame, and before it. */
  private dirty = false;
  private slid = false;
  private let(): void {
    if (this.task?.kind === 'rock' && (this.dirty || this.slid)) { this.world.settleRocks(true); this.view.moved = true; this.knocks++; }
    if (this.task?.kind === 'stir') this.follow = FOLLOW;
    this.dirty = this.slid = false;
    this.task = null;
  }
  private gap(): number {
    const [a, b] = [...this.fingers.values()];
    return a && b ? a.distanceTo(b) : 0;
  }
  private sideOf(x: number): void { this.side = Math.max(-1, Math.min(1, x / innerWidth * 2 - 1)); }
  private resting = 0;
  private hover(event: PointerEvent): void {
    if (event.timeStamp - this.resting < 90) return;
    this.resting = event.timeStamp;
    this.aim(event.clientX, event.clientY);
    this.canvas.style.cursor = this.world.stones.strike(this.ray) ? 'grab' : '';
  }

  /** Once a frame, before the river moves. */
  update(seconds: number): void {
    const {world: {river}} = this, held = this.task?.kind === 'stir';
    if (this.dirty) { this.dirty = false; this.slid = true; this.world.settleRocks(false); }
    if (!held && !this.follow || !seconds) {
      this.sweep = 0;
      river.touch(0, 0, 1, 0, 0, 0);
      return;
    }
    // The hand follows the pointer closely but not at once, so that a flick does not tear the water.
    const before = this.at.clone();
    this.at.lerp(this.goal, 1 - Math.exp(-seconds * 16));
    const now = this.at.clone().sub(before).divideScalar(seconds).setY(0).clampLength(0, 7);
    this.speed.lerp(now, 1 - Math.exp(-seconds * 20));
    this.sweep = this.speed.length();
    this.plunge = Math.max(0, this.plunge - seconds);
    if (!held) this.follow = Math.max(0, this.follow - seconds);
    const press = (this.plunge ? 2.4 : .35) + .22 * this.sweep;
    river.touch(this.at.x, this.at.z, .62, press, this.speed.x * 7, this.speed.z * 7);
  }
}
