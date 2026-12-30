// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// A Eurasian tree sparrow, built feather by feather. Lengths are millimetres. It stands with its feet at 0,
// looks along +z, and holds its trunk 29 degrees up, as the bird does between two hops.
import * as T from 'three';
import { mix, smooth } from './env';

export type V = [number, number, number];
type Ink = readonly [number, number, number];
const TAU = Math.PI * 2, random = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V, b: V): V => add(a, b, -1), dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], size = (a: V) => Math.hypot(...a), unit = (a: V): V => { const l = size(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---- the trunk has its own axes: u towards the head, v towards the back ------------------------------
const C = .8746, S = .4848, MID = [36.6, -3.6] as const;
export const out = (x: number, u: number, v: number): V => [x, MID[0] + S * u + C * v, MID[1] + C * u - S * v];
const inn = (p: V): [number, number] => [C * (p[2] - MID[1]) + S * (p[1] - MID[0]), -S * (p[2] - MID[1]) + C * (p[1] - MID[0])];
/** Middle y, z; half lengths along, up, aside; pitch; how softly it joins the rest. */
const at = (u: number, v: number) => { const p = out(0, u, v); return [p[1], p[2]] as const; };
const LUMPS = [[...at(-2, .4), 34, 16.6, 17, 29, 1], [...at(15, -.8), 19, 17, 16.6, 29, 9], [...at(-31, 3), 15, 8, 9, 29, 9], [61, 14.2, 13.5, 13, 12.4, 58, 9], [72.6, 21.8, 13.8, 11.4, 11.2, -4, 6], [68, 20, 9, 8, 11.7, 0, 5], [72.4, 32.2, 6, 5.5, 5.4, -8, 4]].map(([y, z, a, b, c, deg, k]) => ({ y: y!, z: z!, a: a!, b: b!, c: c!, cos: Math.cos(deg! * Math.PI / 180), sin: Math.sin(deg! * Math.PI / 180), k: k! }));
/** Distance to the skin, negative inside. */
function skin(p: V): number {
  let d = 1e9;
  for (const l of LUMPS) {
    const z = p[2] - l.z, y = p[1] - l.y, a = (z * l.cos + y * l.sin) / l.a, b = (y * l.cos - z * l.sin) / l.b, c = p[0] / l.c, m = Math.hypot(a, b, c), g = Math.hypot(a / l.a, b / l.b, c / l.c), e = g > 1e-6 ? m * (m - 1) / g : -Math.min(l.a, l.b, l.c);
    if (d > 1e8) { d = e; continue; } const h = Math.max(l.k - Math.abs(d - e), 0) / l.k; d = Math.min(d, e) - h * h * l.k * .25;
  }
  return d;
}
const slope = (p: V): V => { const e = .25; return unit([skin([p[0] + e, p[1], p[2]]) - skin([p[0] - e, p[1], p[2]]), skin([p[0], p[1] + e, p[2]]) - skin([p[0], p[1] - e, p[2]]), skin([p[0], p[1], p[2] + e]) - skin([p[0], p[1], p[2] - e])]); };
/** The nearest place on the skin, and which way is out. */
const onto = (p: V): { p: V; n: V } => { let q = p, n = slope(p); for (let i = 0; i < 2; i++) { q = add(q, n, -skin(q)); n = slope(q); } return { p: q, n }; };
/** Half the width of the trunk where a folded wing lies on it. */
const girth = (u: number, v: number) => { let a = 0, b = 22; if (skin(out(0, u, v)) > 0) return 0; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (skin(out(m, u, v)) < 0) a = m; else b = m; } return a; };

/** A closed skin around the distance field. */
function wrap(step: number): { p: V[]; ix: number[] } {
  const lo: V = [-20, 12, -48], n = [Math.ceil(40 / step), Math.ceil(76 / step), Math.ceil(90 / step)] as const, w = n[0] + 1, h = n[1] + 1, id = (i: number, j: number, k: number) => (k * h + j) * w + i, f = new Float32Array(w * h * (n[2] + 1)), cell = new Int32Array(f.length).fill(-1), p: V[] = [], ix: number[] = [], pos = (i: number, j: number, k: number): V => [lo[0] + i * step, lo[1] + j * step, lo[2] + k * step];
  for (let k = 0; k <= n[2]; k++) for (let j = 0; j <= n[1]; j++) for (let i = 0; i <= n[0]; i++) f[id(i, j, k)] = skin(pos(i, j, k));
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    let c = 0; const s: V = [0, 0, 0];
    for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const) { const A = [i + (a & 1), j + (a >> 1 & 1), k + (a >> 2)] as const, B = [i + (b & 1), j + (b >> 1 & 1), k + (b >> 2)] as const, x = f[id(...A)]!, y = f[id(...B)]!; if (x < 0 === y < 0) continue; const t = x / (x - y), q = pos(...A), r = pos(...B); c++; for (let m = 0; m < 3; m++) s[m]! += mix(q[m]!, r[m]!, t); }
    if (c) { cell[id(i, j, k)] = p.length; p.push([s[0] / c, s[1] / c, s[2] / c]); }
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => flip ? ix.push(a, c, b, a, d, c) : ix.push(a, b, c, a, c, d);
  for (let k = 1; k < n[2]; k++) for (let j = 1; j < n[1]; j++) for (let i = 1; i < n[0]; i++) {
    const inside = f[id(i, j, k)]! < 0;
    if (inside !== f[id(i + 1, j, k)]! < 0) quad(cell[id(i, j - 1, k - 1)]!, cell[id(i, j, k - 1)]!, cell[id(i, j, k)]!, cell[id(i, j - 1, k)]!, !inside);
    if (inside !== f[id(i, j + 1, k)]! < 0) quad(cell[id(i - 1, j, k - 1)]!, cell[id(i - 1, j, k)]!, cell[id(i, j, k)]!, cell[id(i, j, k - 1)]!, !inside);
    if (inside !== f[id(i, j, k + 1)]! < 0) quad(cell[id(i - 1, j - 1, k)]!, cell[id(i, j - 1, k)]!, cell[id(i, j, k)]!, cell[id(i - 1, j, k)]!, !inside);
  }
  return { p, ix };
}

