// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The impulse solver can leave a small positional error in a compressed
// train of tiles. Project only along the plinth, preserving height, angle,
// contact with the marbles and the solver's velocities and impact times.
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { RigidBody } from '@dimforge/rapier3d-compat';
import { layout, tiles } from './plan.ts';

const allowance = 0.008; // cm, less than one tenth of a millimetre
export function tileProjection() {
  const parts = layout().filter(b => b.id.startsWith('tile'));
  const half = new Vector3(...parts[0].parts[0].size).multiplyScalar(0.5);
  const row = parts.map(b => ({
    id: b.id,
    center: new Vector3(),
    axes: [new Vector3(), new Vector3(), new Vector3()] as const,
  }));
  type Tile = (typeof row)[number];
  const delta = new Vector3(),
    axis = new Vector3(),
    q = new Quaternion(),
    matrix = new Matrix4();
  function span(a: Tile, n: Vector3) {
    return (
      Math.abs(n.dot(a.axes[0])) * half.x + Math.abs(n.dot(a.axes[1])) * half.y + Math.abs(n.dot(a.axes[2])) * half.z
    );
  }
  function constraint(a: Tile, b: Tile) {
    delta.subVectors(b.center, a.center);
    let shift = Infinity;
    // Separating-axis test. Find the least positive-X motion that separates
    // the pair. A negative value permits closing the existing space.
    const test = (n: Vector3) => {
      const r = span(a, n) + span(b, n) - allowance;
      const d = delta.dot(n);
      if (Math.abs(n.x) > 1e-7) shift = Math.min(shift, (r - Math.sign(n.x) * d) / Math.abs(n.x));
      else if (Math.abs(d) > r) shift = -Infinity;
    };
    for (const n of a.axes) test(n);
    for (const n of b.axes) test(n);
    for (const u of a.axes)
      for (const v of b.axes) {
        axis.crossVectors(u, v);
        if (axis.lengthSq() > 1e-12) test(axis.normalize());
      }
    return Math.max(-1, shift);
  }
  const offset = new Float64Array(tiles);
  const groups = Array.from({ length: tiles }, () => ({ start: 0, value: 0 }));
  const correction = new Map<string, number>();
  return (bodies: Map<string, RigidBody>) => {
    for (const a of row) {
      const b = bodies.get(a.id)!;
      a.center.copy(b.translation());
      q.copy(b.rotation());
      matrix.makeRotationFromQuaternion(q).extractBasis(...a.axes);
    }
    // For equal masses the minimum-squared correction is an isotonic
    // regression after subtracting the accumulated separation constraints.
    // Pool adjacent violators so resolving one pair never pushes the next
    // pair through itself.
    let count = 0;
    for (let i = 0; i < tiles; i++) {
      if (i > 0) offset[i] = offset[i - 1] + constraint(row[i - 1], row[i]);
      const group = groups[count++];
      group.start = i;
      group.value = -offset[i];
      while (count > 1) {
        const prev = groups[count - 2],
          last = groups[count - 1];
        if (prev.value <= last.value) break;
        prev.value += ((last.value - prev.value) * (i + 1 - last.start)) / (i + 1 - prev.start);
        count--;
      }
    }
    // The first and last tile transfer impulses to the two marbles. Use
    // their integrated positions as fixed boundaries of the correction.
    const upper = -offset[tiles - 1];
    if (upper < 0) throw Error('The row does not fit between the two marbles');
    for (let k = 0; k < count; k++) {
      const stop = k === count - 1 ? tiles : groups[k + 1].start;
      const base = Math.min(upper, Math.max(0, groups[k].value));
      for (let i = groups[k].start; i < stop; i++) {
        const x = base + offset[i];
        if (!Number.isFinite(x) || Math.abs(x) > 0.12)
          throw Error('Revisit the domino geometry, contact error exceeds 1.2 mm at ' + row[i].id + ' ' + x);
        correction.set(row[i].id, x);
      }
    }
    return correction;
  };
}
