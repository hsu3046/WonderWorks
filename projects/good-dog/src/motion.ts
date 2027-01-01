// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// How the dog moves. No clips: every foot is planted on the real ground and stays there until it
// lifts, the legs are solved from hip to foot, and the body rides on top of them.
import * as T from 'three';
import { mix, smooth } from './env';
import type { Dog } from './dog';

const TAU = Math.PI * 2, X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
/** Shortest way round from one heading to another. */
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

type Bend = readonly [pitch: number, yaw: number, roll: number];
interface Leg {
  side: 1 | -1; front: boolean; upper: string; lower: string; ankle: string; toe: string; root: string;
  l1: number; l2: number; home: T.Vector2; walk: number; trot: number; gallop: number;
  phase: number; down: boolean; at: T.Vector3; from: T.Vector3; start: number; pitch: number; stretch: number;
}
export interface Wish { x: number; z: number; run: boolean; lie: boolean }
/** The pond as the dog feels it: the level of the water and how deep it is. */
export interface Pool { level: number; depth(x: number, z: number): number }
/** Deeper than this the paws lose the bed and the dog swims. */
export const FLOAT = .205;
export interface Stamp { x: number; z: number; r: number; force: number; vx: number; vz: number }

/** A value on a spring: ears, tail and coat overshoot a little and come back. */
class Spring { v = 0; constructor(public x = 0, readonly k = 120, readonly c = 11) {} to(goal: number, dt: number): number { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((goal - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }

export class Motion {
  readonly at = new T.Vector3(); yaw = Math.PI; speed = 0; turn = 0;
  /** 0 stands, 1 lies on its belly. */
  rest = 0;
  /** Lying, 0 has the hind legs folded beside the belly and 1 has them stretched out behind, for each side. */
  readonly sprawl: [left: number, right: number] = [0, 0]; private sprawling = false; private change = 0;
  readonly legs: Leg[]; readonly stamps: Stamp[] = [];
  /** Which foot touched the ground in this frame, for sound: strength from 0 to 1. */
  step = 0;
  /** 0 on land, 1 when the water carries the dog. */
  swim = 0;
  /** How wet the coat is, and up to which height. */
  soak = 0; private line = 0; private shook = true;
  /** Something worth watching, in the world. */
  interest: T.Vector3 | null = null;
  /** What it looks at now: a pointing hand or a ball. The head goes first, and the body follows when the neck cannot turn so far. */
  gaze: T.Vector3 | null = null;
  /** Wet and on dry land: it shakes itself before anything else. */
  get drying(): boolean { return this.mood === 'shake' || (!this.shook && this.soak > .25 && this.pool.depth(this.at.x, this.at.z) < .02); }
  private facing = false; private strain = 0; private smelling = 0;
  /** Put the nose down to what lies in front. */
  smell(seconds: number): void { this.smelling = seconds; }
  /** How far it cocks its head at what it looks at. */
  tilt = 0;
  /** 1 asks for a game: chest on the ground, tail in the air. */
  bow = 0; private bowed = 0;
  /** A front paw that scrapes at a thing three times, from the outside in. `tapped` is the force with which it lands in this frame. */
  tapped = 0; private readonly paw = { to: null as T.Vector3 | null, side: 1, time: 9, up: 0 };
  /** Inwards for the paw that scrapes, in the world. */
  get inward(): T.Vector2 { return new T.Vector2(-this.paw.side * Math.cos(this.yaw), this.paw.side * Math.sin(this.yaw)); }
  /** Face a thing squarely, however small the turn. */
  square = false;
  tap(to: T.Vector3): void { const dx = to.x - this.at.x, dz = to.z - this.at.z; Object.assign(this.paw, { to, side: dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw) < 0 ? -1 : 1, time: 0 }); }
  get shaking(): number { return Math.abs(this.shake); }
  private readonly names: string[]; private readonly parent: Record<string, string | null> = {};
  private readonly turnAtRest: Record<string, T.Quaternion> = {}; private readonly D: Record<string, T.Quaternion> = {}; private readonly P: Record<string, T.Vector3> = {};
  private readonly armature = new T.Matrix4(); private readonly armatureTurn = new T.Quaternion();
  private phase = 0; private time = 0; private wasSpeed = 0; private settle = 0; private still = .3;
  private readonly look = { yaw: new Spring(0, 46, 11), pitch: new Spring(0, 46, 11), neck: new Spring(0, 34, 10), roll: new Spring(0, 40, 9), low: new Spring(0, 34, 10) };
  private readonly ears = [new Spring(0, 210, 9), new Spring(0, 210, 9)]; private readonly earBack = new Spring(0, 120, 9);
  private readonly drag = [new Spring(0, 70, 7), new Spring(0, 90, 7), new Spring(0, 70, 7)]; private readonly wag = new Spring(.3, 12, 7); private readonly tailDrop = new Spring(0, 30, 8); private readonly lean = new Spring(0, 40, 10); private readonly bend = new Spring(0, 40, 11);
  private follow = false; private headY = 0; private headV = 0; private mood: 'watch' | 'look' | 'sniff' | 'shake' | 'tilt' = 'watch'; private until = 2.2; private aim = { yaw: 0, pitch: 0, roll: 0 }; private blinkAt = 1.5; private shake = 0; private puff = 0; private whiff = 0;
  private readonly rnd: () => number;

  constructor(readonly dog: Dog, readonly land: (x: number, z: number) => number, readonly pool: Pool) {
    let seed = 90210; this.rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    dog.root.updateMatrixWorld(true); const back = dog.root.matrixWorld.clone().invert(), m = new T.Matrix4(), s = new T.Vector3(), p = new T.Vector3();
    this.names = Object.keys(dog.bones);
    for (const n of this.names) { const b = dog.bones[n]!; this.parent[n] = dog.bones[b.parent!.name] ? b.parent!.name : null; m.multiplyMatrices(back, b.matrixWorld).decompose(p, this.turnAtRest[n] = new T.Quaternion(), s); this.D[n] = new T.Quaternion(); this.P[n] = dog.rest[n]!.clone(); }
    m.multiplyMatrices(back, dog.bones['hips']!.parent!.matrixWorld).decompose(p, this.armatureTurn, s); this.armature.copy(m).invert(); this.armatureTurn.invert();
    const far = (a: string, b: string) => dog.rest[a]!.distanceTo(dog.rest[b]!);
    const leg = (side: 1 | -1, front: boolean, walk: number, trot: number, gallop: number): Leg => {
      const k = side > 0 ? 'L' : 'R', [root, upper, lower, ankle, toe] = (front ? ['scap', 'hum', 'rad', 'paw', 'toe'] : ['hips', 'fem', 'tib', 'met', 'hoof']).map((n, i) => !front && !i ? n : n + k) as [string, string, string, string, string], home = dog.rest[toe]!;
      return { side, front, root, upper, lower, ankle, toe, l1: far(upper, lower), l2: far(lower, ankle), home: new T.Vector2(side * (front ? .040 : .041), home.z), walk, trot, gallop, phase: walk, down: true, at: new T.Vector3(), from: new T.Vector3(), start: 0, pitch: 0, stretch: 0 };
    };
    // The share of a stride at which each foot has already travelled when the left hind foot lands.
    this.legs = [leg(1, false, 0, 0, 0), leg(1, true, .75, .5, .47), leg(-1, false, .5, .5, .87), leg(-1, true, .25, 0, .36)];
  }

  /** What holds the paws: the ground, or in deep water a depth at which the body floats. */
  ground = (x: number, z: number): number => { const h = this.land(x, z); return this.pool.depth(x, z) > FLOAT ? Math.max(h, this.pool.level - FLOAT) : h; };

  place(x: number, z: number, yaw: number): void {
    this.at.set(x, this.ground(x, z), z); this.yaw = yaw; this.speed = this.wasSpeed = this.turn = this.phase = 0;
    for (const l of this.legs) { l.phase = l.walk; l.pitch = 0; this.toWorld(l.home.x, l.home.y, l.at); l.at.y = this.ground(l.at.x, l.at.z); l.down = true; l.from.copy(l.at); }
  }
  private toWorld(x: number, z: number, out: T.Vector3, yaw = this.yaw): T.Vector3 { const c = Math.cos(yaw), s = Math.sin(yaw); return out.set(this.at.x + x * c + z * s, 0, this.at.z - x * s + z * c); }

  update(dt: number, wish: Wish): void {
    const v0 = this.speed; this.time += dt; const t = this.time, want = Math.hypot(wish.x, wish.z), moving = want > .05;
    // ---- water ----------------------------------------------------------------------------------
    const deep = this.pool.depth(this.at.x, this.at.z), wade = smooth(.02, .19, deep), float = smooth(FLOAT - .035, FLOAT + .035, deep); this.swim += (float - this.swim) * ease(5, dt); if (!float && this.swim < .004) this.swim = 0; const swim = this.swim;
    if (deep > .03) { this.soak = Math.min(1, this.soak + dt * 2.2); this.line = Math.max(this.line, this.pool.level - this.at.y + .012); this.shook = false; } else { this.soak = Math.max(0, this.soak - dt / 45); if (!this.soak) this.line = 0; }
    this.dog.coat.uniforms.uWet.value.set(smooth(0, .5, this.soak), this.line);
    // ---- lie down and get up -------------------------------------------------------------------
    const goal = wish.lie && !moving && this.speed < .12 && deep < .03 ? 1 : 0; if (goal || this.rest > 0) this.rest = clamp(this.rest + (goal ? dt / 1.05 : -dt / .62), 0, 1);
    // After a good while the dog makes itself long: one hind leg goes out behind, then the other. Later it folds them again.
    if (this.rest < .02) { this.sprawling = false; this.sprawl.fill(0); this.change = 14 + 8 * this.still; }
    else if (goal && this.rest === 1) {
      if ((this.change -= dt) < 0) { this.sprawling = !this.sprawling; this.still = (this.still + .618) % 1; this.change = (this.sprawling ? 12 : 22) + 10 * this.still; }
      const [first, then] = this.sprawling ? [0, 1] as const : [1, 0] as const, to = this.sprawling ? dt / .75 : -dt / .75, done = this.sprawling ? this.sprawl[first] > .55 : this.sprawl[first] < .45;
      this.sprawl[first] = clamp(this.sprawl[first] + to, 0, 1); if (done) this.sprawl[then] = clamp(this.sprawl[then] + to, 0, 1);
    }
    this.bowed = clamp(this.bowed + (this.bow && !moving && !wish.lie && v0 < .1 && !this.swim ? dt / .42 : -dt / .34), 0, 1);
    const paw = this.paw, was = paw.time; paw.time += dt; if (moving || wish.lie || this.swim > .05) paw.time = 9; this.tapped = 0; for (const [at, force] of TAPS) if (was < at && paw.time >= at) this.tapped = force;
    paw.up = clamp(paw.up + (paw.time < TAPS[2][0] + .18 ? dt / .17 : -dt / .26), 0, 1);
    const free = smooth(.22, .02, Math.max(this.rest, this.bowed * .6));
    // ---- heading and pace ----------------------------------------------------------------------
    const miss = moving ? turnTo(this.yaw, Math.atan2(wish.x, wish.z)) : 0, top = (wish.run ? 2.45 * mix(1, .52, wade) * mix(1, .62, swim) : .66 * mix(1, .80, wade)) * Math.min(1, want), slow = mix(1, .30, smooth(.5, 1.9, Math.abs(miss)));
    const target = moving ? top * slow * free : 0; this.speed += clamp(target - this.speed, -dt * (this.speed > 1 ? 4.6 : 2.6), dt * (wish.run ? 3.4 : 1.7)); if (this.speed < .004 && !moving) this.speed = 0;
    // Standing, it steps round on the spot until what it looks at is ahead.
    const seen = this.gaze, gx = seen ? seen.x - this.at.x : 0, gz = seen ? seen.z - this.at.z : 0, off = seen && !moving && !this.rest && !wish.lie && this.swim < .3 && this.smelling <= 0 && !this.bowed && this.mood !== 'shake' && Math.hypot(gx, gz) > (this.square ? .1 : .34) ? turnTo(this.yaw, Math.atan2(gx, gz)) : 0;
    this.strain = Math.abs(off) > (this.square ? .12 : .8) ? this.strain + dt : 0; if (this.strain > (this.square ? .05 : .22)) this.facing = true; if (Math.abs(off) < (this.square ? .05 : .16)) this.facing = false;
    const rate = moving ? clamp(miss * 5.5, -1, 1) * mix(2.7, 3.3, smooth(.4, 1.6, this.speed)) * free : this.facing ? clamp(off * 2.4, -1, 1) * 1.9 : 0; this.turn += (rate - this.turn) * ease(moving ? 9 : this.facing ? 6 : 12, dt); this.yaw += this.turn * dt;
    const v = this.speed, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), push = (v - this.wasSpeed) / Math.max(dt, 1e-4); this.wasSpeed = v;
    this.at.x += fx * v * dt; this.at.z += fz * v * dt;
    // ---- gait: walk, trot, gallop melt into each other with speed ---------------------------------
    const trot = smooth(.80, 1.12, v), run = smooth(1.45, 1.95, v), busy = Math.max(v, Math.abs(this.turn) * .16);
    const pace = mix(mix(1.35 + 2.1 * Math.max(busy, .28), 2.75 + .32 * v, trot), 2.55 + .40 * v, run), duty = mix(mix(.64, .47, trot), .31, run);
    let astray = 0; for (const l of this.legs) { this.toWorld(l.home.x, l.home.y, V1); astray = Math.max(astray, Math.hypot(V1.x - l.at.x, V1.z - l.at.z)); if (!l.down) astray = 1; }
    // After a stop the feet still take the last short steps until they stand square.
    const active = busy > .03 || (astray > .022 && this.rest < .02 && !this.bowed) || swim > .25; this.settle += ((active ? 1 : 0) - this.settle) * ease(8, dt);
    this.step = 0; if (active) this.phase = (this.phase + pace * dt) % 1;
    for (const l of this.legs) {
      if (active) {
        const should = mix(mix(l.walk, l.trot, trot), l.gallop, run) + this.phase, off = turnTo(l.phase * TAU, should * TAU) / TAU;
        l.phase = (l.phase + Math.max(0, pace * dt + clamp(off, -pace * dt * .45, pace * dt * .6))) % 1;
      }
      const stance = duty / pace, inAir = l.phase >= duty;
      if (l.down && inAir && active) { this.toWorld(l.home.x, l.home.y, V1); const away = Math.hypot(V1.x - l.at.x, V1.z - l.at.z); if ((busy > .03 || away > .016) && l.phase < mix(duty, 1, .4)) { l.down = false; l.from.copy(l.at); l.start = l.phase; } }
      else if (!l.down && !inAir && active) { l.down = true; l.at.y = this.ground(l.at.x, l.at.z); this.step = Math.max(this.step, .25 + .75 * smooth(.3, 2.2, v)); }
      if (!l.down) {
        const s = clamp((l.phase - l.start) / Math.max(.05, 1 - l.start), 0, 1), left = (1 - s) * (1 - l.start) / pace, ahead = left + stance * .5, yaw = this.yaw + this.turn * ahead * .9;
        // Where the foot will be needed: under the hip in the middle of the coming stance.
        this.toWorld(l.home.x * mix(1, .72, run), l.home.y + (l.front ? .010 : .012) * smooth(.2, 1, v), V1, yaw); V1.x += fx * v * ahead; V1.z += fz * v * ahead;
        const k = s * s * (3 - 2 * s) * .72 + s * .28, far = Math.min(1, Math.hypot(V1.x - l.from.x, V1.z - l.from.z) / .07);
        l.at.set(mix(l.from.x, V1.x, k), 0, mix(l.from.z, V1.z, k)); const g = mix(l.from.y, this.ground(l.at.x, l.at.z), Math.min(1, s * 3));
        l.at.y = g + (mix(mix(.026, .036, trot), l.front ? .052 : .044, run) * far + .004) * Math.sin(Math.PI * s ** .82) ** 1.1;
      }
    }
    // ---- the ground under the whole body ----------------------------------------------------------
    const under = (z: number) => { this.toWorld(0, z, V1); return this.ground(V1.x, V1.z); }, gf = under(.075), gr = under(-.165), level = (gf + gr) / 2; this.at.y += (level - this.at.y) * ease(16, dt); const slope = -Math.atan2(gf - gr, .24);
    this.idle(dt, v, moving);
    // ---- body -------------------------------------------------------------------------------------
    const P = this.phase, w = this.settle, a = P * TAU, walk = (1 - trot) * w * smooth(.05, .45, busy), jog = trot * (1 - run) * w, gal = run * w, lf = Math.max(smooth(0, .72, this.rest), smooth(0, 1, this.bowed)), lr = smooth(.26, 1, this.rest), lie = (lf + lr) / 2;
    const breath = Math.sin(t * mix(2.1, 5.5, this.puff)) * mix(.0008, .0016, this.puff) + swim * .0045 * Math.sin(t * 2.7), low = this.look.low.x * (1 - lf);
    const dropF = mix(.010 * walk + .011 * jog + .015 * gal + low, .125, lf), flat = (smooth(0, 1, this.sprawl[0]) + smooth(0, 1, this.sprawl[1])) / 2, dropR = mix(.010 * walk + .011 * jog + .015 * gal, mix(.140, .148, flat), lr);
    const heave = walk * .0028 * Math.cos(2 * a) - jog * .0075 * Math.cos(2 * (a - .235 * TAU)) + gal * .017 * Math.cos(a - .93 * TAU) + breath;
    const rock = -gal * .155 * Math.cos(a - .20 * TAU) + walk * .010 * Math.sin(2 * a), curl = gal * .30 * Math.cos(a + .03 * TAU), nose = Math.asin(clamp((dropF - dropR) / .20, -.7, .7)) + slope * (1 - .5 * lie) + rock - clamp(push, -4, 4) * .012 - swim * .15;
    const sway = walk * .0055 * Math.sin(a - .1 * TAU), twist = (walk * .055 + jog * .045) * Math.sin(a + .1 * TAU), roll = this.lean.to(-this.turn * v * .075, dt) + walk * .035 * Math.sin(a - .15 * TAU), bend = this.bend.to(clamp(this.turn * .13, -.38, .38), dt), sh = this.shake, R = this.dog.rest;
    const tilt = Q1.setFromAxisAngle(X, nose), mid = V2.set(0, .223, -.05), hips = this.P['hips']!.copy(R['hips']!).sub(mid).applyQuaternion(tilt).add(mid); hips.y += heave - (dropF + dropR) / 2; hips.x += sway - paw.side * .012 * smooth(0, 1, paw.up); hips.z += .028 * smooth(0, 1, paw.up);
    this.set('hips', null, [nose - curl * .55, -twist - bend * .45, roll - walk * .05 * Math.sin(a) + sh * .55]);
    this.set('spine', null, [nose - curl * .12, -bend * .1, roll * .9 + sh * .8]); this.set('chest', null, [nose + curl * .46 - breath * 4 + this.whiff * .25, twist * .8 + bend * .5, roll * .8 - walk * .035 * Math.sin(a + .25 * TAU) + sh + paw.side * .05 * smooth(0, 1, paw.up)]);
    // ---- head: it stays level while the body works --------------------------------------------------
    const L = this.look, nod = walk * .045 * Math.sin(2 * a + .6) + jog * .03 * Math.sin(2 * a), hp = L.pitch.x + this.whiff + nod - gal * .05 + nose * .22 - gal * rock * .5, hy = L.yaw.x + bend * 1.3, hr = L.roll.x + roll * .3 + sh * 1.15, np = L.neck.x + gal * .34 + jog * .10 + nod * .5 - lf * .12 - swim * .10;
    this.set('neck', null, [nose * .5 + np * .8, hy * .32 + bend * .2, hr * .3 + sh * .4]); this.set('neck2', null, [nose * .3 + np + hp * .25, hy * .62, hr * .55 + sh * .2]); this.set('head', null, [hp + np * .32, hy, hr]);
    // ---- ears, tail -------------------------------------------------------------------------------
    const headY = this.P['head']!.y + this.at.y, vy = (headY - this.headY) / Math.max(dt, 1e-3), ay = clamp((vy - this.headV) / Math.max(dt, 1e-3), -45, 45); this.headY = headY; this.headV = vy;
    const held = this.gaze, back = this.earBack.to(v * .16 + clamp(push, -4, 4) * .05, dt);
    for (const [i, k] of [[0, 'L'], [1, 'R']] as const) { const sign = i ? -1 : 1, flap = clamp(this.ears[i]!.to(-ay * .020 + .05 * run - sign * sh * 1.1 + Math.abs(sh) * .9, dt), -.25, 1.25); this.set('ear' + k, 'head', [back * .8, 0, sign * flap]); this.set('earTip' + k, 'ear' + k, [back * .5, 0, sign * flap * .6]); }
    const happy = this.wag.to(moving ? .16 + .1 * trot : mix(.42, .30, lie) * (this.mood === 'sniff' && !held ? .5 : 1) + (held && !moving ? .16 : 0) + .30 * this.bowed, dt), drop = this.tailDrop.to(run * .42 + lie * .18 + swim * .62, dt);
    for (let i = 1; i <= 5; i++) this.set('tail' + i, i === 1 ? 'hips' : 'tail' + (i - 1), [-drop * (i < 4 ? .55 : .1) + gal * .07 * Math.sin(a - i * .6) + jog * .05 * Math.sin(2 * a - i * .5), 0, happy * (i === 1 ? .55 : .30) * Math.sin(t * mix(9.5, 15, trot) - i * .62) + (i === 1 ? -bend * .5 : 0) + sh * .3]);
    // ---- legs -------------------------------------------------------------------------------------
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    for (const l of this.legs) {
      const k = l.front ? lf : lr, dx = l.at.x - this.at.x, dz = l.at.z - this.at.z, foot = V3.set(dx * c - dz * s, l.at.y - this.at.y + R[l.toe]!.y, dx * s + dz * c), hand = l.front && l.side === paw.side && paw.to ? smooth(0, 1, paw.up) : 0; let hit = 0;
      if (hand > 0) {
        // Up and out to the side, down beside the ball, then inwards with the ball under the pads, and round again.
        let across = 0; for (const [at] of TAPS) { hit = Math.max(hit, smooth(at - .17, at - .05, paw.time) * smooth(at + .30, at + .17, paw.time)); across = Math.max(across, smooth(at - .09, at + .05, paw.time) * smooth(at + .36, at + .20, paw.time)); }
        const to = paw.to!, bx = to.x - this.at.x, bz = to.z - this.at.z, x = bx * c - bz * s + l.side * mix(.088, .034, across), z = bx * s + bz * c - mix(.030, .012, across);
        foot.lerp(V4.set(x, to.y - this.at.y + mix(.066, .010, hit), Math.min(z, l.home.y + .146)), hand);
      }
      const reach = foot.z - l.home.y;
      const s01 = l.down ? 0 : clamp((l.phase - l.start) / Math.max(.05, 1 - l.start), 0, 1), folded = l.down ? 0 : Math.sin(Math.PI * Math.min(1, s01 * 1.25)) * mix(.75, 1.25, Math.max(trot * .6, run)) - .30 * smooth(.62, .95, s01), rise = l.down ? smooth(-.025, -.105, reach) * (l.front ? .62 : .50) : 0;
      l.pitch += (folded + rise - l.pitch) * ease(l.down ? 26 : 38, dt); let pitch = mix(l.pitch, .62 + .55 * Math.cos(l.phase * TAU - .5), swim), out = 0; if (hand > 0) pitch = mix(pitch, mix(.75, -.25, hit), hand);
      // Swimming: each paw reaches forward near the surface and pulls back below.
      if (swim > .001) { const b = l.phase * TAU, q = V4.set(l.side * (l.front ? .038 : .042), (l.front ? .078 : .064) - (l.front ? .044 : .034) * Math.sin(b), l.home.y + (l.front ? .040 : -.022) + (l.front ? .062 : .050) * Math.cos(b)); foot.lerp(q, swim); }
      if (l.front) this.set(l.root, 'chest', [-clamp(reach / .10, -1.1, 1.1) * .33 * (1 - k) - k * .25, 0, 0]);
      // Lying: elbows down and paws ahead. The hind legs fold beside the belly with the hocks on the ground, or stretch out behind.
      const o = l.front ? 0 : smooth(0, 1, this.sprawl[l.side > 0 ? 0 : 1]);
      if (k > 0) {
        const lay = l.front ? V4.set(l.side * .050, .013, .186) : V4.set(l.side * mix(.088, .092, o), .017 + .030 * Math.sin(Math.PI * o), mix(-.078, -.318, o)); lay.y += this.ground(this.at.x, this.at.z) - this.at.y; foot.lerp(lay, k); foot.y += Math.sin(Math.PI * k) * .012; pitch = mix(pitch, l.front ? -1.15 : mix(-1.42, 1.68, o), k); out = l.side * k * (l.front ? .06 : mix(.20, -.22, o));
      }
      const hold = Q2, ankle = V4, hip = this.find(l.upper), line = V5, full = (l.l1 + l.l2) * .992; let long = 0;
      // Out of reach? Roll over the toes, as a dog does, before the foot has to give way.
      const put = (p: number) => { hold.setFromAxisAngle(Y, out).multiply(Q3.setFromAxisAngle(X, p + slope * (1 - k))); ankle.copy(R[l.ankle]!).sub(R[l.toe]!).applyQuaternion(hold).add(foot); return line.copy(ankle).sub(hip).length(); };
      long = put(pitch); for (let i = 0; i < 14 && long > full && k < .3; i++) { const next = pitch + (reach > 0 ? -.06 : .06), now = put(next); if (now >= long) { long = put(pitch); break; } pitch = next; long = now; }
      l.stretch = Math.max(0, long - full); if (long > full) { line.multiplyScalar(full / long); ankle.copy(hip).add(line); }
      const d = Math.max(line.length(), Math.abs(l.l1 - l.l2) + .002), along = (l.l1 ** 2 - l.l2 ** 2 + d * d) / (2 * d), high = Math.sqrt(Math.max(0, l.l1 ** 2 - along * along)); line.normalize();
      const pole = l.front ? V6.set(l.side * mix(.10, .42, k), mix(0, -.6, k), -1) : V6.set(l.side * mix(.16, mix(.62, 1.25, o), k), mix(0, mix(.55, .10, o), k), mix(1, mix(.9, .35, o), k)); pole.addScaledVector(line, -pole.dot(line)).normalize();
      const knee = V7.copy(hip).addScaledVector(line, along).addScaledVector(pole, high); this.point(l.upper, l.lower, l.root, V8.copy(knee).sub(hip)); this.point(l.lower, l.ankle, l.upper, V8.copy(ankle).sub(knee));
      this.D[l.ankle]!.copy(hold); this.D[l.toe]!.setFromAxisAngle(Y, out).multiply(Q3.setFromAxisAngle(X, l.down ? mix(slope + pitch * .12, pitch, k) : pitch * 1.18)); this.find(l.ankle); this.find(l.toe);
    }
    this.write();
    const g = this.dog.root; g.position.copy(this.at); g.rotation.y = this.yaw; g.updateMatrixWorld(true);
    // ---- the coat trails behind the body and catches up -------------------------------------------------
    const u = this.dog.coat.uniforms.uDrag.value, side = sh * 1.6; u.set(this.drag[0]!.to(-fx * (v * .17 + clamp(push, -5, 5) * .035) + c * side, dt), this.drag[1]!.to(clamp(-vy * .55, -.7, .7), dt), this.drag[2]!.to(-fz * (v * .17 + clamp(push, -5, 5) * .035) - s * side, dt)).clampLength(0, .95);
    this.press(v, fx, fz, lie);
  }

