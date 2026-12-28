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
/** Ridges around the strand, how deep the grooves are, and how sharp. The ice cream is soft, so they are round. */
export const RIDGES = 8, GROOVE = .19, SHARP = .95;
/** The flow with the lever barely open and all the way down. 1 is the usual pour. */
export const TRICKLE = .35, GUSH = 1.4;
/** The tip turns a little on every lap, so the two flavors take turns facing the front. */
const ROLL = .37, SPEED = 9.8, CEILING = 13.2, TAU = Math.PI * 2;
/** Seconds of flow after the lever is let go, and how narrow a lap may get. */
const CLOSING = .5, TIGHT = .8;
/** The strand's last lap climbs to a point: how far it turns, and how tall it is for its thickness. */
const TWIRL = TAU * 1.2, PEAK = 3.2;

export type Phase = 'idle' | 'drop' | 'lay' | 'close' | 'pinch';
export type Shape = {
  /** Distance from the middle at the rim, and how high the swirl gets before it closes. */
  spread: number; peak: number;
};

const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Inner radius of a container at the rim, and how much it narrows for each centimeter down. */
export type Wall = {radius: number; narrow: number};
/**
 * Below the rim the ice cream spreads until it meets the wall. This is how much farther from the
 * axis it ends up at a height, for a ring of radius `r` whose middle is `far` from the axis.
 * The two versions must stay equal: one shapes the picture, the other what toppings land on.
 */
