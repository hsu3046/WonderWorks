// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { AROUND, detour, nookOf, stepAround } from './furniture.ts';
import { doorwayOf, keepInside, keepPlayer, placeOf, route, visible } from './ward.ts';

export interface Position {
  x: number;
  z: number;
}

// A lunging arm and the neighbour's chest need more room than two pairs of feet.
export const spacing = 1.18;
const personalSpace = 0.82;
const pushSpeed = 0.08; // metres per second of sustained body contact, even at a sprint

/** Spend the free part of a step normally. At contact, keep the sideways
 * component and let the front row give only a little under pressure. */
export function limitPlayerStep(player: Position, was: Position, bodies: readonly Position[], seconds: number) {
  // Recheck corners: sliding along one shoulder can put us against another or a bed.
  const clearance = personalSpace - pushSpeed * seconds;
  for (let pass = 0; pass <= 4; pass++) {
    keepPlayer(player, was);
    if (stepAround(player, AROUND.player)) keepPlayer(player, was);
    if (pass === 4) return; // Give the walls and furniture the last word.
    let blocked = false;
    for (const body of bodies) {
      if ((body.x - player.x) ** 2 + (body.z - player.z) ** 2 >= clearance ** 2) continue;
      const x = body.x - was.x, z = body.z - was.z;
      const distance = Math.hypot(x, z);
      if (!distance) continue;
      const closing = ((player.x - was.x) * x + (player.z - was.z) * z) / distance;
      const excess = closing - Math.max(0, distance - clearance);
      if (excess <= 1e-8) continue;
      player.x -= x * excess / distance;
      player.z -= z * excess / distance;
      blocked = true;
    }
    if (!blocked) return;
  }
}

/** The hands can still reach a little past the point where the feet stop, even in a jostling crowd. */
export function inReach(p: Position, player: Position, distance = Math.hypot(p.x - player.x, p.z - player.z)) {
  return distance <= personalSpace + 0.12 && visible(player, p, 0);
}

/**
 * Who goes through a doorway next, and who makes room for whom. It takes one at a time, so whoever is
 * nearest to it goes first. Without this, two at its sides would hold each other up. The same goes for
 * the space between two beds that the player has backed into.
 */
export function turns(bodies: readonly Position[], player: Position) {
  type Waiting = { p: Position; door: number | 'nook'; away: number; close: boolean };
  const at = new Map<Waiting['door'], Waiting>(),
    behind = new Map<Position, Position>(),
    nook = nookOf(player),
    here = placeOf(player);
  const queue = bodies.flatMap((p): Waiting[] => {
    const door = doorwayOf(p, player);
    if (door !== undefined) {
      const away = Math.hypot(p.x - 2.6, p.z - door);
      return [{ p, door, away, close: away < 1.9 }];
    }
    if (!nook || placeOf(p) !== here) return [];
    // Whoever is in there already stays the first.
    return [{ p, door: 'nook', away: Math.hypot(p.x - player.x, p.z - player.z), close: Math.hypot(p.x - nook.x, p.z - nook.z) < 1.9 }];
  });
  for (const one of queue) {
    const other = at.get(one.door);
    if (!other || one.away < other.away) at.set(one.door, one);
  }
  for (const { p, door, close } of queue) {
    const { p: one } = at.get(door)!;
    if (one !== p && close && Math.hypot(p.x - one.x, p.z - one.z) < spacing + 0.25) behind.set(p, one);
  }
  return { first: new Set([...at.values()].map(({ p }) => p)), behind };
}

/** Find the way through the doorways, fan out across the corridor and close the last few metres on the player. */
export function pursue(p: Position, player: Position, speed: number, lane: number, seconds: number, first?: Position, dog = false) {
  const distance = Math.hypot(p.x - player.x, p.z - player.z),
    way = route(p, player),
    // Through a doorway people walk straight. Everywhere else there is furniture on the way.
    straight = way && !way.along,
    goal = way ?? player,
    ahead = goal.z - p.z,
    spread = placeOf(p) < 0 ? Math.min(1, Math.max(0, (Math.abs(ahead) - 2) / 3)) : 0,
    // Steer towards a spot a few metres ahead so even distant figures clear one another.
    [dx, dz] = straight
      ? [goal.x - p.x, ahead]
      : detour(p, (goal.x - p.x) * (1 - spread) + (lane - p.x) * spread, spread ? Math.max(-3.2, Math.min(3.2, ahead)) : ahead),
    // The hound already sprints. Slow into the bend at a doorway and brake for the bite.
    // Bleed off forward speed over the last 76 cm, including the airborne part of the bite.
    brake = 4.26 * Math.sqrt(Math.max(0, distance - personalSpace) / 0.76),
    stride = dog ? Math.min(speed, way ? 4.8 : Math.min(brake, 3.1 + 2 * Math.max(0, distance - 1)))
      : speed * (straight ? 1.6 : 1 + 0.9 * Math.min(1, Math.max(0, (distance - 15) / 8))),
    attacking = inReach(p, player, distance);
  if (first && !attacking) {
    // Give way by half a step.
    const x = p.x - first.x,
      z = p.z - first.z,
      step = (0.6 * speed * seconds) / (Math.hypot(x, z) || 1);
    p.x += x * step;
    p.z += z * step;
    return { stride: 0.6 * speed, attacking, angle: Math.atan2(dx, dz) };
  }
  if (distance > personalSpace + 0.02 || !attacking) {
    const far = Math.hypot(dx, dz) || 1,
      step = Math.min(seconds * stride, far, dog && !way ? Math.max(0, distance - personalSpace) : Infinity) / far;
    p.x += dx * step;
    p.z += dz * step;
  }
  return { stride, attacking, angle: Math.atan2(dx, dz) };
}

// Project overlapping footprints apart on the floor of the ward. Recheck the
// neighbours after each pass, as one correction can move a third actor.
export function separateCrowd(bodies: Position[], obstacles: Position[], first?: ReadonlySet<Position>, passes = 28) {
  const before = bodies.map(({ x, z }) => ({ x, z }));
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
        const dx = (spacing - d) * (d ? x / d : Math.cos(j * 2.4));
        const dz = (spacing - d) * (d ? z / d : Math.sin(j * 2.4));
        // Nobody pushes back whoever is next at a doorway.
        const part = first && first.has(a) !== first.has(b) ? (first.has(a) ? 0 : 1) : 0.5;
        a.x += dx * part;
        a.z += dz * part;
        b.x -= dx * (1 - part);
        b.z -= dz * (1 - part);
        moved = true;
      }
    }
    for (const [i, a] of bodies.entries()) {
      for (const obstacle of obstacles) {
        const x = a.x - obstacle.x,
          z = a.z - obstacle.z;
        if (x * x + z * z >= (personalSpace - 0.0001) ** 2) continue;
        const d = Math.hypot(x, z);
        a.x = obstacle.x + (d ? x / d : 0) * personalSpace;
        a.z = obstacle.z + (d ? z / d : 1) * personalSpace;
        moved = true;
      }
      if (keepInside(a, before[i])) moved = true;
      if (stepAround(a, AROUND.others)) moved = true;
      before[i]!.x = a.x;
      before[i]!.z = a.z;
    }
    if (!moved) break;
  }
}
