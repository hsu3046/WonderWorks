// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { box, mesh, point, rod } from '../shared/studio';
import { pipe } from './finish';
import { railRadius as radius, type Rail } from './rails';

let steel: { painted: T.Material; bolts: T.Material } | undefined;

/** Short welded spans follow the banking, with posts every few metres. */
export function grindRail(scene: T.Scene, rail: Rail) {
  const { painted, bolts } = (steel ??= { painted: pipe('x', '#2c4687'), bolts: pipe('z') });
  const curved = rail.points.length > 2;
  const top = (p: Rail['points'][number]) => point(p.x, p.y - radius, p.z);
  for (const { start, end } of rail.segments) {
    rod(scene, painted, top(start), top(end), radius, radius, curved ? 12 : 28);
  }
  const straight = rail.segments[0]!;
  const spans = curved ? Math.ceil(rail.segments.length / 10) : Math.ceil(straight.length / 4);
  for (let i = 0; i <= spans; i++) {
    const p = rail.points[Math.round((i * rail.segments.length) / spans)]!;
    const post = curved ? p.x : straight.start.x + (straight.end.x - straight.start.x) * i / spans;
    const { z, base } = p,
      center = p.y - radius;
    if (i === 0 || i === spans) mesh(scene, new T.SphereGeometry(radius, 16, 10), painted, post, center, z);
    rod(scene, painted, point(post, base - 0.04, z), point(post, center, z), 0.042, 0.042, 16);
    mesh(
      scene,
      new T.TorusGeometry(0.043, 0.007, 8, 24).rotateX(Math.PI / 2),
      painted,
      post,
      center - radius + 0.006,
      z,
    );
    if (curved) {
      for (const dy of [0.15, 0.25])
        rod(scene, bolts, point(post, center - dy, z), point(post, center - dy - 0.065, z), 0.05, 0.05, 12);
      continue;
    }
    mesh(scene, new T.TorusGeometry(0.043, 0.007, 8, 24).rotateX(Math.PI / 2), painted, post, 0.03, z);
    box(scene, painted, post, 0.02, z, 0.21, 0.016, 0.21);
    for (const dx of [-0.075, 0.075])
      for (const dz of [-0.075, 0.075])
        mesh(scene, new T.CylinderGeometry(0.0125, 0.0125, 0.014, 6), bolts, post + dx, 0.034, z + dz);
  }
}
