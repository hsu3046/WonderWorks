// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Vector3 } from 'three';

export const glazingZ = -17.98;
export const gardenLimit = { minZ: glazingZ + 0.19 };
export type Screen = { x: number; z: number; radius: number } | { minZ: number };

// Use the local tangent of a circular screen or the normal of a straight pane.
// Ease tips away from the boundary, keeping each twig connected to its parent.
export function plantingSpace(x: number, z: number, screen?: Screen) {
  const flat = screen && 'minZ' in screen;
  const normal = screen && !flat ? new Vector3(x - screen.x, 0, z - screen.z) : new Vector3(0, 0, 1);
  const distance = !screen ? Infinity : flat ? z - screen.minZ : normal.length() - screen.radius;
  normal.normalize();
  return {
    tip(p: Vector3) {
      // Allow for a full leaf at any orientation, plus the twig radius.
      const gap = distance - 0.17 + p.dot(normal);
      if (gap < 0.34) p.addScaledVector(normal, 0.34 * Math.exp(gap / 0.34 - 1) - gap);
      return p;
    },
    bedZ(localZ: number, reach: number) {
      return flat ? Math.max(localZ, reach + 0.01 - distance) : localZ;
    },
  };
}
