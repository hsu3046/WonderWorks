// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Everything that follows late: the skirt of the coat, the end of its belt, the ponytail and the earrings.
// Points with weight, held together by distances and kept outside the body. The whole walk is worked out once,
// like the walk itself, so that every moment looks the same whether one plays up to it or jumps to it. Only who changes
// her clothes half way does not want to wait for that: then the work begins shortly before the moment one sees.
import {Quaternion, Vector3} from 'three';
import {HEAD, smaller, taken} from './figure.ts';
import {read, type Walk} from './gait.ts';
import {boneIndex, type Rig} from './rig.ts';
import {CLOSER, longer, pins} from './rest.ts';
import {ROOM, sheets, type Cut} from './sheets.ts';
import {shoe} from './shoe.ts';
import {hips, lifted} from './trunk.ts';
import {clamp, mix, smooth} from './signal.ts';

export const hair = {chains: 3, nodes: 12};
export const strap = {nodes: 10, column: 26, link: .029};
/** Where each kind of point starts in a frame. What hangs from the waist comes last, because its size depends on the cut. */
export const START = {hair: 0, strap: hair.chains * hair.nodes, ear: hair.chains * hair.nodes + strap.nodes, sheet: hair.chains * hair.nodes + strap.nodes + 2};
export const count = (cut: Cut): number => START.sheet + sheets[cut].across * sheets[cut].down;
/** Ears and the root of the ponytail on the modelled head. */
export const lobes = [smaller(new Vector3(.0745, 1.4225, -.002)), smaller(new Vector3(-.0755, 1.4225, -.002))] as const;
export const tail = {root: new Vector3(0, 1.468, -.113), way: new Vector3(0, -.22, -.975).normalize(), length: .45};

/** Frames from `first` up to `ready` of all the `frames` are there already. `data` begins with `first`. */
export interface Soft {rate: number; frames: number; first: number; ready: number; count: number; data: Float32Array}
/** Whether the cloth hangs at the time `t`, and for a moment after it. */
export const hangs = ({rate, frames, first, ready}: Soft, t: number): boolean => t * rate >= first && (ready === frames || ready > t * rate + 2);

const STEP = 1 / 240, KEEP = 3, SETTLE = 2;
/** Seconds that cloth begins before the moment for which it is wanted, and for how long it settles then. By then it has found its own swing. */
const AHEAD = .5, HASTE = .6;
/** Where the work begins for somebody who wants to see `t` at once. */
export const justBefore = (t: number): number => Math.max(0, t - AHEAD);
/** Where cloth hits a sleeve a point can jump. The blow is spread evenly over these frames before and after it, so nothing lags. */
const SPREAD = [1, 14, 91, 364, 1001, 2002, 3003, 3432, 3003, 2002, 1001, 364, 91, 14, 1].map(k => k / 16384), SIDE = 7;
/** The same for what a leg still moves afterwards. */
const EASE = [1, 6, 15, 20, 15, 6, 1].map(k => k / 64);

/** A thick line on a bone, in the modelled pose. */
interface Shape {bone: number; other: number; a: Vector3; b: Vector3; ra: number; rb: number}
const shape = (bone: string, a: readonly number[], b: readonly number[], ra: number, rb = ra, other = bone): Shape =>
  ({bone: boneIndex.get(bone)!, other: boneIndex.get(other)!, a: new Vector3(...a), b: new Vector3(...b), ra, rb});
