// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What hangs from her waist: the skirt of the coat, which is open in front, and skirts that close all round.
import {Vector3} from 'three';
import {columns, pins, waist, type Pin} from './rest.ts';
import {clamp, mix} from './signal.ts';

export interface Sheet {
  /** Points round the waist and rows down to the hem. The body carries the first two rows. */
  across: number; down: number; drop: number;
  /** Columns in a panel. The coat has two, sewn together down the back as far as the vent. A closed skirt is one that ends where it began. */
  half: number; closed: boolean; vent: number;
  /** For every column where it hangs, first the upper row and then the lower one. */
  pins: readonly Pin[];
  /** How much wider a row is cut than the waist. */
  flare(row: number): number;
  /** Down to the floor, so that it slides over the shoes. */
  shoes: boolean;
  /** How easily it bends: down, across two columns and across four. Larger is softer. */
  bend: readonly [number, number, number];
}

/** The skirt of the coat. */
const half = columns + 1 >> 1, doubled = (row: number): Pin[] => Array.from({length: columns + 1}, (_, c) => pins[row * columns + (c < half ? c : c - 1)]!);
const coat: Sheet = {across: columns + 1, half, down: 26, drop: .0295, closed: false, vent: 15, shoes: false, pins: [...doubled(0), ...doubled(1)], flare: r => 1 + .5 * clamp((r - 1) / 25, 0, 1) ** .72, bend: [22, 30, 170]};

/** The front edges of the jacket stand off the pullover. A skirt goes in under them, this many pins before each edge. */
const TUCK = 4, FRONT = [[-.088, .1175], [-.032, .125], [.032, .125], [.088, .1175]] as const, UNDER = .003;
type Shares = Map<string, number>;
/** A waistband all round, as `count` pins at even distances. It begins at the left front like the coat and ends across the front. */
function ring(row: number, count: number, top: boolean): Pin[] {
  const all = waist.length / 2, side = top ? waist.slice(row * all, (row + 1) * all) : pins.slice(row * columns + TUCK, (row + 1) * columns - TUCK), y = side[0]!.p.y;
  // The legs do not pull at a waistband.
  const shares = (w: Pin['w']): Shares => { const to: Shares = new Map(); for (const [name, k] of w) { const bone = name.startsWith('thigh') ? 'hips' : name; to.set(bone, (to.get(bone) ?? 0) + k); } return to; };
  const blend = (a: Shares, b: Shares, k: number): Shares => { const to: Shares = new Map(); for (const name of new Set([...a.keys(), ...b.keys()])) to.set(name, mix(a.get(name) ?? 0, b.get(name) ?? 0, k)); return to; };
  const from = shares(side.at(-1)!.w), to = shares(side[0]!.w);
  const points = [...side.map(({p, n, w}) => ({p: p.clone().addScaledVector(n, top ? 0 : -UNDER), w: shares(w)})), ...(top ? [] : FRONT).map(([x, z]) => ({p: new Vector3(x, y, z), w: blend(from, to, (x + .12) / .24)}))];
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
const skirt = (across: number, down: number, long: number, wide: number, bend: Sheet['bend'], {shoes = false, top = false} = {}): Sheet => ({
  across, half: across, down, drop: long / (down - 1), closed: true, vent: 0, shoes, pins: [...ring(0, across, top), ...ring(1, across, top)], flare: r => 1 + (wide - 1) * clamp((r - 1) / (down - 1), 0, 1) ** .92, bend,
});
export const sheets = {
  coat,
  /** To the middle of the calf, with a lot of cloth in it. */
  midi: skirt(66, 26, .795, 2.55, [22, 60, 420]),
  /** To the shoes, falling close and heavy. */
  long: skirt(66, 32, 1.125, 2.75, [40, 300, 2000], {shoes: true}),
  /** The lower half of a satin dress: narrower than the midi, and so soft that it lies on the legs. */
  slip: skirt(66, 28, .84, 2.1, [36, 220, 1400], {top: true}),
  /** To the shoes in leather, which bends in few large folds. */
  column: skirt(66, 32, 1.125, 2.3, [16, 70, 480], {shoes: true, top: true}),
  /** Trousers: only the waist, which the body carries. */
  none: skirt(66, 2, .0295, 1, [1, 1, 1], {top: true}),
} as const satisfies Record<string, Sheet>;
export type Cut = keyof typeof sheets;
