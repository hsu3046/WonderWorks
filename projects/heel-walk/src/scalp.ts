// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The scalp seen from inside the head: a direction for every place on it, counted from where the ponytail is tied. One
// angle says which way a strand leaves the tie, the other how far it goes. Used by tools/hair.mjs and by the page.
import {Vector3} from 'three';
import {smooth} from './signal.ts';

const rad = Math.PI / 180;
export const middle = new Vector3(0, 1.47, -.018);
/** Towards the tie, and up and to the right from there. */
export const tie = new Vector3(0, 1.468, -.12).sub(middle).normalize();
const up = new Vector3(0, 1, 0).addScaledVector(tie, -tie.y).normalize(), right = up.clone().cross(tie).normalize();
/** Unit vector from the middle of the head. `turn` is 0 upwards and grows towards her right, both in degrees. */
export function towards(turn: number, far: number, to: Vector3): Vector3 {
  const f = far * rad, t = turn * rad, s = Math.sin(f); return to.copy(tie).multiplyScalar(Math.cos(f)).addScaledVector(up, s * Math.cos(t)).addScaledVector(right, s * Math.sin(t));
}
export function whereIs(d: Vector3): [turn: number, far: number] { const t = Math.atan2(d.dot(right), d.dot(up)) / rad; return [(t + 360) % 360, Math.acos(Math.min(1, Math.max(-1, d.dot(tie)))) / rad]; }
/** Combed back: a strand from the temple passes over the ear instead of through it. */
export function combed(turn: number, far: number): number {
  const s = turn > 180 ? -1 : 1, a = s > 0 ? turn : 360 - turn, bent = a + 20 * smooth(1 - Math.abs(a - 86) / 42) * smooth((far - 66) / 40); return (s * bent + 360) % 360;
}
/** What tools/hair.mjs measured: how far the hair reaches in every direction from the tie, and how high it lies above the middle of the head. */
export interface Scalp {step: number; line: number[]; side: number[][]; turns: number; fars: number; high: number[]}
export function reader({step, line, turns, fars, high}: Scalp): {line(turn: number): number; high(turn: number, far: number): number} {
  const cell = 360 / turns, at = (t: number, f: number): number => high[(t % turns + turns) % turns * fars + Math.min(fars - 1, Math.max(0, f))]! / 1e4;
  return {
    line: turn => { const x = turn / (360 / line.length), i = Math.floor(x), a = line[i % line.length]! / 10, b = line[(i + 1) % line.length]! / 10; return Math.abs(a - b) > 8 ? (x - i < .5 ? a : b) : a + (b - a) * (x - i); },
    high: (turn, far) => { const x = turn / cell, y = far / step, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; return (at(i, j) * (1 - v) + at(i, j + 1) * v) * (1 - u) + (at(i + 1, j) * (1 - v) + at(i + 1, j + 1) * v) * u; },
  };
}