const both = (make: (s: 'L' | 'R', o: number) => Shape[]): Shape[] => [...make('L', 1), ...make('R', -1)];
const legs = both((s, o) => [
  shape(`thigh${s}`, [o * (.089 - CLOSER), .8, .002], [o * (.095 - CLOSER), longer(.405), 0], taken(.104, .74), taken(.09, .405)),
  // The seat of the trousers, which goes along when she bends that leg.
  shape(`thigh${s}`, [o * (.082 - CLOSER), .82, -.026], [o * (.086 - CLOSER), .74, -.016], .092, .092),
  shape(`shin${s}`, [o * (.095 - CLOSER), longer(.405), -.002], [o * (.099 - CLOSER), longer(.01), -.038], taken(.09, .405), .074),
]);
const arms = both((s, o) => [
  shape(`lowerArm${s}`, [o * .4, 1.028, -.03], [o * .512, .951, 0], .05, .047),
  shape(`hand${s}`, [o * .53, .937, .002], [o * .615, .866, .018], .03, .02),
]);
/** Legs in stockings under a skirt: thigh, calf and what is below it. */
const bare = both((s, o) => {
  const knee = longer(.405), calf = longer(.21), low = longer(.02), x = (k: number): number => o * (.095 + .004 * k - CLOSER);
  return [
    shape(`thigh${s}`, [o * (.089 - CLOSER), .8, .002], [x(0), knee, 0], .078, .055),
    shape(`shin${s}`, [x(0), knee, -.004], [x(.45), calf, -.032], .055, .056), shape(`shin${s}`, [x(.45), calf, -.032], [x(1), low, -.04], .056, .04),
  ];
});
/** The shoes, which a long hem slides over: from the heel over the ankle and down to the toes, in the frame of the foot. */
const SHOES = [[[0, .02, -.03], [0, -.045, .055], .044, .036], [[0, -.045, .055], [0, .03 - shoe.ankle, shoe.toe - .02], .036, .026]] as const;
/** From leg to leg, so that no flap is caught between them. */
const between = ([['thigh', .62, .075], ['thigh', .5, .07], ['shin', .37, .066], ['shin', .25, .06]] as const).map(([bone, y, r]) =>
  shape(`${bone}L`, [.095 - CLOSER, longer(y), y < .4 ? -.01 : 0], [CLOSER - .095, longer(y), y < .4 ? -.01 : 0], taken(r, y), taken(r, y), `${bone}R`));
/** What the ponytail can lie on: the back of the coat, its collar and the head. */
const back = [
  shape('chest', [-.09, 1.2, -.042], [.09, 1.2, -.042], .104), shape('spine', [-.055, 1.05, -.022], [.055, 1.05, -.022], .087),
  shape('chest', [-.045, 1.31, -.04], [.045, 1.31, -.04], .071), shape('head', [0, 1.485, -.0115], [0, 1.466, .019], .098 * HEAD),
  ...both((s, o) => [shape(`shoulder${s}`, [o * .1, 1.27, -.045], [o * .15, 1.25, -.045], .08)]),
];