// ---- colours of Passer montanus. The evening sun adds its own orange, so the paint is duller than in photographs ---------------------------------------
const rgb = (r: number, g: number, b: number): Ink => [r, g, b].map(c => { const x = c / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }) as unknown as Ink;
const CROWN = rgb(103, 63, 50), WHITE = rgb(214, 209, 200), BLACK = rgb(15, 14, 15), BREAST = rgb(156, 145, 130), FLANK = rgb(146, 125, 101), BELLY = rgb(190, 181, 168), MANTLE = rgb(124, 88, 60), STREAK = rgb(33, 26, 23), RUMP = rgb(122, 102, 80), CHESTNUT = rgb(98, 56, 38), BUFF = rgb(160, 124, 90), PALE = rgb(216, 206, 190), WING = rgb(54, 44, 38), TAIL = rgb(86, 73, 62), GREY = rgb(160, 151, 141);
const blend = (a: Ink, b: Ink, k: number): Ink => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** What a feather is: 1 plain, 2 dark streak, 3 dark with a light hem, 4 chestnut hem and pale tip, 5 flight feather. 0 skin, 6 bill, 7 eye, 8 leg. */
interface Paint { ink: Ink; edge: Ink; kind: number; long: number; wide: number; lift: number }
export const headShare = (p: V) => smooth(-4.5, 6.5, (p[2] - 14) * .50 + (p[1] - 61.5) * .866);
function paint(p: V, r: () => number): Paint {
  const [x, y, z] = p, [u, v] = inn(p), side = Math.abs(x), h = headShare(p);
  if (y > 57.5 && h > .35) {
    // The crown is brown down to the eye. Under it a white cheek with one black spot, and a black bib.
    const line = z > 26 ? mix(76.8, 76.2, (z - 26) / 10) : z > 15 ? mix(71.6, 76.8, (z - 15) / 11) : mix(61.2, 71.6, Math.max(0, (z - 6) / 9)), plain = (ink: Ink, long = 3.6): Paint => ({ ink, edge: blend(ink, WHITE, ink === BLACK ? .03 : .10), kind: 1, long, wide: long * .74, lift: .42 });
    if (y > line) return plain(blend(CROWN, BLACK, .10 * r()), 3.4 + (z < 14 ? 1.4 : 0));
    if (z > 27 && y > 72.2 || Math.hypot((z - 25.8) / 4.4, (y - 74.2) / 3.4) < 1) return plain(BLACK, 2.4);
    if (z > 26 && side < 5.6 + .5 * r() && y < 72.4) return plain(BLACK, 3);
    if (Math.hypot((z - 18) / 4.7, (y - 66.4) / 4.1) < .92 + .12 * r()) return plain(BLACK, 3.2);
    return plain(blend(WHITE, GREY, .12 * r()), 4.2);
  }
  if (z > 25.5 && side < 5.8 && y > 49 + 1.5 * r()) return { ink: BLACK, edge: blend(BLACK, WHITE, .10), kind: 1, long: 4.6, wide: 3.6, lift: .6 };
  if (v > 8 && y > 57.5) return { ink: blend(WHITE, GREY, .55), edge: WHITE, kind: 1, long: 4.6, wide: 3.8, lift: .6 };
  if (v > 10.5 - .1 * u && u > -3) { const dark = r() < .66; return { ink: blend(MANTLE, RUMP, .6 * r()), edge: dark ? STREAK : blend(MANTLE, PALE, .22), kind: dark ? 2 : 1, long: 9.5 + 3 * r(), wide: 5.4 + 1.4 * r(), lift: v < 16 ? 2.4 : 1.1 }; }
  if (v > 5) return { ink: blend(RUMP, MANTLE, .3 * r()), edge: blend(RUMP, PALE, .3), kind: 1, long: 11, wide: 7, lift: .9 };
  // Below: grey-white in the middle, warmer along the flanks and under the tail.
  const warm = Math.max(smooth(4, 14, side) * smooth(22, -8, u) * .85, smooth(9, 14.5, side) * smooth(-11, -1, v) * .95) + smooth(-16, -30, u) * .5; const ink = blend(blend(BREAST, BELLY, smooth(18, -6, u)), FLANK, Math.min(1, warm + .15 * r()));
  return { ink, edge: blend(ink, WHITE, .35), kind: 1, long: mix(8, 12, smooth(20, -12, u)) * (.85 + .3 * r()), wide: 6.4 + 1.4 * r(), lift: 1.0 + .5 * r() };
}

