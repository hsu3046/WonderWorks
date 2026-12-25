// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Field, type Point} from './field.ts';

/**
 * One strand of soft serve, from the first drop in the cone to the metal of the nozzle.
 * The strand is a chain of rings. Rings that have landed stay where they are, and the last
 * LIVE rings are the part still hanging in the air. The shader turns each ring into a ridged
 * outline, so this file only decides where the middle of the strand goes.
 */
export const STEP = .15, LIVE = 56, NUB = 14, MAX = 1200, STRIDE = 8;
/** Radius of the strand as it leaves the nozzle. */
export const THICK = 1.2;
export const LAID_WIDE = 1.07, LAID_TALL = .82;
/** The tip turns a little on every lap, so the two flavors take turns facing the front. */
const ROLL = .37, SPEED = 9.8, CEILING = 13.2, TAU = Math.PI * 2;

export type Phase = 'idle' | 'drop' | 'lay' | 'close' | 'pinch';
export type Shape = {
  /** Distance from the middle at the rim, and how high the swirl gets before it closes. */
  spread: number; peak: number;
};

const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export class Pile {
  /** x, y, z, radius, heading, how far it has settled, turn of the tip, length along the strand. */
  readonly rings = new Float32Array(MAX * STRIDE);
  /** Two flavors for each ring, with the amount of specks in the fourth byte. */
  readonly tints = new Uint8Array(MAX * 8);
  readonly field = new Field();
  /** Landed rings, then those in use including the hanging ones. */
  count = 0;
  used = 0;
  phase: Phase = 'idle';
  shape: Shape = {spread: 2.3, peak: 9};
  /** Nozzle opening relative to the rim of the cone. */
  nozzle: Point = {x: 0, y: 4.6, z: 0};
  colors: [readonly number[], readonly number[]] = [[255, 246, 226, 0], [255, 246, 226, 0]];
  /** Changes whenever `rings` or `tints` do. */
  version = 0;
  tintVersion = 0;
  /** Where the strand is landing now. */
  readonly landing: Point = {x: 0, y: 0, z: 0};
  /** Fraction of full flow. */
  flow = 0;
  /** Length poured so far, in centimeters. */
  poured = 0;
  /** Highest point of the ice cream above the rim. */
  top = 0;
  /** Off-center weight, as a fraction of the cone's width. */
  readonly balance = {x: 0, z: 0};

  private turn = 0;
  private radius = 0;
  private heading = 0;
  private fed = 0;
  private time = 0;
  private front = 0;
  private travel = 0;
  private waiting: number[] = [];
  private moment = {x: 0, z: 0, mass: 0};
  private apex: Point = {x: 0, y: 0, z: 0};
  /** Where the last strand landed, for when the next one is taken back. */
  private readonly last: Point = {x: 0, y: 0, z: 0};

  clear(): void {
    this.count = this.used = 0;
    this.phase = 'idle';
    this.flow = this.poured = this.top = this.turn = this.radius = this.fed = this.travel = this.landing.y = 0;
    this.waiting = [];
    this.moment = {x: 0, z: 0, mass: 0};
    this.balance.x = this.balance.z = 0;
    this.field.clear();
    this.version++;
    this.tintVersion++;
  }

  /** How far the tip has turned. */
  get roll(): number { return this.turn * ROLL; }
  get busy(): boolean { return this.phase !== 'idle'; }
  /** A strand still falling says nothing about the height of the ice cream. */
  get full(): boolean { return this.phase !== 'drop' && (this.count > MAX - LIVE - NUB - 60 || this.landing.y > Math.min(CEILING, this.nozzle.y - 2.1)); }

  start(): void {
    if (this.phase !== 'idle' || this.full) return;
    this.phase = 'drop';
    Object.assign(this.last, this.landing);
    this.front = 0;
    this.time = 0;
    this.fed = 0;
    this.radius = 0;
    // A second pour starts a new strand. Two rings of no width hide the jump.
    this.travel += 2;
  }
  stop(): void {
    if (this.phase === 'drop') {
      // Nothing has landed yet, so pull the strand back into the nozzle.
      this.phase = 'idle';
      this.flow = 0;
      Object.assign(this.landing, this.last);
      this.used = this.count;
      this.version++;
    } else if (this.phase === 'lay') {
      this.phase = 'close';
      this.time = 0;
    }
  }

  /** Average surface height under the strand. An unsupported side sags instead of dropping. */
  private support(x: number, z: number): number {
    const {field} = this, r = THICK * .55;
    let high = field.height(x, z), sum = 0;
    const heights = [high];
    for (let i = 0; i < 6; i++) {
      const h = field.height(x + Math.cos(i * TAU / 6) * r, z + Math.sin(i * TAU / 6) * r);
      heights.push(h);
      high = Math.max(high, h);
    }
    if (high === -Infinity) return this.landing.y - THICK * 1.4;
    for (const h of heights) sum += Math.max(h, high - 1.1);
    return sum / heights.length;
  }

  private commit(x: number, y: number, z: number, radius: number): void {
    const i = this.count * STRIDE, {rings} = this;
    rings.set([x, y, z, radius, this.heading, 1, this.roll, this.travel], i);
    this.paint(this.count);
    this.count++;
    this.travel += STEP;
    this.poured += STEP;
    this.waiting.push(this.count - 1);
    const mass = radius * radius;
    this.moment.mass += mass;
    this.moment.x += mass * x;
    this.moment.z += mass * z;
    this.balance.x = this.moment.x / (this.moment.mass + 25);
    this.balance.z = this.moment.z / (this.moment.mass + 25);
    // The strand must not rest on the part of itself that has only just landed.
    this.absorb(17);
  }
  private absorb(keep: number): void {
    while (this.waiting.length > keep) {
      const n = this.waiting.shift()!, i = n * STRIDE, r = this.rings[i + 3];
      if (n % 3 || r < .12) continue;
      this.field.add(this.rings[i], this.rings[i + 1], this.rings[i + 2], r * LAID_WIDE, r * LAID_TALL);
      this.top = Math.max(this.top, this.rings[i + 1] + r * LAID_TALL);
    }
  }
  private paint(n: number): void {
    this.tints.set(this.colors[0], n * 4);
    this.tints.set(this.colors[1], (MAX + n) * 4);
  }

  /** A smooth curve from the landing point up to `end`, written into the rings after `from`. */
  private hang(from: number, end: Point, lift: number, drag: number, width: (u: number) => number, laid: number): number {
    const {rings, landing: a} = this, dx = Math.cos(this.heading) * drag, dz = Math.sin(this.heading) * drag;
    const rise = Math.max(.4, end.y - a.y) * lift;
    let x = a.x, y = a.y, z = a.z, s = this.travel;
    for (let n = 0; n < LIVE; n++) {
      const u = n / (LIVE - 1), v = u * u, w = v * u;
      const h0 = 2 * w - 3 * v + 1, h1 = w - 2 * v + u, h2 = 3 * v - 2 * w, h3 = w - v;
      // While the first drop is still falling there is nothing to bend toward.
      const px = h0 * a.x + h1 * dx + h2 * end.x, pz = h0 * a.z + h1 * dz + h2 * end.z;
      const py = h0 * a.y + h1 * (drag ? 0 : rise) + h2 * end.y + h3 * rise;
      s += Math.hypot(px - x, py - y, pz - z);
      x = px; y = py; z = pz;
      const soft = laid * (1 - smooth(0, .3, u));
      rings.set([px, py, pz, width(u), this.heading, soft, this.roll, s], (from + n) * STRIDE);
      this.paint(from + n);
    }
    return from + LIVE;
  }

  /** The short stub that stays in the nozzle after the strand breaks. */
  private stub(from: number, length: number): number {
    const {rings, nozzle: o} = this;
    for (let n = 0; n < NUB; n++) {
      const u = n / (NUB - 1);
      rings.set([o.x, o.y - length * (1 - u), o.z, THICK * .97 * Math.pow(u, .55), this.heading, 0, this.roll, this.travel + 6 + u * length], (from + n) * STRIDE);
      this.paint(from + n);
    }
    return from + NUB;
  }

  update(dt: number): void {
    if (this.phase === 'idle') return;
    this.time += dt;
    const {landing, nozzle} = this;
    if (this.phase === 'drop') {
      this.flow += (1 - this.flow) * (1 - Math.exp(-dt * 9));
      this.front += this.flow * SPEED * 1.5 * dt;
      const y = nozzle.y - this.front, rest = this.support(nozzle.x, nozzle.z) + THICK * .72;
      landing.x = nozzle.x; landing.z = nozzle.z; landing.y = Math.max(y, rest);
      const length = nozzle.y - landing.y;
      this.used = this.hang(this.count, nozzle, 1, 0, u => {
        const from = u * length;
        return THICK * Math.sqrt(clamp(1 - (1 - Math.min(1, from / THICK)) ** 2)) + 1e-4;
      }, 0);
      if (y <= rest) { this.phase = 'lay'; this.time = 0; this.radius = .05; }
      this.version++;
      this.tintVersion++;
      return;
    }
    if (this.phase === 'lay' || this.phase === 'close') {
      // Small steps keep each lap round, whatever the frame rate.
      const steps = Math.max(1, Math.ceil(dt * 300));
      this.time -= dt;
      for (let i = 0; i < steps; i++) this.lay(dt / steps);
      const near = this.count ? this.rings[(this.count - 1) * STRIDE + 3] : THICK;
      const drag = this.phase === 'close' ? 1.9 - 1.3 * smooth(0, .6, this.time) : 1.9 * this.flow;
      this.used = this.hang(this.count, nozzle, .85, drag, u => near + (THICK * .97 - near) * smooth(0, .4, u), 1);
      if (this.phase === 'lay' && this.full) this.stop();
      if (this.phase === 'close' && this.time > .62) {
        this.phase = 'pinch';
        this.time = 0;
        this.apex = {x: landing.x * .4 + nozzle.x * .6, y: landing.y + 2.5, z: landing.z * .4 + nozzle.z * .6};
      }
    } else {
      // The strand thins, breaks, and its loose end falls over into a small curl.
      this.flow *= Math.exp(-dt * 12);
      const t = clamp(this.time / .5), pull = smooth(0, .7, t), curl = smooth(.35, 1, t) * .75;
      const reach = (nozzle.y - landing.y) * (1 - pull) + (this.apex.y - landing.y) * pull;
      const end = {
        x: nozzle.x + (this.apex.x - nozzle.x) * pull + Math.cos(this.heading + 1) * curl,
        y: landing.y + reach - curl * .35, z: nozzle.z + (this.apex.z - nozzle.z) * pull + Math.sin(this.heading + 1) * curl,
      };
      const near = this.count ? this.rings[(this.count - 1) * STRIDE + 3] : THICK, thin = smooth(0, .55, t);
      this.used = this.hang(this.count, end, .8, .6 - pull * .25, u => near * (1 - thin * Math.pow(u, 1.25)) + 1e-4, 1);
      if (pull > .3) {
        // Hide the join between the peak and the stub with rings of no width.
        this.rings[(this.used - 1) * STRIDE + 3] = 0;
        this.used = this.stub(this.used, 1.1 * (1 - smooth(.3, 1, t)));
        this.rings[(this.used - NUB) * STRIDE + 3] = 0;
      }
      if (t >= 1) this.finish();
    }
    this.version++;
    this.tintVersion++;
  }

  private lay(dt: number): void {
    this.time += dt;
    const {landing, nozzle} = this;
    const closing = this.phase === 'close';
    this.flow += ((closing ? .78 : 1) - this.flow) * (1 - Math.exp(-dt * 7));
    const {spread, peak} = this.shape, level = landing.y;
    const open = spread * (.5 + .5 * smooth(0, .8, level)) * (1 - Math.pow(clamp(level / peak), 1.35));
    const aim = closing ? .1 : Math.max(.6, open);
    this.radius += (aim - this.radius) * (1 - Math.exp(-dt * (closing ? 5.5 : 3.4)));
    const speed = this.flow * SPEED;
    this.turn += Math.min(speed / Math.max(.9, this.radius), 8.4) * dt;
    const x = nozzle.x + Math.cos(this.turn) * this.radius, z = nozzle.z + Math.sin(this.turn) * this.radius;
    const rest = this.support(x, z) + THICK * LAID_TALL * .7;
    const y = landing.y + (rest - landing.y) * (1 - Math.exp(-dt * speed * .85));
    // The strand points the way it is being laid, including the visitor's own movement.
    const mx = x - landing.x, mz = z - landing.z, moved = Math.hypot(mx, mz);
    const swing = this.turn + Math.PI / 2;
    let to = moved > 1e-4 && this.radius > .3 ? Math.atan2(mz, mx) : swing;
    to += Math.round((this.heading - to) / TAU) * TAU;
    this.heading += (to - this.heading) * (1 - Math.exp(-dt * 22));
    const before = this.fed;
    this.fed += speed * dt;
    const stretch = clamp(Math.sqrt(speed * dt / Math.max(1e-4, Math.hypot(moved, y - landing.y))), .74, 1.08);
    for (let next = STEP; next <= this.fed && this.count < MAX - LIVE - NUB; next += STEP) {
      const t = clamp((next - before) / Math.max(1e-5, this.fed - before));
      const start = Math.min(1, this.time * SPEED / (THICK * 1.4)), round = Math.sqrt(1 - (1 - start) ** 2);
      this.commit(landing.x + mx * t, landing.y + (y - landing.y) * t, landing.z + mz * t,
        THICK * Math.max(.001, round) * stretch * (closing ? 1 - .16 * smooth(0, .5, this.time) : 1));
    }
    this.fed %= STEP;
    landing.x = x; landing.y = y; landing.z = z;
  }

  private finish(): void {
    // The peak becomes ordinary landed ice cream. The stub stays with the nozzle.
    for (let n = 0; n < LIVE; n++) this.waiting.push(this.count + n);
    this.count += LIVE;
    this.used = this.count;
    this.travel = this.rings[(this.count - 1) * STRIDE + 7];
    this.absorb(0);
    this.phase = 'idle';
    this.flow = 0;
  }
}
