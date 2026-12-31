// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { SphereGeometry, Vector3 } from 'three'

// X is the long axis in both the rigid body bake and an ant's jaws.
// Preserve the surface normals at the UV seam and the two poles.
export function eggShell() {
  const geometry = new SphereGeometry(0.5, 40, 28)
  const p = geometry.getAttribute('position'),
    n = geometry.getAttribute('normal')
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const width = 1 + 0.123 * x + 0.26 * x * x
    p.setXYZ(i, x, y * width + 0.12 * x * x, z * width)
    v.set(
      x - ((0.25 - x * x) * (0.123 + 0.52 * x)) / width - (0.24 * x * y) / width,
      y / width,
      z / width,
    ).normalize()
    n.setXYZ(i, v.x, v.y, v.z)
  }
  return geometry
}