/** Works out the walk, all of it or from the second `since` on. The same object comes back again and again with more frames ready. */
export function* simulate(walk: Walk, rig: Rig, cut: Cut = 'coat', since = 0): Generator<Soft, Soft> {
  const first = Math.floor(since / STEP / KEEP), begin = first * KEEP * STEP;
  const sheet = sheets[cut], COUNT = count(cut);
  const x = new Float64Array(COUNT * 3), was = new Float64Array(COUNT * 3), next = new Float64Array(COUNT * 3), fixed = new Uint8Array(COUNT);
  const links: {i: number; j: number; long: number; soft: number}[] = [];
  const link = (i: number, j: number, long: number, soft: number): void => { links.push({i, j, long, soft}); };

  // 1. The skirt, cut as an A-line. Every point knows how far below its pin it may be at most.
  const {across, half, down, drop, vent, closed, flare, bend} = sheet, at = (r: number, c: number): number => START.sheet + r * across + c;
  const middle = sheet.pins.slice(0, across).reduce((a, pin) => a.add(pin.p), new Vector3()).divideScalar(across);
  for (let r = 0; r < down; r++) for (let c = 0; c < across; c++) {
    // Over the hips a skirt is lined and lies smoothly. Folds begin below them.
    const loose = closed ? mix(.08, 1, smooth((r * drop - .12) / .24)) : 1;
    // `k` columns further back, or -1 beyond the edge of the panel.
    const panel = c < half ? 0 : half, back = (k: number): number => closed ? (c - k + across) % across : c - k < panel ? -1 : c - k;
    const wide = (k: number): number => { let sum = 0; for (let i = 0; i < k; i++) sum += sheet.wide(r, back(i)); return sum; };
    if (r > 1) {
      link(at(r, c), at(r - 1, c), drop, 0);
      // Pressed cloth keeps its shape downwards. It bends more easily round the body.
      if (r > 2) link(at(r, c), at(r - 2, c), drop * 2, bend[0]);
    }
    if (back(1) >= 0 && r > 1) {
      link(at(r, c), at(r, back(1)), wide(1), 0);
      const slant = Math.hypot(drop, (wide(1) + sheet.wide(r - 1, c)) / 2);
      link(at(r, c), at(r - 1, back(1)), slant, 2.5); link(at(r, back(1)), at(r - 1, c), slant, 2.5);
      if (back(2) >= 0) link(at(r, c), at(r, back(2)), wide(2), bend[1] * loose);
      if (back(4) >= 0) link(at(r, c), at(r, back(4)), wide(4), bend[2] * loose);
    }
    // The seam down the back, above the vent.
    if (!closed && c === half && r > 1 && r < vent) link(at(r, c), at(r, c - 1), 0, 0);
  }
  // 2. The ponytail: one thick strand and two looser ones.
  const lengths = [1, .9, .84].map(k => k * tail.length / (hair.nodes - 1)), lock = (n: number, k: number): number => START.hair + n * hair.nodes + k;
  for (let n = 0; n < hair.chains; n++) for (let k = 1; k < hair.nodes; k++) {
    const long = lengths[n]!;
    if (k > 1) link(lock(n, k), lock(n, k - 1), long, 0);
    if (k > 1) link(lock(n, k), lock(n, k - 2), long * 1.985, (n ? 70 : 45) * (1 + k * .6));
    if (n) link(lock(n, k), lock(0, k), .011 + .0012 * k, 40);
  }
  // 3. The loose end of the belt.
  const ribbon = (k: number): number => START.strap + k;
  if (!closed) for (let k = 1; k < strap.nodes; k++) { link(ribbon(k), ribbon(k - 1), strap.link, 0); if (k > 1) link(ribbon(k), ribbon(k - 2), strap.link * 2, 30); }

  // Flat lists: this loop runs some ten million times.
  const I = Int32Array.from(links, l => l.i * 3), J = Int32Array.from(links, l => l.j * 3), long = Float64Array.from(links, l => l.long), soft = Float64Array.from(links, l => l.soft);
  const bonesOf = (list: typeof pins) => list.map(pin => pin.w.map(([name, w]) => [boneIndex.get(name)!, w] as const)), heldBy = bonesOf(sheet.pins);
  const head = boneIndex.get('head')!, root = smaller(tail.root.clone()), tie = root.clone().addScaledVector(tail.way, lengths[0]!);
  for (let c = 0; c < across; c++) fixed[at(0, c)] = fixed[at(1, c)] = 1;
  for (let n = 0; n < hair.chains; n++) fixed[lock(n, 0)] = fixed[lock(n, 1)] = 1;
  fixed[ribbon(0)] = 1; if (closed) for (let k = 1; k < strap.nodes; k++) fixed[ribbon(k)] = 1;
  const free = Float64Array.from(links, ({i, j}) => (fixed[i] ? 0 : 1) + (fixed[j] ? 0 : 1));
  const [free1, free2] = [Float64Array.from(links, l => fixed[l.i] ? 0 : 1), Float64Array.from(links, l => fixed[l.j] ? 0 : 1)];

  /** Points that the body carries. */
  const strapPin = pins[strap.column]!, strapBones = bonesOf([strapPin])[0]!, spare = new Float64Array(3);
  const lean = new Vector3();
  function carry(to: Float64Array): void {
    for (let c = 0; c < across; c++) for (let r = 0; r < 2; r++) { const k = r * across + c; rig.blend(sheet.pins[k]!.p, heldBy[k]!, to, at(r, c) * 3); }
    for (let n = 0; n < hair.chains; n++) {
      lean.set(n === 1 ? .008 : n === 2 ? -.008 : 0, n ? -.003 : .002, 0);
      rig.carry(head, lean.clone().add(root), to, lock(n, 0) * 3); rig.carry(head, lean.add(tie), to, lock(n, 1) * 3);
    }
    lean.copy(strapPin.p).addScaledVector(strapPin.n, .017); lean.y -= .02; rig.blend(lean, strapBones, to, START.strap * 3);
  }

  // A long hem slides over the shoes as well. They turn at the ankle, so they are placed by the walk itself.
  const shoes = sheet.shoes ? (['L', 'R'] as const).flatMap(tag => SHOES.map(([a, b, ra, rb]) => ({tag, bone: 0, other: 0, a: new Vector3(...a), b: new Vector3(...b), ra, rb}))) : [];
  const shapes: Shape[] = [...arms, ...closed ? bare : [...between, ...legs], ...shoes], ends = new Float64Array((shapes.length + back.length) * 6);
  const middleNow = new Vector3(), foot = new Vector3(), turn_ = new Quaternion(), spot = new Vector3();
  const placeShapes = (t: number): void => {
    if (closed) face();
    middleNow.copy(rig.place[boneIndex.get('hips')!]!); [...shapes, ...back].forEach((s, i) => { rig.carry(s.bone, s.a, ends, i * 6); rig.carry(s.other, s.b, ends, i * 6 + 3); });
    shoes.forEach((s, i) => { read(walk, `foot${s.tag}`, t, foot, turn_); const e = (shapes.length - shoes.length + i) * 6; spot.copy(s.a).applyQuaternion(turn_).add(foot).toArray(ends, e); spot.copy(s.b).applyQuaternion(turn_).add(foot).toArray(ends, e + 3); });
  };
  /** An arm hangs outside the coat, however deep the cloth would have to give way: push towards the body, never past the arm. */
  function keepInside(p: number, k: number, s: Shape, thick: number): boolean {
    const e = k * 6, ax = ends[e]!, ay = ends[e + 1]!, az = ends[e + 2]!, bx = ends[e + 3]! - ax, by = ends[e + 4]! - ay, bz = ends[e + 5]! - az;
    const u = clamp(((next[p]! - ax) * bx + (next[p + 1]! - ay) * by + (next[p + 2]! - az) * bz) / (bx * bx + by * by + bz * bz), 0, 1);
    const cx = ax + bx * u, cy = ay + by * u, cz = az + bz * u, size = Math.sqrt((cx - middleNow.x) ** 2 + (cz - middleNow.z) ** 2) + 1e-9, ox = (cx - middleNow.x) / size, oz = (cz - middleNow.z) / size;
    const dx = next[p]! - cx, dy = next[p + 1]! - cy, dz = next[p + 2]! - cz, out = dx * ox + dz * oz, r = s.ra + (s.rb - s.ra) * u + thick, across2 = dx * dx + dy * dy + dz * dz - out * out;
    if (across2 >= r * r || out > .2) return false;
    const limit = -Math.sqrt(r * r - across2); if (out <= limit) return false;
    next[p] = next[p]! + ox * (limit - out); next[p + 2] = next[p + 2]! + oz * (limit - out); return true;
  }
  /** A closed skirt goes all round the legs, so every column has a side on which it belongs: push it that way, also when a leg has already passed it. */
  const ways = new Float64Array(across * 2), facing = new Vector3();
  const face = (): void => { const q = rig.turn[boneIndex.get('hips')!]!; for (let c = 0; c < across; c++) { facing.copy(sheet.pins[c]!.n).applyQuaternion(q); const size = Math.hypot(facing.x, facing.z); ways[c * 2] = facing.x / size; ways[c * 2 + 1] = facing.z / size; } };
  function keepAround(on: Float64Array | Float32Array, p: number, k: number, s: Shape, thick: number, c: number, gently = false): boolean {
    const e = k * 6, ax = ends[e]!, ay = ends[e + 1]!, az = ends[e + 2]!, bx = ends[e + 3]! - ax, by = ends[e + 4]! - ay, bz = ends[e + 5]! - az, ox = ways[c * 2]!, oz = ways[c * 2 + 1]!;
    // The nearest places of the leg and of the line on which the point may move.
    const px = on[p]! - ax, py = on[p + 1]! - ay, pz = on[p + 2]! - az, bo = bx * ox + bz * oz, bb = bx * bx + by * by + bz * bz - bo * bo, po = px * ox + pz * oz;
    const u = clamp((px * bx + py * by + pz * bz - po * bo) / (bb + 1e-9), 0, 1), dx = px - bx * u, dy = py - by * u, dz = pz - bz * u, out = dx * ox + dz * oz, r = s.ra + (s.rb - s.ra) * u + thick, aside = dx * dx + dy * dy + dz * dz - out * out;
    if (aside >= r * r) return false;
    const limit = Math.sqrt(r * r - aside); if (out >= limit) return false;
    // At the edge of a leg a point would jump to its front. Afterwards nothing would catch that, so there it only gives way.
    const push = (limit - out) * (gently ? smooth((r * r - aside) / (.45 * r * r)) * (1 - smooth((limit - out - .03) / .03)) : 1);
    on[p] = on[p]! + ox * push; on[p + 2] = on[p + 2]! + oz * push; return true;
  }
  const [below, above] = [boneIndex.get('hips')! * 12, boneIndex.get('spine')! * 12];
  /** Push a point level out of her hips, which turn a little against her waist. Returns true when it touched. */
  function keepOnHips(p: number, room: number): boolean {
    const m = rig.move, local = (k: number, e: number): number => m[k + e]! * (next[p]! - m[k + 3]!) + m[k + 4 + e]! * (next[p + 1]! - m[k + 7]!) + m[k + 8 + e]! * (next[p + 2]! - m[k + 11]!);
    let y = local(below, 1); if (y < .6 || y > 1.06) return false;
    const s = lifted(y); y = mix(y, local(above, 1), s); const lx = mix(local(below, 0), local(above, 0), s), lz = mix(local(below, 2), local(above, 2), s), far = hips(lx, y, lz, room); if (far >= 1) return false;
    const push = Math.min(3, 1 / Math.max(far, 1e-3)) - 1, dx = lx * push, dz = (lz - hips.middle) * push;
    for (let e = 0; e < 3; e++) next[p + e] = next[p + e]! + dx * mix(m[below + e * 4]!, m[above + e * 4]!, s) + dz * mix(m[below + e * 4 + 2]!, m[above + e * 4 + 2]!, s);
    return true;
  }
  /** Push a point out of one shape. Returns true when it touched. */
  function keepOut(p: number, k: number, s: Shape, thick: number): boolean {
    const e = k * 6, ax = ends[e]!, ay = ends[e + 1]!, az = ends[e + 2]!, bx = ends[e + 3]! - ax, by = ends[e + 4]! - ay, bz = ends[e + 5]! - az;
    const px = next[p]! - ax, py = next[p + 1]! - ay, pz = next[p + 2]! - az;
    let u = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-12); u = u < 0 ? 0 : u > 1 ? 1 : u;
    const dx = px - bx * u, dy = py - by * u, dz = pz - bz * u, r = s.ra + (s.rb - s.ra) * u + thick, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= r * r || d2 < 1e-10) return false;
    const d = Math.sqrt(d2), push = (r - d) / d; next[p] = next[p]! + dx * push; next[p + 1] = next[p + 1]! + dy * push; next[p + 2] = next[p + 2]! + dz * push;
    return true;
  }

  // The pose of the first moment, held for a while: everything hangs before the walk begins.
  rig.pose(walk, begin); carry(x); placeShapes(begin);
  /** Which way she faces then. At the beginning of the show that is straight ahead. */
  const heading = new Quaternion(), out = new Vector3(); if (first) { out.set(0, 0, 1).applyQuaternion(rig.turn[boneIndex.get('hips')!]!); heading.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(out.x, out.z)); }
  for (let r = 2; r < down; r++) for (let c = 0; c < across; c++) {
    // A wide skirt starts in folds, or it would crumple into some.
    const pin = sheet.pins[across + c]!, k = closed ? 1 + (flare(r) - 1) * (.6 + .25 * Math.cos(c / across * Math.PI * 2 * 11)) : flare(r), p = at(r, c) * 3, top = at(1, c) * 3;
    out.set((pin.p.x - middle.x) * (k - 1) * (closed ? .5 : .25), 0, (pin.p.z - middle.z) * (k - 1) * .5).applyQuaternion(heading);
    x[p] = x[top]! + out.x; x[p + 1] = x[top + 1]! - drop * (r - 1); x[p + 2] = x[top + 2]! + out.z;
  }
  for (let n = 0; n < hair.chains; n++) for (let k = 2; k < hair.nodes; k++) { const p = lock(n, k) * 3, q = p - 3; out.set(0, 0, -.004).applyQuaternion(heading); x[p] = x[q]! + out.x; x[p + 1] = x[q + 1]! - lengths[n]!; x[p + 2] = x[q + 2]! + out.z; }
  for (let k = 1; k < strap.nodes; k++) { const p = ribbon(k) * 3; out.set(0, 0, -.004).applyQuaternion(heading); x[p] = x[p - 3]! + out.x; x[p + 1] = x[p - 2]! - strap.link; x[p + 2] = x[p - 1]! + out.z; }
  const ear = [0, 1].map(side => new Vector3(side ? -1 : 1, 0, 0)), hang = .019;
  for (const side of [0, 1]) { const p = (START.ear + side) * 3; rig.carry(head, lobes[side]!, x, p); x[p + 1] = x[p + 1]! - hang; }
  was.set(x); next.set(x);

  const frames = Math.floor((walk.frames - 1) / KEEP) + 1, row = COUNT * 3, cloth: Soft = {rate: 1 / STEP / KEEP, frames, first, ready: first, count: COUNT, data: new Float32Array((frames - first) * row)}, before = Math.round((first ? HASTE : SETTLE) / STEP), steps = before + (frames - 1 - first) * KEEP + 1;
  const g = -9.81 * STEP * STEP, reach = drop * 1.012 * Math.hypot(1, .16), normal = new Float64Array(3);
  /** 1 while she stands. */
  const {stretches, turn} = walk.plan, standing = (t: number): number => Math.max(...stretches.map(({last}, k) => smooth((t - last - .4) / 1.2) * (k || !turn ? 1 : 1 - smooth((t - turn.leaves) / .3))));
  const recent = Array.from({length: SPREAD.length}, () => new Float32Array(row)), recentAt = (f: number): Float32Array => recent[f % SPREAD.length]!;
  const moves = Array.from({length: EASE.length}, () => new Float32Array(row - START.sheet * 3));
  /** Frame `f` is ready once the frames after it are known. Before the first and behind the last one nothing changes. */
  const finish = (f: number, newest: number): void => {
    const near = SPREAD.map((_, k) => recentAt(clamp(f + k - SIDE, first, newest))), at = (f - first) * row;
    for (let i = 0; i < row; i++) {
      let sum = 0; if (fixed[Math.floor(i / 3)]) sum = near[SIDE]![i]!; else for (let k = 0; k < near.length; k++) sum += near[k]![i]! * SPREAD[k]!;
      cloth.data[at + i] = sum;
    }
    if (!closed) { cloth.ready = f + 1; return; }
    // Smoothing lets a quick shin get ahead of the cloth. Lay it on the legs once more, and spread that over a few frames, or it would twitch.
    const t = f * KEEP * STEP, to = moves[f % EASE.length]!, start = START.sheet * 3; rig.pose(walk, t); placeShapes(t); to.set(cloth.data.subarray(at + start, at + row));
    for (let r = 2; r < down; r++) for (let c = 0; c < across; c++) for (let k = arms.length; k < shapes.length; k++) keepAround(to, (r * across + c) * 3, k, shapes[k]!, .007, c, true);
    for (let i = 0; i < to.length; i++) to[i] = to[i]! - cloth.data[at + start + i]!;
    const lay = (frame: number, newest: number): void => {
      const near = EASE.map((_, k) => moves[clamp(frame + k - 3, first, newest) % EASE.length]!), at = (frame - first) * row + start;
      for (let i = 0; i < to.length; i++) { let sum = 0; for (let k = 0; k < near.length; k++) sum += near[k]![i]! * EASE[k]!; cloth.data[at + i] = cloth.data[at + i]! + sum; }
      cloth.ready = frame + 1;
    };
    if (f >= first + 3) lay(f - 3, f);
    if (f === frames - 1) for (const k of [2, 1, 0]) if (f - k >= first) lay(f - k, f);
  };
  for (let n = 0; n < steps; n++) {
    const t = begin + Math.max(0, n - before) * STEP;
    if (n > before) { rig.pose(walk, t); placeShapes(t); }
    // Once it hangs, all of it sets off as fast as she walks at that moment.
    if (first && n === before) { const hips = rig.place[boneIndex.get('hips')!]!; out.copy(hips); rig.pose(walk, begin + STEP); out.subVectors(hips, out); rig.pose(walk, begin); for (let i = 0; i < x.length; i += 3) { was[i] = x[i]! - out.x; was[i + 1] = x[i + 1]! - out.y; was[i + 2] = x[i + 2]! - out.z; } }
    // Fall, drift and be held back by the air. Cloth only feels the air that it catches. Once she stands it comes to rest a little sooner than it would.
    const calm = standing(t), slack = .9982 - .013 * calm, loosely = .9972 - .005 * calm;
    for (let i = 0; i < COUNT; i++) if (!fixed[i]) {
      const p = i * 3; let vx = x[p]! - was[p]!, vy = x[p + 1]! - was[p + 1]!, vz = x[p + 2]! - was[p + 2]!;
      if (i >= START.sheet) {
        const c = (i - START.sheet) % across, round = across * 3, left = c === 0 ? closed ? p + round - 3 : p : !closed && c === half ? p : p - 3, right = c === across - 1 ? closed ? p - round + 3 : p : !closed && c === half - 1 ? p : p + 3, up = p - round, low = i + across < COUNT ? p + round : p;
        const ax = x[right]! - x[left]!, ay = x[right + 1]! - x[left + 1]!, az = x[right + 2]! - x[left + 2]!, bx = x[low]! - x[up]!, by = x[low + 1]! - x[up + 1]!, bz = x[low + 2]! - x[up + 2]!;
        normal[0] = ay * bz - az * by; normal[1] = az * bx - ax * bz; normal[2] = ax * by - ay * bx;
        const size = normal[0] ** 2 + normal[1] ** 2 + normal[2] ** 2 + 1e-14, hit = (vx * normal[0] + vy * normal[1] + vz * normal[2]) / size;
        const speed = Math.abs(hit) * Math.sqrt(size) / STEP, held = Math.min(.5, (1.1 + 4.2 * speed) * STEP);
        vx = (vx - normal[0] * hit * held) * slack; vy = (vy - normal[1] * hit * held) * slack; vz = (vz - normal[2] * hit * held) * slack;
      } else { const k = i >= START.ear ? .996 : i >= START.strap ? .9935 : loosely; vx *= k; vy *= k; vz *= k; }
      next[p] = x[p]! + vx; next[p + 1] = x[p + 1]! + vy + g; next[p + 2] = x[p + 2]! + vz;
    }
    carry(next);
    for (let l = 0; l < I.length; l++) {
      if (!free[l]) continue;
      const i = I[l]!, j = J[l]!, dx = next[i]! - next[j]!, dy = next[i + 1]! - next[j + 1]!, dz = next[i + 2]! - next[j + 2]!, d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
      const k = (long[l]! - d) / d / (free[l]! + soft[l]!), a = k * free1[l]!, b = k * free2[l]!;
      next[i] = next[i]! + dx * a; next[i + 1] = next[i + 1]! + dy * a; next[i + 2] = next[i + 2]! + dz * a;
      next[j] = next[j]! - dx * b; next[j + 1] = next[j + 1]! - dy * b; next[j + 2] = next[j + 2]! - dz * b;
    }
    // Cloth does not stretch: no point hangs further from its pin than it was cut.
    for (let r = 2; r < down; r++) for (let c = 0; c < across; c++) {
      const p = at(r, c) * 3, q = at(1, c) * 3, most = reach * (r - 1), dx = next[p]! - next[q]!, dy = next[p + 1]! - next[q + 1]!, dz = next[p + 2]! - next[q + 2]!, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > most) { const k = most / d; next[p] = next[q]! + dx * k; next[p + 1] = next[q + 1]! + dy * k; next[p + 2] = next[q + 2]! + dz * k; }
      // The arms first: the body has the last word. A hand on the hip presses the coat flat.
      let pressed = closed; if (r * drop < .46) for (let k = 0; k < arms.length; k++) if (keepInside(p, k, arms[k]!, .006)) pressed = true;
      let touched = r * drop < .4 && keepOnHips(p, pressed ? ROOM.skirt : ROOM.coat);
      for (let k = arms.length; k <= shapes.length; k++) {
        // Cloth clings a little to the cloth it slides on.
        if (touched) for (let e = 0; e < 3; e++) next[p + e] = x[p + e]! + (next[p + e]! - x[p + e]!) * .97;
        const s = shapes[k]; if (s) touched = closed ? keepAround(next, p, k, s, .007, c) : keepOut(p, k, s, .008);
      }
      if (next[p + 1]! < .012) next[p + 1] = .012;
    }
    for (let i = START.hair; i < START.strap; i++) if (!fixed[i]) for (let k = 0; k < back.length; k++) keepOut(i * 3, shapes.length + k, back[k]!, .016);
    // The belt end lies on the outside of the skirt.
    if (!closed) for (let k = 1; k < strap.nodes; k++) {
      const p = ribbon(k) * 3; let near = 0, best = Infinity;
      for (let r = 1; r < down - 1; r++) for (let c = half + 3; c < across - 1; c++) { const q = at(r, c) * 3, d = (next[p]! - next[q]!) ** 2 + (next[p + 1]! - next[q + 1]!) ** 2 + (next[p + 2]! - next[q + 2]!) ** 2; if (d < best) { best = d; near = q; } }
      const row = across * 3, ax = next[near + 3]! - next[near - 3]!, ay = next[near + 4]! - next[near - 2]!, az = next[near + 5]! - next[near - 1]!, bx = next[near + row]! - next[near - row]!, by = next[near + row + 1]! - next[near - row + 1]!, bz = next[near + row + 2]! - next[near - row + 2]!;
      // Down × along points outwards, because the columns run from the left front round the back.
      let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const size = Math.hypot(nx, ny, nz) + 1e-12; nx /= size; ny /= size; nz /= size;
      const out = (next[p]! - next[near]!) * nx + (next[p + 1]! - next[near + 1]!) * ny + (next[p + 2]! - next[near + 2]!) * nz;
      if (out < .011) { const push = .011 - out; next[p] = next[p]! + nx * push; next[p + 1] = next[p + 1]! + ny * push; next[p + 2] = next[p + 2]! + nz * push; }
      for (let s = 0; s < arms.length; s++) keepOut(p, s, arms[s]!, .012);
    }
    for (const side of [0, 1]) {
      const p = (START.ear + side) * 3; rig.carry(head, lobes[side]!, spare, 0);
      const dx = next[p]! - spare[0]!, dy = next[p + 1]! - spare[1]!, dz = next[p + 2]! - spare[2]!, k = hang / Math.hypot(dx, dy, dz);
      next[p] = spare[0]! + dx * k; next[p + 1] = spare[1]! + dy * k; next[p + 2] = spare[2]! + dz * k;
      // The lobe keeps the drop from swinging into the neck.
      const o = ear[side]!, in_ = (next[p]! - spare[0]!) * o.x; if (in_ < -.004) next[p] = spare[0]! - .004 * o.x;
    }
    was.set(x); x.set(next);
    const kept = n - before;
    if (kept >= 0 && kept % KEEP === 0) { const f = first + kept / KEEP; recentAt(f).set(x); if (f >= first + SIDE) finish(f - SIDE, f); }
    if (n % 24 === 23) yield cloth;
  }
  for (let f = Math.max(first, frames - SIDE); f < frames; f++) finish(f, frames - 1);
  return cloth;
}

/** All points at any time, between the kept frames too. */
export function readSoft({rate, frames, first, count: COUNT, data}: Soft, t: number, to: Float32Array): void {
  const f = clamp(t * rate, first, frames - 1), low = Math.min(frames - 2, Math.floor(f)), k = f - low, a = (low - first) * COUNT * 3, b = a + COUNT * 3;
  for (let i = 0; i < COUNT * 3; i++) to[i] = mix(data[a + i]!, data[b + i]!, k);
}
