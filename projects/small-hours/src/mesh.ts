// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Soft bodies are written down as fields, how far a point is from the skin, and get their surface from here.
import * as T from 'three';
import {clamp, mix} from './place';

export type V = [number, number, number];
export type Field = (p: V) => number;
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const round = (p: V, c: V, r: number) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r;
export const egg = (p: V, c: V, r: V) => { const q: V = [(p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]], k = Math.hypot(...q), g = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]); return k < 1e-6 ? -Math.min(...r) : k * (k - 1) / g; };
export function limb(p: V, a: V, b: V, ra: number, rb: number) { const ab = sub(b, a), h = clamp(dot(sub(p, a), ab) / dot(ab, ab), 0, 1); return round(p, add(a, ab, h), mix(ra, rb, h)); }
export const melt = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * h * k / 6; };
export function slope(skin: Field, p: V, e = .06): V {
  return unit([skin([p[0] + e, p[1], p[2]]) - skin([p[0] - e, p[1], p[2]]), skin([p[0], p[1] + e, p[2]]) - skin([p[0], p[1] - e, p[2]]), skin([p[0], p[1], p[2] + e]) - skin([p[0], p[1], p[2] - e])]);
}

/** One closed surface through a field: a vertex in every cell that it crosses. */
export function sheet(skin: Field, lo: V, span: V, cell: number) {
  const n = span.map(s => Math.ceil(s / cell)) as V, w = n[0] + 1, h = n[1] + 1;
  const at = (i: number, j: number, k: number) => (k * h + j) * w + i, field = new Float32Array(w * h * (n[2] + 1));
  for (let k = 0; k <= n[2]; k++) for (let j = 0; j <= n[1]; j++) for (let i = 0; i <= n[0]; i++) field[at(i, j, k)] = skin([lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell]);
  const points: V[] = [], which = new Int32Array(field.length).fill(-1), index: number[] = [];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    let sum: V = [0, 0, 0], count = 0;
    const v = (c: number) => field[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]!;
    for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) {
      if (c & bit) continue;
      const a = v(c), b = v(c | bit);
      if (a < 0 === b < 0) continue;
      const t = a / (a - b);
      sum = add(sum, [(c & 1) + (bit === 1 ? t : 0), (c >> 1 & 1) + (bit === 2 ? t : 0), (c >> 2) + (bit === 4 ? t : 0)]); count++;
    }
    if (!count) continue;
    which[at(i, j, k)] = points.length;
    points.push([lo[0] + (i + sum[0] / count) * cell, lo[1] + (j + sum[1] / count) * cell, lo[2] + (k + sum[2] / count) * cell]);
  }
  for (let k = 1; k < n[2]; k++) for (let j = 1; j < n[1]; j++) for (let i = 1; i < n[0]; i++) {
    const here = field[at(i, j, k)]! < 0;
    for (const [di, dj, dk, u, v] of [[1, 0, 0, [0, 1, 0], [0, 0, 1]], [0, 1, 0, [0, 0, 1], [1, 0, 0]], [0, 0, 1, [1, 0, 0], [0, 1, 0]]] as const) {
      if (here === field[at(i + di, j + dj, k + dk)]! < 0) continue;
      const q = (a: number, b: number) => which[at(i - u[0] * a - v[0] * b, j - u[1] * a - v[1] * b, k - u[2] * a - v[2] * b)]!;
      const a = q(1, 1), b = q(0, 1), c = q(0, 0), d = q(1, 0);
      if (Math.min(a, b, c, d) < 0) continue;
      if (here) index.push(a, b, c, a, c, d); else index.push(a, c, b, a, d, c);
    }
  }
  const normals = points.map((p, i) => { let q = p; for (let s = 0; s < 2; s++) q = add(q, slope(skin, q), -skin(q)); points[i] = q; return slope(skin, q); });
  return {points, normals, index};
}
/** The same, ready to draw, with a colour for each point. */
export function solid(skin: Field, lo: V, span: V, cell: number, dye: (p: V, n: V) => T.Color) {
  const {points, normals, index} = sheet(skin, lo, span, cell), g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals.flat(), 3));
  g.setAttribute('color', new T.Float32BufferAttribute(points.flatMap((p, i) => dye(p, normals[i]!).toArray()), 3));
  g.setIndex(index);
  return g;
}
