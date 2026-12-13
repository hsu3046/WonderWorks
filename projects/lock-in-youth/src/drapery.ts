// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';

export const pavilionFloor = 0.138;
// Leave the deepest folds clear of the plaster behind the serving counter.
export const ritualTrack = -3.555;
export const rearTrack = -22.61;
export const frontTrack = -18.371;

// The cloth is anchored at the heading. The recess includes the deepest fold,
// even at oblique viewing angles and when a moving panel gathers at the sides.
export function pleats(w: number, h: number, fold: number, hem = 0) {
  const geo = new T.PlaneGeometry(w, h, Math.ceil(w / fold) * 14, 18);
  const a = geo.getAttribute('position');
  for (let i = 0; i < a.count; i++) {
    const u = a.getX(i),
      v = a.getY(i) / h + 0.5;
    const t = (u * 2 * Math.PI) / fold + 0.25 * Math.sin(3 * u) + 0.43 * Math.cos(u * 6 + v * 2);
    const r =
      fold * (0.225 * Math.sin(t) + 0.046 * Math.sin(2 * t) + 0.041 * Math.sin(t * 1.2)) +
      0.021 * Math.cos(u * 3 + v * 4);
    // The sewn heading sits flush inside the rail.
    const pleat = T.MathUtils.smoothstep((1 - v) * h, 0.065, 0.29);
    const selvedge = T.MathUtils.smoothstep(w / 2 - Math.abs(u), 0, 0.064);
    const y = hem + v * (h - hem) + 0.0016 * Math.sin(t) * (1 - v);
    a.setXYZ(i, u, y - h * 0.5, r * pleat * selvedge);
  }
  geo.computeVertexNormals();
  return geo;
}
