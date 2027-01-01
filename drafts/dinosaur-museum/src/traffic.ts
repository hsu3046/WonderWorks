// SPDX-License-Identifier: GPL-3.0-only
import type { Obstacle, walker } from './gait';

type Route = ReturnType<typeof walker>;
type Point = { x: number; z: number };
const hz = 8,
  horizon = 7,
  samples = horizon * 2;
interface Animal {
  walk: Route;
  id: string;
  half: number;
  radius: number;
  time: number;
  elapsed: number;
  pace: number;
  goal: number;
  path: Point[];
}

// Try yielding on each side of a crossing, including the braking distance.
// Use the option with more space. Never change the course under a planted foot.
function clearance(a: Animal, b: Animal, yielding?: Animal) {
  let gap = Infinity;
  for (let k = 1; k <= samples; k++) {
    // Even with a full stop, the current stride carries the body forward.
    const brake = 1;
    const p = a.path[yielding === a ? brake : k],
      q = b.path[yielding === b ? brake : k];
    gap = Math.min(gap, (p.x - q.x) ** 2 + (p.z - q.z) ** 2);
  }
  return Math.sqrt(gap);
}

function crossing(a: Animal, b: Animal) {
  if (a.id === 'pachy' && b.id === 'pachy') return;
  const dx0 = a.path[0].x - b.path[0].x,
    dz0 = a.path[0].z - b.path[0].z;
  const d2 = dx0 * dx0 + dz0 * dz0;
  const radius =
    (a.radius + b.radius) *
    (a.id === b.id ? (a.id === 'raptor' ? 1.08 : 0.7) : a.walk.family || b.walk.family ? 1.17 : 1);
  if (d2 > (radius + 2 * horizon * 2.6) ** 2) return;
  const d = Math.sqrt(d2);
  // The longer forecast assumes a normal stride. A third animal can keep
  // one walker waiting in a crossing. For that case estimate closest
  // approach over the next 1.15 seconds at their current walking speeds.
  if (a.id !== b.id && d < radius + 3 && Math.abs(a.pace - b.pace) > 0.48) {
    const slow = a.pace < b.pace ? a : b,
      fast = slow === a ? b : a;
    const dx = slow.path[0].x - fast.path[0].x,
      dz = slow.path[0].z - fast.path[0].z;
    const vx =
      2 * ((fast.path[1].x - fast.path[0].x) * fast.pace - (slow.path[1].x - slow.path[0].x) * slow.pace);
    const vz =
      2 * ((fast.path[1].z - fast.path[0].z) * fast.pace - (slow.path[1].z - slow.path[0].z) * slow.pace);
    const t = Math.min(1.15, (dx * vx + dz * vz) / (vx * vx + vz * vz + 0.00001));
    if (t > 0 && fast.id !== 'pachy' && Math.hypot(dx - t * vx, dz - t * vz) < radius * 0.6)
      fast.goal = Math.min(fast.goal, slow.pace);
  }
  const gap = clearance(a, b);
  if (gap >= radius || gap > d) return;
  if (a.id === b.id && a.id === 'raptor') {
    // Match a slower packmate's speed when following it into a bend.
    const ahead = (first: Animal, second: Animal) => {
      const next = first.path[1],
        start = first.path[0],
        other = second.path[0];
      return (next.x - start.x) * (other.x - start.x) + (next.z - start.z) * (other.z - start.z);
    };
    const behind = ahead(a, b) > ahead(b, a) ? a : b;
    const leader = behind === a ? b : a;
    if (leader.pace < 0.88 && d < radius * 3) {
      behind.goal = Math.min(behind.goal, Math.max(0.04, leader.pace * 0.9));
      return;
    }
  }
  // The two sparring partners share a clock and keep right of way.
  const holdA = a.id === 'pachy' ? 0 : clearance(a, b, a);
  const holdB = b.id === 'pachy' ? 0 : clearance(a, b, b);
  if (Math.max(holdA, holdB) <= gap + 0.025) return;
  const wait = holdA > holdB ? a : b;
  wait.goal = Math.min(wait.goal, Math.max(0.04, 1 - 3 * (1 - gap / radius)));
}

export function traffic() {
  const actors: Animal[] = [];
  const families = new Map<string, Animal[]>();
  let tick = 0;
  function advance() {
    for (const a of actors) {
      a.elapsed += a.pace / hz;
      a.goal = 1;
      for (let i = 0; i <= samples; i++) {
        // Reserve the through route across a short pause, so a stopped
        // walker keeps its place in line when the next crossing opens.
        const p = a.walk.reserve(a.elapsed + i * 0.5);
        a.path[i].x = p.x + a.half * Math.sin(p.yaw);
        a.path[i].z = p.z + a.half * Math.cos(p.yaw);
      }
    }
    for (let i = 0; i < actors.length; i++)
      for (let j = 0; j < i; j++) {
        if (actors[i].walk.family && actors[i].id === actors[j].id) continue;
        crossing(actors[i], actors[j]);
      }
    // Yield as one herd even if another species crosses behind the adult.
    for (const group of families.values()) {
      let goal = 1;
      for (const member of group) goal = Math.min(goal, member.goal);
      for (const member of group) member.goal = goal;
    }
    for (const a of actors) {
      a.pace += Math.max(-0.19, Math.min(0.12, a.goal - a.pace));
    }
  }
  return {
    add(walk: Route, body: Obstacle, id: string) {
      const a: Animal = {
        id,
        walk,
        half: body.length * 0.5,
        radius: body.width * 0.83 + body.length * 0.27 + walk.swayAllowance,
        time: 0,
        elapsed: 0,
        pace: 1,
        goal: 1,
        path: Array.from({ length: samples + 1 }, () => ({ x: 0, z: 0 })),
      };
      if (walk.family) {
        if (!families.has(id)) families.set(id, []);
        families.get(id)!.push(a);
      }
      actors.push(a);
      // Models finish loading asynchronously. Resolve ties in a stable order.
      actors.sort((a, b) => a.id.localeCompare(b.id));
      return a;
    },
    update(t: number) {
      const until = Math.floor(t * hz);
      if (until < tick) {
        tick = 0;
        for (const a of actors) {
          a.pace = 1;
          a.elapsed = 0;
        }
      }
      while (tick < until) {
        advance();
        tick++;
      }
      for (const a of actors) a.time = a.elapsed + (t - tick / hz) * a.pace;
    },
  };
}
