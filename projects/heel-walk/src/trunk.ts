// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Her figure between the ribs and the thighs. Both bodies came out as wide at the waist as at the hips. Here the waist is taken in,
// and here is the one smooth shape of her hips on which skirts, the coat and her own hands lie.
import {Vector3} from 'three';
import {clamp, keyed, mix, smooth} from './signal.ts';

/** The coat goes over everything and keeps some room, held by its belt. What she wears by itself lies close to her. */
export type Worn = 'coat' | 'top';
/** What is left of the width and the depth where the waist is narrowest, and the line from which the depth counts. */
const TAKEN: Record<Worn, {wide: number; deep: number; middle: number}> = {coat: {wide: .8, deep: .78, middle: -.012}, top: {wide: .79, deep: .765, middle: -.016}};
/** 1 at the waist, 0 on the hips and below the bust. */
const narrow = (y: number): number => smooth((y - .85) / .165) * (1 - smooth((y - 1.04) / .15));

/** Move a point of the modelled body, or with `n` also the way its surface looks. `share` is how far it belongs to the trunk and not to an arm. */
export function waisted(p: Vector3, worn: Worn, share = 1, n?: Vector3): Vector3 {
  const {wide, deep, middle} = TAKEN[worn], k = narrow(p.y) * share; if (k <= 0) return p;
  const kx = 1 + (wide - 1) * k, kz = 1 + (deep - 1) * k, x = p.x, z = p.z - middle;
  if (n) { const steep = (narrow(p.y + .001) - narrow(p.y - .001)) / .002 * share; n.set(n.x / kx, n.y - n.x / kx * x * (wide - 1) * steep - n.z / kz * z * (deep - 1) * steep, n.z / kz).normalize(); }
  p.x = x * kx; p.z = middle + z * kz; return p;
}

/** Heights of the modelled body between which her hips have a shape. Below it the legs go on by themselves. */
const LOW = .62, HIGH = 1.04, STEPS = 84;
const MIDDLE = .008;
/** Half of the width, and how far she reaches forward and back of `MIDDLE`: flat in front, and behind one line from the small of the back over the seat to the thighs. */
const half = keyed([[.66, .148], [.74, .15], [.8, .152], [.85, .152], [.89, .145], [.93, .131], [.97, .116], [1.012, .106], [HIGH, .105]]);
const front = keyed([[.66, .082], [.74, .092], [.8, .1], [.86, .106], [.91, .104], [.95, .097], [.985, .088], [1.012, .084], [HIGH, .085]]);
const behind = keyed([[.66, .092], [.71, .107], [.76, .122], [.81, .129], [.85, .124], [.89, .11], [.93, .094], [.97, .082], [1.012, .077], [HIGH, .078]]);
/** At the lower end the shape closes between the thighs like a bowl. */
const bowl = (y: number): number => Math.sqrt(Math.max(0, 1 - clamp((.72 - y) / (.72 - LOW), 0, 1) ** 2));
const table = Float64Array.from({length: (STEPS + 1) * 3}, (_, i) => { const y = LOW + Math.floor(i / 3) * (HIGH - LOW) / STEPS; return [half, front, behind][i % 3]!(y) * bowl(y); });
const at = (y: number, what: 0 | 1 | 2): number => { const f = clamp((y - LOW) / (HIGH - LOW), 0, .99999) * STEPS, i = Math.floor(f); return mix(table[i * 3 + what]!, table[i * 3 + 3 + what]!, f - i); };

/** How far out of the middle a point lies, where 1 is on her hips when they are thicker by `room` on every side. 9 where she has none. */
export function hips(x: number, y: number, z: number, room: number): number {
  if (y < LOW || y > HIGH) return 9; const a = at(y, 0), dz = z - MIDDLE, d = at(y, dz > 0 ? 1 : 2); if (a < .01) return 9;
  return Math.hypot(x / (a + room), dz / (d + room));
}
hips.middle = MIDDLE;
/** The place on her hips that lies at a height in the direction of x and z. */
export function onHips(x: number, y: number, z: number, room: number): Vector3 { const k = 1 / hips(x, y, z, room); return new Vector3(x * k, y, MIDDLE + (z - MIDDLE) * k); }
const UNDER = -.002;
/** What she wears under the coat ends on her hips. It was modelled as loose as the coat, and came out through it. Down the thighs this fades out. */
export function tucked(p: Vector3, share: number): Vector3 {
  const k = smooth((1 - p.y) / .035) * smooth((p.y - .715) / .11) * share, far = k > 0 ? hips(p.x, p.y, p.z, UNDER) : 0; if (far <= 1 || far > 2) return p;
  const s = mix(1, 1 / far, k); p.x *= s; p.z = MIDDLE + (p.z - MIDDLE) * s; return p;
}
/** The way round her hips at a height, with room for the cloth. */
export function round(y: number, room: number): number {
  let sum = 0; const a = at(y, 0) + room, p = (i: number): [number, number] => { const w = i / 64 * Math.PI * 2, c = Math.cos(w); return [Math.sin(w) * a, c * (at(y, c > 0 ? 1 : 2) + room)]; };
  for (let i = 0; i < 64; i++) { const [q, r] = [p(i), p(i + 1)]; sum += Math.hypot(q[0] - r[0], q[1] - r[1]); } return sum;
}
/** Which part carries a place: the hips below, the small of the back above. */
export const lifted = (y: number): number => smooth((y - .87) / .12);

/** How a skirt widens downwards, against its waist: quickly to go over the hips, and then from there to the hem. */
export interface Flare {/** What the hips need, and within how many metres. */ hip: number; soon: number; /** What the hem has on top of that, and how late it comes: 1 is an even cone. */ hem: number; late: number; long: number}
export const widened = ({hip, soon, hem, late, long}: Flare, down: number): number => 1 + hip * (1 - Math.exp(-down / soon)) + hem * clamp(down / long, 0, 1) ** late;
