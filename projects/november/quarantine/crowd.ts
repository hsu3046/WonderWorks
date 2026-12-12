// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
interface Position {
  x: number;
  z: number;
}

export const spacing = 0.72;
const personalSpace = 0.67;

// Project overlapping footprints apart on the corridor floor. Recheck the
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
      const x = Math.max(-2.13, Math.min(2.13, a.x));
      const z = Math.max(-23.43, Math.min(23.43, a.z));
      if (x !== a.x || z !== a.z) moved = true;
      a.x = x;
      a.z = z;
    }
    if (!moved) break;
  }
}

interface Landing extends Position {
  angle: number;
  turn: number;
}

// Approximate a resting silhouette with three discs. Prefer the natural fall
// line, then a short sideways stumble to keep consecutive falls distinguishable.
export function reserveLanding(start: Position, angle: number, id: number, occupied: Landing[]) {
  const preferred = 0.62 * Math.sin(id * 43.7);
  let bestCost = Infinity;
  const best = { x: start.x, z: start.z, turn: preferred, angle: angle + preferred };
  for (const extra of [0, 0.48, -0.48, 1, -1, 1.55, -1.55, Math.PI]) {
    const turn = preferred + extra;
    const direction = angle + turn;
    const sx = Math.sin(direction),
      sz = Math.cos(direction);
    for (const side of [0, 0.37, -0.37, 0.74, -0.74, 1.04, -1.04]) {
      const x = start.x - 0.53 * sx + side * sz,
        z = start.z - 0.53 * sz - side * sx;
      let cost = side ** 2 + extra ** 2 * 0.21;
      for (const i of [-1, 0, 1]) {
        const px = x + 0.56 * i * sx,
          pz = z + 0.56 * i * sz;
        cost += 150 * (Math.max(0, Math.abs(px) - 2.08) ** 2 + Math.max(0, Math.abs(pz) - 23.41) ** 2);
        for (const other of occupied) {
          if (Math.abs(other.x - px) > 1.5 || Math.abs(other.z - pz) > 1.5) continue;
          for (const j of [-1, 0, 1]) {
            const dx = px - other.x - 0.56 * j * Math.sin(other.angle);
            const dz = pz - other.z - 0.56 * j * Math.cos(other.angle);
            const overlap = 0.76 - Math.sqrt(dx * dx + dz * dz);
            if (overlap > 0) cost += overlap * overlap * 15;
          }
        }
        if (cost >= bestCost) break;
      }
      if (cost < bestCost) {
        bestCost = cost;
        best.x = x;
        best.z = z;
        best.turn = turn;
        best.angle = direction;
      }
    }
    if (bestCost === 0) break;
  }
  occupied.push(best);
  return best;
}