/** Collects vertices for either mesh. */
class Bag {
  readonly data: Record<string, number[]> = {}; readonly ix: number[] = []; count = 0;
  constructor(private readonly sizes: Record<string, number>) { for (const k of Object.keys(sizes)) this.data[k] = []; }
  put(v: Record<string, readonly number[]>): number { for (const k of Object.keys(this.sizes)) this.data[k]!.push(...v[k]!); return this.count++; }
  /** Rows of equal length become a sheet. */
  sheet(first: number, across: number, rows: number): void { for (let j = 0; j < rows - 1; j++) for (let i = 0; i < across - 1; i++) { const a = first + j * across + i; this.ix.push(a, a + 1, a + across, a + 1, a + across + 1, a + across); } }
  build(): T.BufferGeometry { const g = new T.BufferGeometry(); for (const [k, n] of Object.entries(this.sizes)) g.setAttribute(k, new T.Float32BufferAttribute(this.data[k]!, n)); g.setIndex(this.ix); return g; }
}

/** aVane: across -1…1, along 0…1, kind, seed. aBone: head share, or joint number with its own value (10 tail, 20 shin, 30 foot, 31 toe, 40 lower bill). */
export function sparrowBody(): T.BufferGeometry {
  const bag = new Bag({ position: 3, normal: 3, aInk: 3, aEdge: 3, aVane: 4, aBone: 4 }), rnd = random(5150), hull = wrap(2);
  for (const q of hull.p) { const c = paint(q, () => .5), n = slope(q); bag.put({ position: add(q, n, -.35), normal: n, aInk: c.ink, aEdge: c.edge, aVane: [0, .5, 0, .5], aBone: [0, headShare(q), 0, 0] }); }
  bag.ix.push(...hull.ix);
  // ---- small feathers, spread evenly by area -------------------------------------------------------
  const area: number[] = []; let total = 0; for (let i = 0; i < hull.ix.length; i += 3) { const [a, b, c] = [hull.p[hull.ix[i]!]!, hull.p[hull.ix[i + 1]!]!, hull.p[hull.ix[i + 2]!]!], fine = headShare(a) > .4 ? 3.4 : 1; total += size(cross(sub(b, a), sub(c, a))) * fine; area.push(total); }
  const bill: V = [0, 72, 46];
  for (let made = 0; made < 1750; made++) {
    const want = rnd() * total; let lo = 0, hi = area.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (area[m]! < want) lo = m + 1; else hi = m; }
    const s = Math.sqrt(rnd()), t = rnd(), [a, b, c] = [0, 1, 2].map(k => hull.p[hull.ix[lo * 3 + k]!]!) as [V, V, V], root = onto([0, 1, 2].map(k => a[k]! * (1 - s) + b[k]! * s * (1 - t) + c[k]! * s * t) as V), look = paint(root.p, rnd), h = headShare(root.p); if (Math.hypot(root.p[2] - 25.8, root.p[1] - 74.8) < 2.9 && Math.abs(root.p[0]) > 6 || root.p[2] > 37) continue;
    // They grow away from the bill on the head, and towards the tail on the trunk.
    let flow = add(unit(sub(root.p, bill)), out(0, -1, 0).map((e, k) => e - out(0, 0, 0)[k]!) as V, (1 - h) * 2.6); flow = add(flow, [rnd() - .5, rnd() - .5, rnd() - .5], .34); flow = unit(add(flow, root.n, -dot(flow, root.n))); const side = cross(root.n, flow), first = bag.count, high = look.lift * (.7 + .6 * rnd()), seed = rnd();
    for (const k of [0, .5, 1]) for (const e of [-1, 1]) { const q = onto(add(add(root.p, flow, look.long * k), side, look.wide * .5 * e)), w = headShare(q.p); bag.put({ position: add(q.p, q.n, k ? high * (.45 + .55 * k) : -.3), normal: unit(add(add(q.n, side, .22 * e), flow, -.10 + .20 * k)), aInk: look.ink, aEdge: look.edge, aVane: [e, k, look.kind, seed], aBone: [0, w, 0, 0] }); }
    bag.sheet(first, 2, 3);
  }
  const tube = (points: readonly V[], r: readonly number[], n: number, ink: Ink, kind: number, bone: (j: number) => readonly number[], flat = 1) => { const first = bag.count; points.forEach((p, j) => { const d = unit(sub(points[Math.min(points.length - 1, j + 1)]!, points[Math.max(0, j - 1)]!)), a = unit(cross(Math.abs(d[0]) > .9 ? [0, 1, 0] : [1, 0, 0], d)), b = cross(d, a); for (let i = 0; i <= n; i++) { const w = i / n * TAU, m = add([a[0] * Math.cos(w), a[1] * Math.cos(w), a[2] * Math.cos(w)], b, Math.sin(w) * flat); bag.put({ position: add(p, m, r[j]!), normal: unit(m), aInk: ink, aEdge: ink, aVane: [i / n, j / (points.length - 1), kind, .5], aBone: bone(j) }); } }); bag.sheet(first, n + 1, points.length); };
  // ---- bill: two halves with a ridge, deep at the base ----------------------------------------------
  const dark = rgb(52, 48, 50), horn = rgb(96, 88, 84);
  for (const low of [0, 1]) { const first = bag.count, n = 8, rows = 6; for (let j = 0; j < rows; j++) for (let i = 0; i <= n; i++) { const t = j / (rows - 1), a = i / n * Math.PI, k = (1 - t) ** .72 * (1 - .10 * Math.sin(t * Math.PI)), z = 34.6 + (low ? 8.4 : 9.6) * t, gape = 72.4 - 1.25 * t + (low ? -.05 : 0), wide = 3.7 * k + .05, tall = low ? 3.3 * k : 4.3 * k + .08, c = Math.cos(a), s2 = Math.sin(a) ** .82; bag.put({ position: [c * wide, gape + (low ? -1 : 1) * s2 * tall, z], normal: unit([c, (low ? -1 : 1) * s2 * 1.1, .34]), aInk: low ? blend(dark, horn, .6 * (1 - t)) : dark, aEdge: dark, aVane: [0, t, 6, .5], aBone: [low ? 40 : 0, 1, 0, 0] }); } bag.sheet(first, n + 1, rows); }
  // ---- eyes -----------------------------------------------------------------------------------------
  for (const s of [-1, 1]) { const q = onto([s * 11, 74.8, 25.8]), c = add(q.p, q.n, -1.05), first = bag.count, n = 12; for (let j = 0; j <= 8; j++) for (let i = 0; i <= n; i++) { const e = j / 8 * Math.PI, a = i / n * TAU, m: V = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)]; bag.put({ position: add(c, m, 2.45), normal: m, aInk: rgb(38, 24, 18), aEdge: q.n, aVane: [0, 0, 7, s], aBone: [0, 1, 0, 0] }); } bag.sheet(first, n + 1, 9); }
  // ---- tail: twelve feathers that open like a fan -----------------------------------------------------
  for (let i = 0; i < 12; i++) { const rank = (i - 5.5) / 5.5, first = bag.count, long = 50 - 1.6 * Math.abs(rank) + 2.5 * rank * rank; for (let j = 0; j <= 4; j++) for (const e of [-1, 0, 1]) { const t = j / 4; bag.put({ position: [rank * 3.2 + e * 3.7, -Math.abs(rank) * 1.4 - Math.abs(e) * .35 - 1.6 * t * t, -long * t], normal: unit([rank * .35 + e * .22, 1, .05]), aInk: TAIL, aEdge: blend(TAIL, BUFF, .55), aVane: [e * (rank < 0 ? -1 : 1), t, 5, (i + .5) / 12], aBone: [10, rank, 0, 0] }); } bag.sheet(first, 3, 5); }
  // ---- legs: feathered shin, bare foot bone, four toes ----------------------------------------------------
  const flesh = rgb(196, 138, 112);
  for (const s of [-1, 1]) {
    tube([0, .22, .5, .78, 1].map(t => [0, t, 0] as V), [6.2, 5.6, 3.9, 2.2, 1.2], 8, FLANK, 0, j => [20, j / 4, s, 0]);
    tube([0, .25, .5, .75, 1].map(t => [0, t, 0] as V), [1.15, .85, .78, .85, 1.2], 6, flesh, 8, j => [30, j / 4, s, 0]);
    for (const [a, long] of [[-.42, 9], [0, 11.5], [.42, 9.5], [Math.PI, 8]] as const) { const d = (r: number, y: number): V => [Math.sin(a) * r, y, Math.cos(a) * r]; tube([d(0, 1.5), d(long * .3, 1.5), d(long * .55, .95), d(long * .8, 1.0), d(long, .8), d(long + 1.6, .9), d(long + 3.6, .1)], [1.05, .85, .82, .78, .72, .42, .10], 5, flesh, 8, () => [31, 0, s, 0]); }
  }
  return bag.build();
}

