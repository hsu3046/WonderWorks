// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { keepInside } from './ward.ts';

interface Position {
  x: number;
  z: number;
}

export const spacing = 0.72;
const personalSpace = 0.67;

// Project overlapping footprints apart on the floor of the ward. Recheck the
// neighbours after each pass, as one correction can move a third actor.
export function separateCrowd(bodies: Position[], players: Position[], passes = 10) {
  for (let pass = 0; pass < passes; pass++) {
    let moved = false;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i]!;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j]!;
        const x = a.x - b.x,
          z = a.z - b.z;
        const squared = x * x + z * z;
        if (squared >= (spacing - 0.0001) ** 2) continue;
        const d = Math.sqrt(squared);
        // Identical spawn points have no direction. Use a stable, non-axial
        // fallback so a queue against a wall can fan out.
        const half = (spacing - d) * 0.5;
        const dx = half * (d ? x / d : Math.cos(j * 2.4));
        const dz = half * (d ? z / d : Math.sin(j * 2.4));
        a.x += dx;
        a.z += dz;
        b.x -= dx;
        b.z -= dz;
        moved = true;
      }
    }
    for (const a of bodies) {
      for (const player of players) {
        const x = a.x - player.x,
          z = a.z - player.z;
        if (x * x + z * z >= (personalSpace - 0.0001) ** 2) continue;
        const d = Math.hypot(x, z);
        a.x = player.x + (d ? x / d : 0) * personalSpace;
        a.z = player.z + (d ? z / d : 1) * personalSpace;
        moved = true;
      }
      if (keepInside(a)) moved = true;
    }
    if (!moved) break;
  }
}
