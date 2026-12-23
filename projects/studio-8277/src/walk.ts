// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Plan } from './plan.ts';
import type { Rect } from './interior.ts';

type Passage = { axis: 0 | 1; center: number; start: number; end: number };
type Pair = [number, number];
const shoulder = 0.155,
  profile = 0.112;

// Discover opposing edges in the current model. A sofa and a post can be offset
// longitudinally and still overlap the walker's shoulders.
function passages(rects: Rect[]) {
  const lanes: Passage[] = [];
  for (const axis of [0, 1] as const) {
    const across = 1 - axis;
    for (const a of rects)
      for (const b of rects) {
        const low = a[across] + a[across + 2] / 2,
          high = b[across] - b[across + 2] / 2;
        const width = high - low;
        if (width < 2 * profile + 0.008 || width > 0.43) continue;
        const start = Math.max(a[axis] - a[axis + 2] / 2, b[axis] - b[axis + 2] / 2) - shoulder;
        const end = Math.min(a[axis] + a[axis + 2] / 2, b[axis] + b[axis + 2] / 2) + shoulder;
        if (end > start) lanes.push({ axis, center: (low + high) * 0.5, start, end });
      }
  }
  return lanes;
}

export function walkingSpace(p: Plan, furniture: Rect[]) {
  const { W, F, Z, office: o, Y, B, J, T: depth, C, A, Q } = p;
  const rects: Rect[] = [
    [A, F, C, C],
    [B, F, C, C],
    [1.26, F, 2.52, 0.12],
    // Both faces of the curtain wall are solid except for the modeled opening.
    [(o.left + J) / 2, Z, J - o.left, 0.125],
    [(o.exit + Y) / 2, Z, Y - o.exit, 0.125],
    [o.left, (Z + depth) / 2, 0.11, depth - Z],
    [Y, (Z + depth) / 2, 0.11, depth - Z],
    [0.36, Z, 0.75, 0.16],
    [0.35, depth - 0.27, 0.54, 0.44],
    ...furniture,
  ];
  const lanes = passages(rects);
  function fits(x: number, z: number, rx = shoulder, rz = shoulder) {
    if (x < shoulder || x > W - shoulder || z < 0.34 || z > depth - shoulder) return false;
    if (z < p.U && x < 0.07 + Q - Math.sqrt(Math.max(0, Q * Q - (Q - 0.16) ** 2)) + shoulder) return false;
    if (Math.abs(z - Z) < 0.225 && x > Y && x < Y + 1.24) return false;
    if (z > F && z < F + 0.38 && x < 2.36) return false;
    return !rects.some(([u, t, w, d]) => Math.abs(x - u) < w * 0.5 + rx && Math.abs(z - t) < d * 0.5 + rz);
  }
  function clear(x: number, z: number) {
    // The body stays side-on alongside the longer obstacle until there is room
    // to square the shoulders. Never shrink both axes at the same time.
    return fits(x, z) || fits(x, z, profile, shoulder) || fits(x, z, shoulder, profile);
  }
  function walk(x: number, z: number, dx: number, dz: number) {
    const at: Pair = [x, z],
      steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.027));
    const axis = Math.abs(dx) > Math.abs(dz) ? 0 : 1,
      across = 1 - axis;
    const stride: Pair = [dx / steps, dz / steps];
    for (let i = 0; i < steps; i++) {
      const delta: Pair = [...stride];
      // Ease toward the nearest gap only when travelling into it. Never rotate
      // the user's view, jump across a collider or pull them back on exit.
      let best = 0.46;
      for (const lane of lanes) {
        if (lane.axis !== axis || !stride[axis]) continue;
        const dir = Math.sign(stride[axis]);
        const ahead = dir > 0 ? lane.start - at[axis] : at[axis] - lane.end;
        const offset = lane.center - at[across];
        if (ahead > 1.12 || ahead < lane.start - lane.end || Math.abs(offset) >= best) continue;
        if (ahead > 0 && Math.abs(offset - (ahead * stride[across]) / Math.abs(stride[axis])) > 0.49) continue;
        const test: Pair = [...at];
        test[across] = lane.center;
        test[axis] = (lane.start + lane.end) / 2;
        if (!clear(...test)) continue;
        best = Math.abs(offset);
        // A neighbouring gap may start nearer but lie on the wrong side of
        // the same column. Reserve the closer line before steering begins.
        if (ahead > 0.62) {
          delta[0] = stride[0];
          delta[1] = stride[1];
          continue;
        }
        const step = Math.hypot(...stride) * 0.68;
        delta[across] = Math.sign(offset) * Math.min(step * 0.85, best);
        delta[axis] = dir * Math.sqrt(Math.max(0, step * step - delta[across] ** 2));
      }
      for (const k of [across, axis]) {
        const next: Pair = [...at];
        next[k] += delta[k];
        if (clear(...next)) at[k] = next[k];
      }
    }
    return at;
  }
  return { clear, walk };
}
