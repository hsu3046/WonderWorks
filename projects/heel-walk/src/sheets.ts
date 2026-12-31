// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What hangs from her waist: the skirt of the coat, which is open in front, and skirts that close all round.
import {Vector3} from 'three';
import {columns, pins, waist, type Pin} from './rest.ts';
import {mix} from './signal.ts';
import {onHips, round, widened, type Flare} from './trunk.ts';

export interface Sheet {
  /** Points round the waist and rows down to the hem. The body carries the first two rows. */
  across: number; down: number; drop: number;
  /** Columns in a panel. The coat has two, sewn together down the back as far as the vent. A closed skirt is one that ends where it began. */
  half: number; closed: boolean; vent: number;
  /** For every column where it hangs, first the upper row and then the lower one. */
  pins: readonly Pin[];
  /** How much wider than the waist it is cut further down, and that for one row. */
  cut: Flare; flare(row: number): number;
  /** The width of a row between a column and the one before it. */
  wide(row: number, column: number): number;
  /** Down to the floor, so that it slides over the shoes. */
  shoes: boolean;
  /** How easily it bends: down, across two columns and across four. Larger is softer. */
  bend: readonly [number, number, number];
}

const along = (list: readonly Pin[]): number => list.reduce((sum, {p}, i) => sum + (i ? p.distanceTo(list[i - 1]!.p) : 0), 0);
/** Room between her hips and the cloth of a skirt, and between them and the coat, which has trousers under it. */
export const ROOM = {skirt: .007, coat: .015} as const;
/** The skirt of the coat. It opens in front, by as much below the belt as above it. */
const half = columns + 1 >> 1, doubled = (row: number): Pin[] => Array.from({length: columns + 1}, (_, c) => pins[row * columns + (c < half ? c : c - 1)]!);
const girth = along(pins.slice(0, columns)), open = pins[0]!.p.distanceTo(pins[columns - 1]!.p), coatCut: Flare = {hip: (round(.81, ROOM.coat) - open) * 1.05 / girth - 1, soon: .055, hem: .72, late: 1.1, long: .74};
const coat: Sheet = {across: columns + 1, half, down: 26, drop: .0295, closed: false, vent: 15, shoes: false, pins: [...doubled(0), ...doubled(1)], cut: coatCut, flare: r => widened(coatCut, (r - 1) * .0295), wide: (r, c) => c === 0 || c === half ? 0 : pins[c < half ? c : c - 1]!.p.distanceTo(pins[(c < half ? c : c - 1) - 1]!.p) * widened(coatCut, (r - 1) * .0295), bend: [22, 30, 170]};

/** A waistband all round, as `count` pins at even distances, this far outside the plain top. It begins at the left front like the coat and ends across the front. */
function ring(row: number, count: number, out: number): Pin[] {
  type Shares = Map<string, number>;
  const all = waist.length / 2, side = waist.slice(row * all, (row + 1) * all);
  // The legs do not pull at a waistband.
  const shares = (w: Pin['w']): Shares => { const to: Shares = new Map(); for (const [name, k] of w) { const bone = name.startsWith('thigh') ? 'hips' : name; to.set(bone, (to.get(bone) ?? 0) + k); } return to; };
  const blend = (a: Shares, b: Shares, k: number): Shares => { const to: Shares = new Map(); for (const name of new Set([...a.keys(), ...b.keys()])) to.set(name, mix(a.get(name) ?? 0, b.get(name) ?? 0, k)); return to; };
  const points = side.map(({p, n, w}) => ({p: p.clone().addScaledVector(n, out), w: shares(w)}));
  const n = points.length, long = [0]; for (let i = 0; i < n; i++) long.push(long[i]! + points[i]!.p.distanceTo(points[(i + 1) % n]!.p));
  const placed = Array.from({length: count}, (_, c) => {
    const at = c / count * long[n]!; let i = 0; while (long[i + 1]! <= at) i++; const k = (at - long[i]!) / (long[i + 1]! - long[i]!), a = points[i]!, b = points[(i + 1) % n]!;
    return {p: a.p.clone().lerp(b.p, k), w: blend(a.w, b.w, k)};
  });
  return placed.map(({w}, c) => {
    const at = (k: number): Vector3 => placed[(c + k + count) % count]!.p, p = at(0).clone().multiplyScalar(2).add(at(-1)).add(at(1)).multiplyScalar(.25), along = at(1).clone().sub(at(-1));
    return {p, n: new Vector3(-along.z, 0, along.x).normalize(), w: [...w].sort((a, b) => b[1] - a[1]).slice(0, 4)};
  });
}
/** From this height on a skirt hangs free of her hips. */
const SEAT = .8;
/** `hem` is how far it goes round at the hem, in metres. However wide that is, every skirt fits round her waist and goes smoothly over her hips. */
function skirt(across: number, down: number, long: number, hem: number, late: number, bend: Sheet['bend'], {shoes = false, under = 0} = {}): Sheet {
  const drop = long / (down - 1), held = [...ring(0, across, under), ...ring(1, across, under)], girth = along([...held.slice(0, across), held[0]!]), hip = round(.81, ROOM.skirt) * 1.01 / girth - 1, cut = {hip, soon: .05, hem: hem / girth - 1 - hip, late, long};
  // Sewn to lie on her: every column goes straight down from its place at the waist, and there is as much cloth between two of them as her hips need there.
  const before = (c: number): number => (c + across - 1) % across, gap = Array.from({length: across}, (_, c) => held[c]!.p.distanceTo(held[before(c)]!.p));
  // The hips slope, so the cloth has gone further than down when it comes to a place on them.
  const lying = held.slice(across).map(({p}) => { const line = [onHips(p.x, p.y, p.z, ROOM.skirt)]; while (line.length < down) { let y = line.at(-1)!.y, next = line[0]!; do { y -= .0005; next = onHips(p.x, y, p.z, ROOM.skirt); } while (y > SEAT && next.distanceTo(line.at(-1)!) < drop); line.push(next); } return line; });
  const wide = Array.from({length: down * across}, (_, i) => {
    const c = i % across, r = Math.max(0, Math.floor(i / across) - 1), along = r * drop; return Math.max(gap[c]!, lying[c]![r]!.distanceTo(lying[before(c)]![r]!)) + gap[c]! * (widened(cut, along) - widened({...cut, hem: 0}, along));
  });
  return {across, half: across, down, drop, closed: true, vent: 0, shoes, pins: held, cut, flare: r => widened(cut, (r - 1) * drop), wide: (r, c) => wide[r * across + c]!, bend};
}
/** Under the short jacket the skirt goes over the pullover. */
const UNDER = .004;
export const sheets = {
  coat,
  /** To the middle of the calf, with a lot of cloth in it. */
  midi: skirt(66, 26, .795, 2.35, 1.35, [22, 60, 420], {under: UNDER}),
  /** To the shoes, falling close and heavy. */
  long: skirt(66, 32, 1.125, 2.5, 1.8, [30, 150, 900], {shoes: true, under: UNDER}),
  /** The lower half of a satin dress: narrower than the midi, and so soft that it lies on the legs. */
  slip: skirt(66, 28, .84, 1.66, 2.2, [36, 220, 1400]),
  /** To the shoes in leather, which bends in few large folds. */
  column: skirt(66, 32, 1.125, 1.85, 2.2, [16, 70, 480], {shoes: true}),
  /** Trousers: only the waist, which the body carries. */
  none: skirt(66, 2, .0295, 1, 1, [1, 1, 1]),
} as const satisfies Record<string, Sheet>;
export type Cut = keyof typeof sheets;
