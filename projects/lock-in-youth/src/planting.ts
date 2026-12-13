// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Vector3 } from 'three';

export const glazingZ = -17.98;
export const gardenLimit = { minZ: glazingZ + 0.19 };
// The ritual bar is rotated. Local -X points towards the pavilion and +X
// towards the curtain. The back wall of the bar limits both corners.
export const ritualLimit = { minX: -3.255, maxX: 3.425, minZ: -3.5 };
export type Screen = { x: number; z: number; radius: number } | { minZ: number; minX?: number; maxX?: number };

// Ease tips away from each boundary, keeping each twig connected to its parent.
export function plantingSpace(x: number, z: number, screen?: Screen) {
  const bounds = screen && 'minZ' in screen ? screen : undefined;
  const minX = (bounds?.minX ?? -Infinity) - x;
  const maxX = (bounds?.maxX ?? Infinity) - x;
  const minZ = (bounds?.minZ ?? -Infinity) - z;
  const radial = screen && 'radius' in screen ? new Vector3(x - screen.x, 0, z - screen.z) : null;
  const distance = radial && screen && 'radius' in screen ? radial.length() - screen.radius : Infinity;
  radial?.normalize();

  function nudge(gap: number) {
    return gap < 0.34 ? 0.34 * Math.exp(gap / 0.34 - 1) - gap : 0;
  }
  return {
    tip(p: Vector3) {
      // Allow for a full leaf at any orientation, plus the twig radius.
      if (radial) p.addScaledVector(radial, nudge(distance - 0.17 + p.dot(radial)));
      else if (bounds) {
        p.x += nudge(p.x - minX - 0.17) - nudge(maxX - p.x - 0.17);
        p.z += nudge(p.z - minZ - 0.17);
      }
      return p;
    },
    bedX(localX: number, reach: number) {
      return Math.min(maxX - reach - 0.01, Math.max(localX, minX + reach + 0.01));
    },
    bedZ(localZ: number, reach: number) {
      return Math.max(localZ, minZ + reach + 0.01);
    },
  };
}