export const FILL = /* glsl */`
float fill(vec2 wall,float far,float y,float r){
  float grow=clamp((wall.x+wall.y*min(y,0.))/max(far+r*${LAID_WIDE.toFixed(3)},.6),1.,1.7);
  return mix(1.,grow,(1.-smoothstep(-.15,.75,y))*smoothstep(.2,.9,r));
}
`;
export function fill({radius, narrow}: Wall, far: number, y: number, r: number): number {
  const grow = clamp((radius + narrow * Math.min(y, 0)) / Math.max(far + r * LAID_WIDE, .6), 1, 1.7);
  return 1 + (grow - 1) * (1 - smooth(-.15, .75, y)) * smooth(.2, .9, r);
}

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
  /** No wall until there is a container. */
  wall: Wall = {radius: 0, narrow: 0};
  /** Nozzle opening relative to the rim of the cone. */
  nozzle: Point = {x: 0, y: 4.6, z: 0};
  colors: [readonly number[], readonly number[]] = [[255, 246, 226, 0], [255, 246, 226, 0]];
  /** Changes whenever `rings` or `tints` do. */
  version = 0;
  tintVersion = 0;
  /** Where the strand is landing now. */
  readonly landing: Point = {x: 0, y: 0, z: 0};
  /** How much the lever asks for, from TRICKLE to GUSH. */
  power = 1;
  /** What is flowing now. It follows `power` with a short delay. */
  flow = 0;
  /** Length poured so far, in centimeters. */
  poured = 0;
  /** Highest point of the ice cream above the rim. */
  top = 0;
  /** Off-center weight, as a fraction of the cone's width. */
  readonly balance = {x: 0, z: 0};

  private turn = 0;
  private radius = 0;
  /** How fast `radius` is changing. It never jumps, or the strand would bend at a sharp angle. */
  private drift = 0;
  /** How far the wall has pushed the lap away from the nozzle, back over the middle of the container. */
  private readonly slide = {x: 0, z: 0};
  /** A weak flow comes out thin and a strong one swells. */
  private width = THICK;
  private heading = 0;
  /** The way the strand is moving right now. `heading` follows it a little later. */
  private course = 0;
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

  private get body(): number { return THICK * (.7 + .3 * this.power); }
  /** The middle of the ice cream, which is not always the middle of the cone. */
  middle(out: Point): Point {
    const {x, z, mass} = this.moment;
    out.x = mass ? x / mass : 0; out.y = this.top * .6; out.z = mass ? z / mass : 0;
    return out;
  }
  /** Radius around a point where a drop from above always meets ice cream. */
  covered(x: number, z: number): number {
    const step = .25;
    for (let r = step; r < 5; r += step) for (let i = 0; i < 16; i++)
      if (this.field.height(x + Math.cos(i * TAU / 16) * r, z + Math.sin(i * TAU / 16) * r) < .4) return r - step;
    return 5;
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
    this.radius = this.drift = this.slide.x = this.slide.z = 0;
    this.width = this.body;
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
    const {field} = this, r = this.width * .55;
    let high = field.height(x, z), sum = 0;
    const heights = [high];
    for (let i = 0; i < 6; i++) {
      const h = field.height(x + Math.cos(i * TAU / 6) * r, z + Math.sin(i * TAU / 6) * r);
      heights.push(h);
      high = Math.max(high, h);
    }
    if (high === -Infinity) return this.landing.y - this.width * 1.4;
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
      const x = this.rings[i], y = this.rings[i + 1], z = this.rings[i + 2], wider = fill(this.wall, Math.hypot(x, z), y, r);
      this.field.add(x * wider, y, z * wider, r * LAID_WIDE * wider, r * LAID_TALL);
      this.top = Math.max(this.top, y + r * LAID_TALL);
    }
  }
  private paint(n: number): void {
    this.tints.set(this.colors[0], n * 4);
    this.tints.set(this.colors[1], (MAX + n) * 4);
  }

  /**
   * How far the strand runs along the surface before it rises to a height. A strand that turns
   * up more sharply than it is thick folds into itself, and the ridges tear at that spot.
   */
  private sweep(height: number): number { return 1.68 * Math.sqrt(Math.max(.6, height - this.landing.y) * this.width); }

  /** A smooth curve from the landing point up to `end`, written into the rings after `from`. */
  private hang(from: number, end: Point, lift: number, drag: number, width: (u: number) => number, laid: number): number {
    const {rings, landing: a} = this, dx = Math.cos(this.course) * drag, dz = Math.sin(this.course) * drag;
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

  /** Wind the hanging part around the middle, up to a point. `pull` goes from hanging to wound. */
  private twirl(from: number, pull: number, curl: number): void {
    const {rings, landing: a, apex} = this, wide = Math.hypot(a.x - apex.x, a.z - apex.z), start = Math.atan2(a.z - apex.z, a.x - apex.x);
    let x = a.x, y = a.y, z = a.z, s = this.travel;
    for (let n = 0; n < LIVE; n++) {
      const u = n / (LIVE - 1), i = (from + n) * STRIDE, angle = u * TWIRL, r = wide * (1 - Math.pow(u, 1.5)), bow = curl * u * u * u;
      const px = apex.x + Math.cos(start + angle) * r + Math.cos(start + 1) * bow, pz = apex.z + Math.sin(start + angle) * r + Math.sin(start + 1) * bow;
      const py = a.y + (apex.y - a.y) * u * (.3 + .7 * u) - bow * .3;
      rings[i] += (px - rings[i]) * pull; rings[i + 1] += (py - rings[i + 1]) * pull; rings[i + 2] += (pz - rings[i + 2]) * pull;
      s += Math.hypot(rings[i] - x, rings[i + 1] - y, rings[i + 2] - z);
      x = rings[i]; y = rings[i + 1]; z = rings[i + 2];
      rings[i + 4] += angle * pull; rings[i + 6] += angle * pull * ROLL; rings[i + 7] = s;
    }
  }

  /** The short stub that stays in the nozzle after the strand breaks. */
  private stub(from: number, length: number): number {
    const {rings, nozzle: o} = this;
    for (let n = 0; n < NUB; n++) {
      const u = n / (NUB - 1);
      rings.set([o.x, o.y - length * (1 - u), o.z, Math.min(THICK * .97, this.width) * Math.pow(u, .55), this.heading, 0, this.roll, this.travel + 6 + u * length], (from + n) * STRIDE);
      this.paint(from + n);
    }
    return from + NUB;
  }

  update(dt: number): void {
    if (this.phase === 'idle') return;
    this.time += dt;
    const {landing, nozzle} = this;
    this.width += (this.body - this.width) * (1 - Math.exp(-dt * 6));
    if (this.phase === 'drop') {
      this.flow += (this.power - this.flow) * (1 - Math.exp(-dt * 9));
      // Even a trickle falls at a fair speed.
      this.front += this.flow / this.power * (.6 + .4 * this.power) * SPEED * 1.5 * dt;
      const y = nozzle.y - this.front, rest = this.support(nozzle.x, nozzle.z) + this.width * .72;
      landing.x = nozzle.x; landing.z = nozzle.z; landing.y = Math.max(y, rest);
      const length = nozzle.y - landing.y;
      this.used = this.hang(this.count, nozzle, 1, 0, u => {
        const from = u * length;
        return Math.min(this.width, THICK) * Math.sqrt(clamp(1 - (1 - Math.min(1, from / THICK)) ** 2)) + 1e-4;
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
      const near = this.count ? this.rings[(this.count - 1) * STRIDE + 3] : this.width, far = Math.min(THICK * .97, this.width);
      this.used = this.hang(this.count, nozzle, .85, this.sweep(nozzle.y), u => near + (far - near) * smooth(0, .4, u), 1);
      if (this.phase === 'lay' && this.full) this.stop();
      if (this.phase === 'close' && this.time > CLOSING) {
        this.phase = 'pinch';
        this.time = 0;
        this.apex = {x: nozzle.x, y: landing.y + near * PEAK, z: nozzle.z};
      }
    } else {
      // The strand thins, breaks, and its loose end winds up into a peak.
      this.flow *= Math.exp(-dt * 12);
      const t = clamp(this.time / .6), pull = smooth(0, .8, t);
      const near = this.count ? this.rings[(this.count - 1) * STRIDE + 3] : this.width, thin = smooth(0, .55, t);
      this.used = this.hang(this.count, nozzle, .85, this.sweep(nozzle.y), u => near * (1 - thin * Math.pow(u, 1.15)) + 1e-4, 1);
      this.twirl(this.count, pull, smooth(.4, 1, t) * .4);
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
    this.flow += ((closing ? .78 : 1) * this.power - this.flow) * (1 - Math.exp(-dt * 7));
    const {spread, peak} = this.shape, {wall, slide} = this, level = landing.y;
    // Inside the container the lap follows the wall, even when the visitor holds the cone to one side.
    const inside = wall.radius ? 1 - smooth(0, 1, level) : 0, room = wall.radius + wall.narrow * Math.min(0, level) - this.width * LAID_WIDE;
    const open = Math.max(spread * (.5 + .5 * smooth(0, .8, level)) * (1 - Math.pow(clamp(level / peak), 1.35)), room * inside);
    slide.x += (-nozzle.x * inside - slide.x) * (1 - Math.exp(-dt * 7));
    slide.z += (-nozzle.z * inside - slide.z) * (1 - Math.exp(-dt * 7));
    const aim = closing ? Math.min(this.radius, 1.05) : Math.max(TIGHT, open);
    this.drift += ((aim - this.radius) * (closing ? 3.2 : 3.4 + 2.6 * inside) - this.drift) * (1 - Math.exp(-dt * 11));
    this.radius = Math.max(.05, this.radius + this.drift * dt);
    const speed = this.flow * SPEED;
    this.turn += Math.min(speed / Math.max(.9, this.radius), 8.4) * dt;
    const x = nozzle.x + slide.x + Math.cos(this.turn) * this.radius, z = nozzle.z + slide.z + Math.sin(this.turn) * this.radius;
    const rest = this.support(x, z) + this.width * LAID_TALL * .7;
    const y = landing.y + (rest - landing.y) * (1 - Math.exp(-dt * speed * .85));
    // The strand points the way it is being laid, including the visitor's own movement.
    const mx = x - landing.x, mz = z - landing.z, moved = Math.hypot(mx, mz);
    const swing = this.turn + Math.PI / 2;
    let to = moved > 1e-4 && this.radius > .3 ? Math.atan2(mz, mx) : swing;
    this.course = to;
    to += Math.round((this.heading - to) / TAU) * TAU;
    this.heading += (to - this.heading) * (1 - Math.exp(-dt * 22));
    const before = this.fed;
    this.fed += speed * dt;
    const stretch = clamp(Math.sqrt(speed * dt / Math.max(1e-4, Math.hypot(moved, y - landing.y))), .74, 1.08);
    for (let next = STEP; next <= this.fed && this.count < MAX - LIVE - NUB; next += STEP) {
      const t = clamp((next - before) / Math.max(1e-5, this.fed - before));
      // Only the loose end of a new strand is round. `time` starts over when the lever is let go.
      const start = closing ? 1 : Math.min(1, this.time * SPEED / (THICK * 1.4)), round = Math.sqrt(1 - (1 - start) ** 2);
      this.commit(landing.x + mx * t, landing.y + (y - landing.y) * t, landing.z + mz * t,
        this.width * Math.max(.001, round) * stretch * (closing ? 1 - .2 * smooth(0, CLOSING, this.time) : 1));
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