  /** What a dog does when nobody asks for anything. */
  private idle(dt: number, v: number, moving: boolean): void {
    this.until -= dt; this.puff += ((v > 1.4 || this.swim > .5 ? 1 : 0) - this.puff) * ease(v > 1.4 ? .5 : .16, dt); const r = this.rnd;
    this.smelling = moving ? 0 : this.drying ? this.smelling : Math.max(0, this.smelling - dt); const held = this.gaze;
    if (moving || v > .1) { this.mood = 'watch'; this.until = 1.2 + r(); this.aim = { yaw: 0, pitch: 0, roll: 0 }; }
    else if (!this.shook && this.soak > .25 && this.pool.depth(this.at.x, this.at.z) < .02 && this.speed < .05) { if (this.mood !== 'shake') { this.mood = 'shake'; this.until = 1.15 + .45; this.aim = { yaw: 0, pitch: 0, roll: 0 }; } else if (this.until < .06) { this.shook = true; this.soak *= .55; this.until = .05; } }
    else if (this.smelling > 0 && v < .05) { this.mood = 'sniff'; this.until = .3; this.aim = { yaw: held ? clamp(turnTo(this.yaw, Math.atan2(held.x - this.at.x, held.z - this.at.z)), -.7, .7) : 0, pitch: .42, roll: 0 }; }
    else if (held && this.mood !== 'shake') { if (this.mood !== 'look') this.aim = { yaw: 0, pitch: 0, roll: 0 }; this.aim.roll = this.tilt; this.mood = 'look'; this.follow = false; this.until = .8; }
    else if (this.until < 0) {
      const k = r(), lying = this.rest > .5; this.mood = k < (this.interest ? .60 : .46) ? 'look' : k < .62 ? 'tilt' : k < .80 && !lying && !this.swim && this.pool.depth(this.at.x, this.at.z) < .01 ? 'sniff' : k < .87 && !lying && this.swim < .05 ? 'shake' : 'watch'; this.until = { look: 1.6 + 2 * r(), tilt: 1.3 + r(), sniff: 2 + 1.4 * r(), shake: 1.15, watch: 1.4 + 2 * r() }[this.mood];
      this.aim = this.mood === 'look' ? { yaw: (r() - .5) * 1.9, pitch: (r() - .6) * .45, roll: 0 } : this.mood === 'tilt' ? { yaw: (r() - .5) * .8, pitch: -.12, roll: (r() > .5 ? 1 : -1) * .30 } : this.mood === 'sniff' ? { yaw: (r() - .5) * .7, pitch: .42, roll: 0 } : { yaw: 0, pitch: 0, roll: 0 }; this.follow = this.mood === 'look' && !!this.interest && r() < .8;
    }
    const seen = held && this.mood !== 'sniff' && this.mood !== 'shake' ? held : this.follow && this.mood === 'look' ? this.interest : null;
    if (seen) { const g = seen, most = mix(1.25, .6, smooth(.1, .8, v)), dx = g.x - this.at.x, dz = g.z - this.at.z; this.aim.yaw = clamp(turnTo(this.yaw, Math.atan2(dx, dz)), -most, most); this.aim.pitch = clamp(-Math.atan2(g.y - this.at.y - mix(.30, .16, this.rest), Math.hypot(dx, dz)), -.55, .35); }
    const sniff = this.mood === 'sniff', L = this.look, close = sniff && !!held, dry = smooth(.10, .02, this.pool.depth(this.at.x, this.at.z));
    // At a thing of its own it draws quick breaths in bursts and tries one side after the other.
    const burst = close ? smooth(-.45, .1, Math.sin(this.time * 2.9)) : 1; this.whiff = sniff ? Math.sin(this.time * (close ? 25 : 21)) * (close ? .034 : .022) * burst * smooth(.5, .95, L.neck.x) : 0;
    if (close && this.swim < .05) {
      // The tip of the nose goes to the skin of the ball and wanders over it: near side, top, left and right.
      const h = this.P['head']!, far = Math.hypot(held.x - this.at.x, held.z - this.at.z), y = held.y - this.at.y + .018 + .022 * Math.sin(this.time * 1.35), z = far - .026 + .012 * Math.sin(this.time * 1.35);
      this.aim.pitch = clamp(Math.atan2(h.y - y, Math.max(.03, z - h.z)) - NOSE, .2, 1) - .32 * L.neck.x - .06;
    }
    L.yaw.to(this.aim.yaw + (sniff ? Math.sin(this.time * 1.7) * .22 : 0), dt); L.pitch.to(this.aim.pitch, dt); L.roll.to(this.aim.roll, dt); L.neck.to(sniff ? 1.02 - .62 * this.swim + (close ? .34 * dry + .05 * Math.sin(this.time * 1.35 + 2) : 0) : .5 * this.paw.up, dt); L.low.to(close ? .068 * dry : sniff ? .030 : 0, dt);
    const s = this.mood === 'shake' ? clamp(1.15 - this.until, 0, 1.15) : -1; this.shake = s < 0 ? this.shake * Math.exp(-dt * 20) : Math.sin(s * TAU * 7.5) * .34 * smooth(0, .22, s) * smooth(1.1, .7, s);
    this.blinkAt -= dt; if (this.blinkAt < -.17) this.blinkAt = 1.4 + 3.6 * r(); const b = this.blinkAt < 0 ? 1 - Math.abs(this.blinkAt / .085 + 1) : 0; this.dog.blink.value = clamp(Math.max(b, this.mood === 'shake' ? .92 : 0, .16 * this.rest), 0, 1); this.dog.gaze.value.set(clamp((this.aim.yaw - L.yaw.x) * .25, -.16, .16), clamp(-(this.aim.pitch - L.pitch.x) * .2, -.12, .12));
  }

