// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { AROUND, detour, stepAround } from './furniture.ts';
import { keepInside, visible, wayOut } from './ward.ts';

export interface Position {
  x: number;
  z: number;
}

// A lunging arm and the neighbour's chest need more room than two pairs of feet.
export const spacing = 1.18;
const personalSpace = 0.82;

/** The hands can still reach a little past the point where the feet stop, even in a jostling crowd. */
export function inReach(p: Position, player: Position, distance = Math.hypot(p.x - player.x, p.z - player.z)) {
  return distance <= personalSpace + 0.12 && visible(player, p, 0);
}

/** Clear the doorway, fan out across the hall and close the last few metres on the player. */
export function pursue(p: Position, player: Position, speed: number, lane: number, seconds: number) {
  const distance = Math.hypot(p.x - player.x, p.z - player.z),
    way = wayOut(p),
    ahead = player.z - p.z,
    spread = Math.min(1, Math.max(0, (Math.abs(ahead) - 2) / 3)),
    // Steer towards a spot a few metres ahead so even distant figures clear one another.
    [dx, dz] = way
      ? [way.x - p.x, way.z - p.z]
      : detour(p, (player.x - p.x) * (1 - spread) + (lane - p.x) * spread, Math.max(-3.2, Math.min(3.2, ahead))),
    // Hurry through the doorway and over long distances.
    stride = speed * (way ? 1.6 : 1 + 0.9 * Math.min(1, Math.max(0, (distance - 15) / 8))),
    attacking = inReach(p, player, distance);
  if (distance > personalSpace + 0.02 || !attacking) {
    const step = (seconds * stride) / (Math.hypot(dx, dz) || 1);
    p.x += dx * step;
    p.z += dz * step;
  }
  return { stride, attacking, angle: Math.atan2(dx, dz) };
}

// Project overlapping footprints apart on the floor of the ward. Recheck the
// neighbours after each pass, as one correction can move a third actor.
export function separateCrowd(bodies: Position[], obstacles: Position[], passes = 28) {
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
      for (const obstacle of obstacles) {
        const x = a.x - obstacle.x,
          z = a.z - obstacle.z;
        if (x * x + z * z >= (personalSpace - 0.0001) ** 2) continue;
        const d = Math.hypot(x, z);
        a.x = obstacle.x + (d ? x / d : 0) * personalSpace;
        a.z = obstacle.z + (d ? z / d : 1) * personalSpace;
        moved = true;
      }
      if (keepInside(a)) moved = true;
      if (stepAround(a, AROUND.others)) moved = true;
    }
    if (!moved) break;
  }
}
