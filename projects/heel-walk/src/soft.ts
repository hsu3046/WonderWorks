// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Everything that follows late: the skirt of the coat, the end of its belt, the ponytail and the earrings.
// Points with weight, held together by distances and kept outside the body. The whole walk is worked out once,
// like the walk itself, so that every moment looks the same whether one plays up to it or jumps to it.
import {Vector3} from 'three';
import {taken} from './figure.ts';
import type {Walk} from './gait.ts';
import {boneIndex, type Rig} from './rig.ts';
import {CLOSER, columns, longer, pins} from './rest.ts';
import {clamp, mix, smooth} from './signal.ts';

/** The skirt is two panels that share a seam down the back. Below the vent the seam is open. */
export const coat = {across: columns + 1, half: (columns + 1) / 2, down: 26, drop: .0295, vent: 15};
export const hair = {chains: 3, nodes: 12};
export const strap = {nodes: 10, column: 26, link: .029};
/** Where each kind of point starts in a frame. */
export const START = {coat: 0, hair: coat.across * coat.down, strap: coat.across * coat.down + hair.chains * hair.nodes, ear: coat.across * coat.down + hair.chains * hair.nodes + strap.nodes};
export const COUNT = START.ear + 2;
const pinOf = (column: number): number => column < coat.half ? column : column - 1;
/** Ears and the root of the ponytail on the modelled head. */
export const lobes = [new Vector3(.0745, 1.4225, -.002), new Vector3(-.0755, 1.4225, -.002)] as const;
export const tail = {root: new Vector3(0, 1.437, -.09), way: new Vector3(0, .05, -.985).normalize(), length: .43};

/** `ready` frames of all the `frames` are there already. */
export interface Soft {rate: number; frames: number; ready: number; data: Float32Array}

const STEP = 1 / 240, KEEP = 3, SETTLE = 2;
/** Where cloth hits a sleeve a point can jump. The blow is spread evenly over these frames before and after it, so nothing lags. */
const SPREAD = [1, 12, 66, 220, 495, 792, 924, 792, 495, 220, 66, 12, 1].map(k => k / 4096), SIDE = 6;

/** A thick line on a bone, in the modelled pose. */
interface Shape {bone: number; other: number; a: Vector3; b: Vector3; ra: number; rb: number}
const shape = (bone: string, a: readonly number[], b: readonly number[], ra: number, rb = ra, other = bone): Shape =>
  ({bone: boneIndex.get(bone)!, other: boneIndex.get(other)!, a: new Vector3(...a), b: new Vector3(...b), ra, rb});
const both = (make: (s: 'L' | 'R', o: number) => Shape[]): Shape[] => [...make('L', 1), ...make('R', -1)];
const trunk = [
  shape('hips', [-.083, .795, -.033], [.083, .795, -.033], .104),
  shape('hips', [-.055, .87, .01], [.055, .87, .01], .115),
  shape('spine', [-.04, .95, .012], [.04, .95, .012], .112),
];
const legs = both((s, o) => [
  shape(`thigh${s}`, [o * (.089 - CLOSER), .8, .002], [o * (.095 - CLOSER), longer(.405), 0], taken(.104, .74), taken(.08, .405)),
  shape(`shin${s}`, [o * (.095 - CLOSER), longer(.405), -.002], [o * (.099 - CLOSER), longer(.01), -.038], taken(.08, .405), .068),
]);
const arms = both((s, o) => [
  shape(`lowerArm${s}`, [o * .4, 1.028, -.03], [o * .512, .951, 0], .05, .047),
  shape(`hand${s}`, [o * .53, .937, .002], [o * .615, .866, .018], .03, .02),
]);
/** From leg to leg, so that no flap is caught between them. */
const between = ([['thigh', .62, .075], ['thigh', .5, .07], ['shin', .37, .066], ['shin', .25, .06]] as const).map(([bone, y, r]) =>
  shape(`${bone}L`, [.095 - CLOSER, longer(y), y < .4 ? -.01 : 0], [CLOSER - .095, longer(y), y < .4 ? -.01 : 0], taken(r, y), taken(r, y), `${bone}R`));