/** Every vertex of a wing knows three places: folded, half open and open. The shader leads it through them. */
export function sparrowWings(): T.BufferGeometry {
  const bag = new Bag({ position: 3, aHalf: 3, aFull: 3, aFold: 4, aOpen: 3, aInk: 3, aEdge: 3, aVane: 4 }), rnd = random(808);
  interface Quill { fold: readonly [number, number, number]; open: readonly [number, number, number]; long: number; wide: number; layer: number; ink: Ink; edge: Ink; kind: number; rows: number; under?: boolean; drop?: number }
  const lay = (u: number, v: number, layer: number, under: boolean): V => out(Math.hypot(girth(u, v), 4) + (under ? -1.4 : mix(.9, .7, smooth(15, 25, u))) + layer * mix(.34, .14, smooth(12, 25, u)), u, v), rad = Math.PI / 180;
  const quill = (q: Quill) => {
    const [fu, fv, fa] = q.fold, [ox, ou, oa] = q.open, cf = Math.cos(fa * rad), sf = Math.sin(fa * rad), co = Math.cos(oa * rad), so = Math.sin(oa * rad), seed = rnd(), across = q.kind === 5 ? [-1, 0, 1] : [-1, 1], rootF = lay(fu, fv, q.layer, !!q.under), height = 9.5 + (q.under ? -1.6 : q.layer * .30), rootO: V = [ox, ou, height], put = (side: number) => {
      const first = bag.count;
      for (let j = 0; j < q.rows; j++) for (const e of across) {
        const t = j / (q.rows - 1), l = q.long * t, w = q.wide * .5 * e, u = fu - cf * l + sf * w, v = fv + sf * l + cf * w, pF = lay(u, v, q.layer + (q.kind === 5 ? 0 : t * 1.6), !!q.under), probe = out(Math.max(5, girth(u, v)), u, v), nF = unit(add(slope(probe), [.5, 0, 0]));
        const pO: V = [ox + co * l + so * w, ou - so * l + co * w, height - (q.drop ?? .06) * q.long * t * t + e * q.wide * .05 - (e ? 0 : -.25) + (q.kind === 5 ? 0 : (q.under ? -.5 : .5) * t)], flip = q.under ? -1 : 1;
        const a = sub(pF, rootF), O = out(pO[0], pO[1], pO[2]), R = out(...rootO), b = sub(O, R), la = size(a), lb = size(b), dir = unit(add(unit(a), unit(b))), half = la < .01 ? add(rootF, R).map(k => k / 2) as V : add(add(rootF, R).map(k => k / 2) as V, dir, (la + lb) / 2), up = sub(out(0, 0, 1), out(0, 0, 0)), m = (p: V): V => [p[0] * side, p[1], p[2]];
        bag.put({ position: m(pF), aHalf: m(half), aFull: m(O), aFold: [...m(nF), side], aOpen: m(unit(add([e * .20 * so * flip, 0, 0], [up[0] * flip, up[1] * flip, up[2] * flip]))), aInk: q.ink, aEdge: q.edge, aVane: [e, t, q.kind, seed] });
      }
      bag.sheet(first, across.length, q.rows);
    }; put(1); put(-1);
  };
  const wrist: P2 = [42, 22], elbow: P2 = [25, 9], tip: P2 = [62, 17], on = (a: P2, b: P2, t: number): P2 => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  // Nine primaries. The outer ones reach straight out, the inner ones point back.
  [45, 46, 47, 49, 51, 53, 54, 53, 50].forEach((long, i) => { const t = i / 8, [x, u] = on(wrist, tip, t), a = mix(14, 7, 1 - t), end = [[-27, 13.8], [-29, 13.8], [-31, 13.7], [-34, 13.6], [-38, 13.5], [-42, 13.3], [-44, 13], [-44.5, 12.6], [-44, 12.2]][i]!; quill({ fold: [end[0]! + Math.cos(a * rad) * long, end[1]! - Math.sin(a * rad) * long, a], open: [x, u, mix(80, 13, t ** 1.1)], long, wide: 8.6, layer: i * -.10, ink: WING, edge: blend(WING, BUFF, i > 2 ? .85 : .6), kind: 5, rows: 6, drop: .07 }); });
  for (let j = 0; j < 6; j++) { const t = (j + .5) / 6, [x, u] = on(wrist, elbow, t); quill({ fold: [14 - j * .5, 1.5 + j * 1.55, mix(14, 7, t)], open: [x, u, mix(82, 98, t)], long: 43 - j * 1.1, wide: 9.6, layer: 1 + j * .22, ink: WING, edge: blend(BUFF, CHESTNUT, .35), kind: 5, rows: 5 }); }
  for (let k = 0; k < 3; k++) quill({ fold: [9 + k, 10.6 + k * 1.7, 6 - k * 1.6], open: [23 - k * 4, 8.5 + k * .8, 100 + k * 6], long: 34 - k * 4.5, wide: 10.5, layer: 2.5 + k * .4, ink: blend(WING, BLACK, .35), edge: blend(BUFF, CHESTNUT, .4), kind: 3, rows: 5 });
  for (let i = 0; i < 7; i++) { const t = i / 6, [x, u] = on(wrist, tip, t * .95); quill({ fold: [13, -3.6 + i * .55, 10], open: [x, u + 1.5, mix(80, 20, t)], long: 17 - 3 * t, wide: 6, layer: 2.2, ink: blend(WING, BLACK, .3), edge: BUFF, kind: 3, rows: 3 }); }
  for (let g = 0; g < 9; g++) { const t = g / 8, [x, u] = t < .7 ? on(wrist, elbow, t / .7) : on(elbow, [14, 12], (t - .7) / .3); quill({ fold: [15.5, -2.6 + g * 1.85, 11 - 6 * t], open: [x, u + 2, mix(82, 106, t)], long: 16.5, wide: 7.4, layer: 3.6 + g * .12, ink: blend(WING, BLACK, .3), edge: blend(PALE, BUFF, .55), kind: 4, rows: 4 }); }
  for (let m = 0; m < 8; m++) { const t = m / 7, [x, u] = on([40, 25], [14, 14], t); quill({ fold: [18.6, -1.4 + m * 1.85, 10 - 5 * t], open: [x, u + 1.5 * Math.sin(t * 3), mix(84, 104, t)], long: 10.5, wide: 6.4, layer: 5 + m * .1, ink: STREAK, edge: blend(WHITE, PALE, .5), kind: 4, rows: 3 }); }
  for (let row = 0; row < 5; row++) for (let m = 0; m < 9; m++) { const t = Math.min(1, (m + .5 * (row & 1)) / 8.5), k = rnd(), [x, u] = on([42, 27.5 - row * .9], [13, 22 - row * 1.4], t); quill({ fold: [25.6 - row * 1.7 - 1.6 * t + k, -2.2 + (m + .5 * (row & 1)) * 1.9, 8 + 8 * (k - .5)], open: [x, u + 1.2, mix(76, 98, t)], long: 6.2, wide: 4.8, layer: 7.4 - row * .4, ink: blend(blend(CHESTNUT, BLACK, .22), MANTLE, .25 * k), edge: blend(CHESTNUT, BUFF, .22 + .3 * k), kind: 1, rows: 3 }); }
  // From below the wing is pale grey.
  for (let row = 0; row < 3; row++) for (let m = 0; m < 9; m++) { const t = m / 8, [x, u] = on([46 + row * 3, 26 - row * 4], [13, 21 - row * 5], t); quill({ fold: [20 - row * 2, m * 1.4, 8], open: [x, u, mix(64, 98, t)], long: 12 - row, wide: 6.6, layer: row * -.2, ink: blend(GREY, TAIL, .35 + .3 * rnd()), edge: blend(GREY, WHITE, .3), kind: 1, rows: 3, under: true }); }
  for (let i = 0; i < 2; i++) quill({ fold: [15 - i, -4.4 + i * .8, 11], open: [44 + i * 2, 24.5, 48 - 14 * i], long: 13, wide: 4.4, layer: 4, ink: WING, edge: BUFF, kind: 3, rows: 3 });
  return bag.build();
}
type P2 = readonly [number, number];