  /** Turn a bone in the frame of the body, or on top of the bone named by `over`. */
  private set(name: string, over: string | null, [pitch, yaw, roll]: Bend): void { E.set(pitch, yaw, roll, 'YXZ'); const d = this.D[name]!.setFromEuler(E); if (over) d.premultiply(this.D[over]!); if (this.parent[name]) this.find(name); }
  private find(name: string): T.Vector3 { const p = this.parent[name]!, R = this.dog.rest; return this.P[name]!.copy(R[name]!).sub(R[p]!).applyQuaternion(this.D[p]!).add(this.P[p]!); }
  /** The smallest turn that aims a bone at its new end, so that nothing twists. */
  private point(name: string, end: string, over: string, aim: T.Vector3): void { const R = this.dog.rest, was = V9.copy(R[end]!).sub(R[name]!).applyQuaternion(this.D[over]!).normalize(); this.D[name]!.setFromUnitVectors(was, aim.normalize()).multiply(this.D[over]!); this.find(end); }
  private write(): void {
    for (const n of this.names) { const b = this.dog.bones[n]!, p = this.parent[n]; b.quaternion.copy(this.D[n]!).multiply(this.turnAtRest[n]!); if (p) b.quaternion.premultiply(Q3.copy(this.D[p]!).multiply(this.turnAtRest[p]!).invert()); else { b.quaternion.premultiply(this.armatureTurn); b.position.copy(this.P[n]!).applyMatrix4(this.armature); } }
  }
  /** Feet and belly push the grass away. */
  private press(v: number, fx: number, fz: number, lie: number): void {
    const list = this.stamps; list.length = 0; for (const l of this.legs) { const high = l.at.y - this.ground(l.at.x, l.at.z); list.push({ x: l.at.x, z: l.at.z, r: .080, force: l.down ? .95 : clamp(.6 - high * 12, 0, .6), vx: fx * v * .30, vz: fz * v * .30 }); }
    for (const z of [.09, -.03, -.16]) { this.toWorld(0, z, V1); list.push({ x: V1.x, z: V1.z, r: mix(.165, .185, lie), force: mix(.66, .98, lie), vx: fx * v * .42, vz: fz * v * .42 }); }
  }
  /** For tests: how far the solved foot is from the place where it should stand. */
  probe(): { slip: number; stretch: number; low: number }[] { return this.legs.map(l => { const p = this.dog.bones[l.toe]!.getWorldPosition(new T.Vector3()); return { slip: l.down && !(l.front && this.paw.up) ? Math.hypot(p.x - l.at.x, p.z - l.at.z) : 0, stretch: l.stretch, low: p.y - this.ground(p.x, p.z) - this.dog.rest[l.toe]!.y }; }); }
}
/** When the paw comes to the side of the ball, in seconds, and how fast it then takes the ball along. */
const TAPS = [[.40, .29], [.94, .29], [1.48, .34]] as const;
/** How far the nose hangs below the level of the joint of the head, as an angle. */
const NOSE = .14;
const E = new T.Euler(), V1 = new T.Vector3(), V2 = new T.Vector3(), V3 = new T.Vector3(), V4 = new T.Vector3(), V5 = new T.Vector3(), V6 = new T.Vector3(), V7 = new T.Vector3(), V8 = new T.Vector3(), V9 = new T.Vector3(), Q1 = new T.Quaternion(), Q2 = new T.Quaternion(), Q3 = new T.Quaternion();
export { turnTo, Z };
