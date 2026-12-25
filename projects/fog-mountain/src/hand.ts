// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What a mouse, a finger or two fingers do: part the fog, look round, come closer.
import {Raycaster, Vector2, Vector3} from 'three';
import type {View} from './view';
import type {World} from './world';

/** Seconds that a stroke goes on after the hand lets go. A quick one may begin and end between two frames. */
const FOLLOW = .16;

export class Hand {
  /** Metres a second of the hand in the fog, and where it is on the screen: -1 left, 1 right. */
  sweep = 0;
  side = 0;
  private task: 'look' | 'part' | null = null;
  private readonly fingers = new Map<number, Vector2>();
  private readonly ray = new Raycaster();
  private readonly at = new Vector3();
  private readonly goal = new Vector3();
  private readonly speed = new Vector3();
  private reach = 12;
  private lead = -1;
  private spread = 0;
  private follow = 0;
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

  /** Where the line of sight meets the fog, if it does so before the ground. */
  private meet(x: number, y: number): {place: Vector3; far: number} | null {
    const box = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new Vector2((x - box.left) / box.width * 2 - 1, 1 - (y - box.top) / box.height * 2), this.view.camera);
    const {origin, direction} = this.ray.ray, p = new Vector3(), {land, fog} = this.world;
    for (let t = 1; t < 900; t += .4 + t * .02) {
      p.copy(origin).addScaledVector(direction, t);
      const ground = land.map(p.x, p.z), top = fog.top(p.x, p.z);
      if (p.y < top && top > ground + 1.5) return {place: p, far: t};
      if (p.y < ground) return null;
    }
    return null;
  }

  private readonly down = (event: PointerEvent): void => {
    this.canvas.setPointerCapture(event.pointerId);
    this.fingers.set(event.pointerId, new Vector2(event.clientX, event.clientY));
    if (this.fingers.size > 1) {
      // A second finger turns whatever the first one was doing into looking.
      this.let();
      this.task = 'look';
      this.spread = this.gap();
      return;
    }
    this.lead = event.pointerId;
    this.task = 'look';
    const fog = event.button || event.shiftKey || event.ctrlKey || event.altKey || !this.playing() ? null : this.meet(event.clientX, event.clientY);
    if (fog) {
      this.task = 'part';
      this.at.copy(fog.place);
      this.goal.copy(fog.place);
      this.speed.set(0, 0, 0);
      this.follow = 0;
      // A hand looks as large far away as it does nearby.
      this.reach = Math.max(7, Math.min(34, fog.far * .085));
    }
    this.sideOf(event.clientX);
    this.canvas.style.cursor = this.task === 'part' ? 'default' : 'grabbing';
  };
  private readonly move = (event: PointerEvent): void => {
    const finger = this.fingers.get(event.pointerId);
    if (!finger) return;
    const dx = event.clientX - finger.x, dy = event.clientY - finger.y;
    finger.set(event.clientX, event.clientY);
    if (this.task === 'look') {
      const share = this.fingers.size, k = 3 / Math.max(420, Math.min(innerWidth, innerHeight));
      this.view.turn(dx * k / share, dy * k * .8 / share);
      if (share > 1) {
        const gap = this.gap();
        if (gap > 20 && this.spread > 20) this.view.zoom(this.spread / gap);
        this.spread = gap;
      }
      return;
    }
    if (event.pointerId !== this.lead || !this.task) return;
    this.sideOf(event.clientX);
    // The hand stays at the height where it went in, so it does not jump over a ridge.
    const box = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new Vector2((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2), this.view.camera);
    const {origin, direction} = this.ray.ray, far = (this.at.y - origin.y) / direction.y;
    if (far > 0 && far < 1200) this.goal.copy(origin).addScaledVector(direction, far);
  };
  private readonly up = (event: PointerEvent): void => {
    if (!this.fingers.delete(event.pointerId)) return;
    if (this.fingers.size === 1) { this.spread = 0; return; }
    this.let();
    this.canvas.style.cursor = '';
  };
  private let(): void {
    if (this.task === 'part') this.follow = FOLLOW;
    this.task = null;
  }
  private gap(): number {
    const [a, b] = [...this.fingers.values()];
    return a && b ? a.distanceTo(b) : 0;
  }
  private sideOf(x: number): void { this.side = Math.max(-1, Math.min(1, x / innerWidth * 2 - 1)); }

  /** Once a frame, before the fog moves. */
  update(seconds: number): void {
    const {world: {fog}} = this, held = this.task === 'part';
    if (!held && !this.follow || !seconds) {
      this.sweep = 0;
      fog.touch(0, 0, 1, 0, 0, 0);
      return;
    }
    if (!held) this.follow = Math.max(0, this.follow - seconds);
    const before = this.at.clone(), {reach} = this;
    this.at.lerp(this.goal, 1 - Math.exp(-seconds * 12));
    const now = this.at.clone().sub(before).divideScalar(seconds).setY(0).clampLength(0, reach * 5);
    this.speed.lerp(now, 1 - Math.exp(-seconds * 14));
    this.sweep = this.speed.length() / reach;
    fog.touch(this.at.x, this.at.z, reach, .55 + Math.min(1, this.sweep * .4), this.speed.x * .22, this.speed.z * .22);
  }
}