/** What the ponytail can lie on: the back of the coat, its collar and the head. */
const back = [
  shape('chest', [-.09, 1.2, -.042], [.09, 1.2, -.042], .104), shape('spine', [-.075, 1.05, -.03], [.075, 1.05, -.03], .106),
  shape('chest', [-.045, 1.31, -.04], [.045, 1.31, -.04], .071), shape('head', [0, 1.49, -.012], [0, 1.47, .02], .098),
  ...both((s, o) => [shape(`shoulder${s}`, [o * .1, 1.27, -.045], [o * .15, 1.25, -.045], .08)]),
];

/** Works out the whole walk. The same object comes back again and again with more frames ready. */
export function* simulate(walk: Walk, rig: Rig): Generator<Soft, Soft> {
  const x = new Float64Array(COUNT * 3), was = new Float64Array(COUNT * 3), next = new Float64Array(COUNT * 3), fixed = new Uint8Array(COUNT);
  const links: {i: number; j: number; long: number; soft: number}[] = [];
  const link = (i: number, j: number, long: number, soft: number): void => { links.push({i, j, long, soft}); };

  // 1. The skirt, cut as an A-line. Every point knows how far below its pin it may be at most.
  const {across, half, down, drop, vent} = coat, at = (r: number, c: number): number => r * across + c;
  const middle = pins.slice(0, columns).reduce((a, pin) => a.add(pin.p), new Vector3()).divideScalar(columns);
  const flare = (r: number): number => 1 + .5 * clamp((r - 1) / (down - 1), 0, 1) ** .72;
  const gap = Array.from({length: across}, (_, c) => c === 0 || c === half ? 0 : pins[pinOf(c)]!.p.distanceTo(pins[pinOf(c) - 1]!.p));
  for (let r = 0; r < down; r++) for (let c = 0; c < across; c++) {
    const wide = (k: number): number => gap[k]! * flare(r), panel = c < half ? 0 : half, end = panel + half - 1;
    if (r > 1) {
      link(at(r, c), at(r - 1, c), drop, 0);
      // Pressed cloth keeps its shape downwards. It bends more easily round the body.
      if (r > 2) link(at(r, c), at(r - 2, c), drop * 2, 22);
    }
    if (c > panel && r > 1) {
      link(at(r, c), at(r, c - 1), wide(c), 0);
      const slant = Math.hypot(drop, (wide(c) + gap[c]! * flare(r - 1)) / 2);
      link(at(r, c), at(r - 1, c - 1), slant, 2.5); link(at(r, c - 1), at(r - 1, c), slant, 2.5);
      if (c > panel + 1) link(at(r, c), at(r, c - 2), wide(c) + wide(c - 1), 30);
      if (c > panel + 3 && c <= end) link(at(r, c), at(r, c - 4), wide(c) + wide(c - 1) + wide(c - 2) + wide(c - 3), 170);
    }
    // The seam down the back, above the vent.
    if (c === half && r > 1 && r < vent) link(at(r, c), at(r, c - 1), 0, 0);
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
  for (let k = 1; k < strap.nodes; k++) { link(ribbon(k), ribbon(k - 1), strap.link, 0); if (k > 1) link(ribbon(k), ribbon(k - 2), strap.link * 2, 30); }

  // Flat lists: this loop runs some ten million times.
  const I = Int32Array.from(links, l => l.i * 3), J = Int32Array.from(links, l => l.j * 3), long = Float64Array.from(links, l => l.long), soft = Float64Array.from(links, l => l.soft);
  const heldBy = pins.map(pin => pin.w.map(([name, w]) => [boneIndex.get(name)!, w] as const));
  const head = boneIndex.get('head')!, tie = tail.root.clone().addScaledVector(tail.way, lengths[0]!);
  for (let c = 0; c < across; c++) fixed[at(0, c)] = fixed[at(1, c)] = 1;
  for (let n = 0; n < hair.chains; n++) fixed[lock(n, 0)] = fixed[lock(n, 1)] = 1;
  fixed[ribbon(0)] = 1;
  const free = Float64Array.from(links, ({i, j}) => (fixed[i] ? 0 : 1) + (fixed[j] ? 0 : 1));
  const [free1, free2] = [Float64Array.from(links, l => fixed[l.i] ? 0 : 1), Float64Array.from(links, l => fixed[l.j] ? 0 : 1)];

  /** Points that the body carries. */
  const strapPin = pins[strap.column]!, strapBones = heldBy[strap.column]!, spare = new Float64Array(3);
  const lean = new Vector3();
  function carry(to: Float64Array): void {
    for (let c = 0; c < across; c++) for (let r = 0; r < 2; r++) { const k = r * columns + pinOf(c); rig.blend(pins[k]!.p, heldBy[k]!, to, at(r, c) * 3); }
    for (let n = 0; n < hair.chains; n++) {
      lean.set(n === 1 ? .008 : n === 2 ? -.008 : 0, n ? -.003 : .002, 0);
      rig.carry(head, lean.clone().add(tail.root), to, lock(n, 0) * 3); rig.carry(head, lean.add(tie), to, lock(n, 1) * 3);
    }
    lean.copy(strapPin.p).addScaledVector(strapPin.n, .017); lean.y -= .02; rig.blend(lean, strapBones, to, START.strap * 3);
  }

  const shapes = [...arms, ...trunk, ...between, ...legs], ends = new Float64Array((shapes.length + back.length) * 6);
  const middleNow = new Vector3();
  const placeShapes = (): void => { middleNow.copy(rig.place[boneIndex.get('hips')!]!); [...shapes, ...back].forEach((s, i) => { rig.carry(s.bone, s.a, ends, i * 6); rig.carry(s.other, s.b, ends, i * 6 + 3); }); };
  /** An arm hangs outside the coat, however deep the cloth would have to give way: push towards the body, never past the arm. */
  function keepInside(p: number, k: number, s: Shape, thick: number): void {
    const e = k * 6, ax = ends[e]!, ay = ends[e + 1]!, az = ends[e + 2]!, bx = ends[e + 3]! - ax, by = ends[e + 4]! - ay, bz = ends[e + 5]! - az;
    const u = clamp(((next[p]! - ax) * bx + (next[p + 1]! - ay) * by + (next[p + 2]! - az) * bz) / (bx * bx + by * by + bz * bz), 0, 1);
    const cx = ax + bx * u, cy = ay + by * u, cz = az + bz * u, size = Math.sqrt((cx - middleNow.x) ** 2 + (cz - middleNow.z) ** 2) + 1e-9, ox = (cx - middleNow.x) / size, oz = (cz - middleNow.z) / size;
    const dx = next[p]! - cx, dy = next[p + 1]! - cy, dz = next[p + 2]! - cz, out = dx * ox + dz * oz, r = s.ra + (s.rb - s.ra) * u + thick, across2 = dx * dx + dy * dy + dz * dz - out * out;
    if (across2 >= r * r || out > .2) return;
    const limit = -Math.sqrt(r * r - across2); if (out <= limit) return;
    next[p] = next[p]! + ox * (limit - out); next[p + 2] = next[p + 2]! + oz * (limit - out);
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
  rig.pose(walk, 0); carry(x); placeShapes();
  for (let r = 2; r < down; r++) for (let c = 0; c < across; c++) {
    const pin = pins[columns + pinOf(c)]!, k = flare(r), p = at(r, c) * 3, top = at(1, c) * 3;
    x[p] = x[top]! + (pin.p.x - middle.x) * (k - 1) * .25; x[p + 1] = x[top + 1]! - drop * (r - 1); x[p + 2] = x[top + 2]! + (pin.p.z - middle.z) * (k - 1) * .5;
  }
  for (let n = 0; n < hair.chains; n++) for (let k = 2; k < hair.nodes; k++) { const p = lock(n, k) * 3, q = p - 3; x[p] = x[q]!; x[p + 1] = x[q + 1]! - lengths[n]!; x[p + 2] = x[q + 2]! - .004; }
  for (let k = 1; k < strap.nodes; k++) { const p = ribbon(k) * 3; x[p] = x[p - 3]!; x[p + 1] = x[p - 2]! - strap.link; x[p + 2] = x[p - 1]! - .004; }
  const ear = [0, 1].map(side => new Vector3(side ? -1 : 1, 0, 0)), hang = .019;
  for (const side of [0, 1]) { const p = (START.ear + side) * 3; rig.carry(head, lobes[side]!, x, p); x[p + 1] = x[p + 1]! - hang; }
  was.set(x); next.set(x);

  const frames = Math.round((walk.frames - 1) / KEEP) + 1, row = COUNT * 3, cloth: Soft = {rate: 1 / STEP / KEEP, frames, ready: 0, data: new Float32Array(frames * row)}, before = Math.round(SETTLE / STEP), steps = before + (frames - 1) * KEEP + 1;
  const g = -9.81 * STEP * STEP, reach = drop * 1.012 * Math.hypot(1, .16), normal = new Float64Array(3);
  /** 1 while she stands. */
  const {stretches, turn} = walk.plan, standing = (t: number): number => Math.max(...stretches.map(({last}, k) => smooth((t - last - .4) / 1.2) * (k || !turn ? 1 : 1 - smooth((t - turn.leaves) / .3))));
  const recent = Array.from({length: SPREAD.length}, () => new Float32Array(row)), recentAt = (f: number): Float32Array => recent[f % SPREAD.length]!;
  /** Frame `f` is ready once the frames after it are known. Before the first and behind the last one nothing changes. */
  const finish = (f: number, newest: number): void => {
    const near = SPREAD.map((_, k) => recentAt(clamp(f + k - SIDE, 0, newest))), at = f * row;
    for (let i = 0; i < row; i++) {
      let sum = 0; if (fixed[Math.floor(i / 3)]) sum = near[SIDE]![i]!; else for (let k = 0; k < near.length; k++) sum += near[k]![i]! * SPREAD[k]!;
      cloth.data[at + i] = sum;
    }
    cloth.ready = f + 1;
  };
  for (let n = 0; n < steps; n++) {
    const t = Math.max(0, n - before) * STEP;
    if (n > before) { rig.pose(walk, t); placeShapes(); }
    // Fall, drift and be held back by the air. Cloth only feels the air that it catches. Once she stands it comes to rest a little sooner than it would.
    const calm = standing(t), slack = .9982 - .004 * calm, loosely = .9972 - .004 * calm;
    for (let i = 0; i < COUNT; i++) if (!fixed[i]) {
      const p = i * 3; let vx = x[p]! - was[p]!, vy = x[p + 1]! - was[p + 1]!, vz = x[p + 2]! - was[p + 2]!;
      if (i < START.hair) {
        const c = i % across, left = c === 0 || c === half ? p : p - 3, right = c === half - 1 || c === across - 1 ? p : p + 3, up = p - across * 3, low = i + across < START.hair ? p + across * 3 : p;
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
      // The arms first: the body has the last word.
      if (r < 16) for (let k = 0; k < arms.length; k++) keepInside(p, k, arms[k]!, .006);
      for (let k = r > 13 ? arms.length + trunk.length : arms.length; k < shapes.length; k++) {
        const s = shapes[k]!;
        // Cloth clings a little to the cloth it slides on.
        if (keepOut(p, k, s, .008)) for (let e = 0; e < 3; e++) next[p + e] = x[p + e]! + (next[p + e]! - x[p + e]!) * .97;
      }
    }
    for (let i = START.hair; i < START.strap; i++) if (!fixed[i]) for (let k = 0; k < back.length; k++) keepOut(i * 3, shapes.length + k, back[k]!, .016);
    // The belt end lies on the outside of the skirt.
    for (let k = 1; k < strap.nodes; k++) {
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
    if (kept >= 0 && kept % KEEP === 0) { const f = kept / KEEP; recentAt(f).set(x); if (f >= SIDE) finish(f - SIDE, f); }
    if (n % 24 === 23) yield cloth;
  }
  for (let f = Math.max(0, frames - SIDE); f < frames; f++) finish(f, frames - 1);
  return cloth;
}

/** All points at any time, between the kept frames too. */
export function readSoft({rate, frames, data}: Soft, t: number, to: Float32Array): void {
  const f = clamp(t * rate, 0, frames - 1), low = Math.min(frames - 2, Math.floor(f)), k = f - low, a = low * COUNT * 3, b = a + COUNT * 3;
  for (let i = 0; i < COUNT * 3; i++) to[i] = mix(data[a + i]!, data[b + i]!, k);
}
/** How far a strand hangs loose from the others, from the tie to its tip. */
export const loose = (k: number): number => smooth(k / (hair.nodes - 1));
