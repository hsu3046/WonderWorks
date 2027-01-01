// SPDX-License-Identifier: GPL-3.0-only
import { bounds, outcrops } from './habitat';
import { islands } from './layout';
import type { Obstacle } from './gait';
import { measures, specimens, tripods } from './specimens';
import { el } from './guide';

const stands = [...tripods, ...measures];
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

export class Visitor {
  constructor(
    public obstacles: Obstacle[],
    public outdoor = false,
  ) {}
  x = 0;
  z = 54.55;
  yaw = 0;
  pitch = 0.13;
  vx = 0;
  vz = 0;
  enter() {
    this.stop();
    this.x = 0;
    this.z = 54.55;
    this.yaw = 0;
    this.pitch = 0.13;
    if (innerWidth / innerHeight < 0.85) {
      this.z = 56;
      this.yaw = 0.38;
      this.pitch = 0.167;
    }
  }
  turn(yaw: number, pitch: number) {
    this.yaw += yaw;
    this.pitch = clamp(this.pitch + pitch, -1.28, 1.48);
  }
  stop() {
    this.vx = this.vz = 0;
  }
  step(seconds: number, side: number, forward: number, fast: boolean) {
    const speed = (fast ? 5.6 : 2.68) / Math.max(1, Math.hypot(side, forward));
    const a = Math.cos(this.yaw),
      b = Math.sin(this.yaw),
      blend = 1 - Math.exp(-17 * seconds);
    this.vx += ((a * side - b * forward) * speed - this.vx) * blend;
    this.vz += ((-b * side - a * forward) * speed - this.vz) * blend;
    this.x += this.vx * seconds;
    this.z += this.vz * seconds;
    this.keepClear();
  }
  keepClear() {
    this.x = this.outdoor ? clamp(this.x, -bounds.x, bounds.x) : clamp(this.x, -35.4, 35.4);
    this.z = this.outdoor ? clamp(this.z, -bounds.z, bounds.z) : clamp(this.z, -56.8, 56.9);
    for (const [x, z, r] of this.outdoor ? outcrops : islands) {
      const dx = this.x - x,
        dz = this.z - z;
      const length = Math.hypot(dx, dz);
      if (length < r + 0.39 && length > 0) {
        this.x = x + (dx * (r + 0.39)) / length;
        this.z = z + (dz * (r + 0.39)) / length;
      }
    }
    // Clear the tripod legs even when approaching a floodlight from behind.
    for (const [x, z] of this.outdoor ? [] : stands) {
      const dx = this.x - x,
        dz = this.z - z,
        len = Math.hypot(dx, dz);
      if (len < 0.72 && len > 0) {
        this.x = x + (dx * 0.72) / len;
        this.z = z + (dz * 0.72) / len;
      }
    }
    // A moving capsule follows each torso. The old display perimeter is walkable.
    for (const obstacle of this.obstacles) {
      if (!obstacle.width) continue;
      const sx = Math.sin(obstacle.angle),
        sz = Math.cos(obstacle.angle);
      const x = this.x - obstacle.x,
        z = this.z - obstacle.z;
      const dist = clamp(x * sx + z * sz, 0, obstacle.length);
      const dx = x - sx * dist,
        dz = z - sz * dist;
      const len = Math.hypot(dx, dz);
      if (len < obstacle.width && len > 0) {
        this.x += dx * (obstacle.width / len - 1);
        this.z += dz * (obstacle.width / len - 1);
      }
    }
    if (this.outdoor) return;
    for (const {
      label: [lx, lz, yaw],
    } of specimens) {
      const a = Math.cos(yaw),
        b = Math.sin(yaw);
      const d = clamp((this.x - lx) * a - (this.z - lz) * b, -0.595, 0.595);
      const dx = this.x - lx - a * d,
        dz = this.z - lz + b * d,
        distance = Math.hypot(dx, dz);
      if (distance < 0.47 && distance > 0) {
        this.x += dx * (0.47 / distance - 1);
        this.z += dz * (0.47 / distance - 1);
      }
    }
  }
}

export function gestures(
  canvas: HTMLCanvasElement,
  visitor: Visitor,
  pick: (x: number, y: number, open: boolean) => void,
  redraw: () => void,
) {
  const pointers = new Map<
    number,
    { x: number; y: number; ox: number; oy: number; drag: boolean; move: boolean }
  >();
  const stick = el('stick'),
    knob = stick.firstElementChild as HTMLElement;
  let side = 0,
    ahead = 0;
  const clear = () => {
    stick.hidden = true;
    side = ahead = 0;
  };
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    const x = e.clientX,
      y = e.clientY;
    pointers.set(e.pointerId, {
      x,
      y,
      ox: x,
      oy: y,
      drag: false,
      move: e.pointerType === 'touch' && x < innerWidth * 0.48,
    });
    el('hover').hidden = true;
    canvas.style.cursor = 'grabbing';
  };
  canvas.onpointermove = (e) => {
    const p = pointers.get(e.pointerId),
      x = e.clientX,
      y = e.clientY;
    if (!p) {
      if (e.pointerType === 'mouse') pick(x, y, false);
      return;
    }
    const u = x - p.ox,
      v = y - p.oy,
      len = Math.hypot(u, v);
    if (!p.drag && len < 6) return;
    p.drag = true;
    if (p.move) {
      side = u / Math.max(44, len);
      ahead = -v / Math.max(44, len);
      stick.hidden = false;
      stick.style.left = p.ox - 48 + 'px';
      stick.style.top = p.oy - 48 + 'px';
      knob.style.transform = 'translate(' + side * 33 + 'px,' + -ahead * 33 + 'px)';
    } else {
      const rate = 2.64 / Math.max(550, Math.min(innerWidth, innerHeight));
      visitor.turn((p.x - x) * rate, (p.y - y) * rate);
    }
    p.x = x;
    p.y = y;
    redraw();
  };
  const finish = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    canvas.style.cursor = 'grab';
    if (p.move) clear();
    if (e.type === 'pointerup' && !p.drag) pick(e.clientX, e.clientY, true);
  };
  canvas.onpointercancel = canvas.onlostpointercapture = canvas.onpointerup = finish;
  canvas.onpointerleave = () => {
    el('hover').hidden = true;
  };
  return {
    get side() {
      return side;
    },
    get ahead() {
      return ahead;
    },
    clear() {
      pointers.clear();
      clear();
    },
  };
}
