// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { box, mesh, point, rod } from '../shared/studio';
import { pipe } from './finish';
import { railTop } from './physics';

const radius = 0.055,
  reach = 2,
  center = railTop - radius;
let steel: { painted: T.Material; bolts: T.Material } | undefined;

/** A welded pipe on two posts, bolted to the slab. */
export function grindRail(scene: T.Scene, x: number, z: number) {
  const { painted, bolts } = (steel ??= { painted: pipe('x', '#2c4687'), bolts: pipe('z') });
  rod(scene, painted, point(x - reach, center, z), point(x + reach, center, z), radius, radius, 28);
  for (const side of [-1, 1]) {
    const at = x + side * reach;
    // A closed end, and the bead of the weld under it.
    mesh(scene, new T.SphereGeometry(radius, 24, 14).scale(0.45, 1, 1), painted, at, center, z);
    const post = at - side * 0.02;
    rod(scene, painted, point(post, 0.02, z), point(post, center, z), 0.042, 0.042, 20);
    mesh(scene, new T.TorusGeometry(0.043, 0.007, 8, 24).rotateX(Math.PI / 2), painted, post, center - radius + 0.006, z);
    mesh(scene, new T.TorusGeometry(0.043, 0.007, 8, 24).rotateX(Math.PI / 2), painted, post, 0.03, z);
    box(scene, painted, post, 0.02, z, 0.21, 0.016, 0.21);
    for (const dx of [-0.075, 0.075])
      for (const dz of [-0.075, 0.075])
        mesh(scene, new T.CylinderGeometry(0.0125, 0.0125, 0.014, 6), bolts, post + dx, 0.034, z + dz);
  }
}
