// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Six waves make a round. Each has a distinct threat and every round starts higher.
import type { Pose } from './pose.ts';
import { CLOSE, END, gateFor, hidden, waysFor } from './ward.ts';

export interface Wave {
  title: string;
  note: string;
  count: number;
  /** Metres a second before the approach from a distance. */
  speed: number;
  /** Shots in the body that bring one down. One in the head always does. */
  hits: number;
  /** `ways` are the passages with swing doors, `mixed` one gate as well, and `both` the two gates and the passages. */
  entries: 'mixed' | 'ways' | 'both';
}

export function plan(wave: number): Wave {
  const round = Math.floor((wave - 1) / 6),
    usual = {
      count: 4 + 2 * round,
      speed: 1.1 + 0.2 * round,
      hits: 2 + Math.floor(round / 2),
      entries: 'mixed' as const,
    };
  const kinds: Wave[] = [
    round
      ? { ...usual, title: 'Harder', note: round % 2 ? 'More of them, and faster' : 'More, faster and tougher' }
      : { ...usual, title: 'Outbreak', note: 'Watch the doors · Aim for the head' },
    { ...usual, title: 'More', note: 'A bigger crowd · Watch your back', count: usual.count + 3 + round },
    { ...usual, title: 'Ambush', note: 'They come through the swing doors', entries: 'ways' },
    { ...usual, title: 'Faster', note: 'They hurry now', speed: usual.speed * 1.75 },
    { ...usual, title: 'Tougher', note: `${usual.hits + 1} shots in the body, or 1 in the head`, hits: usual.hits + 1 },
    { ...usual, title: 'All out', note: 'From everywhere', count: usual.count + 4 + round, speed: usual.speed * 1.35, entries: 'both' },
  ];
  const now = kinds[(wave - 1) % 6]!;
  return { ...now, count: Math.min(18, now.count), speed: Math.min(2.4, now.speed), hits: Math.min(6, now.hits) };
}

export interface Arrival {
  x: number;
  z: number;
  speed: number;
  /** Aim for this part of the corridor until close enough to reach for the player. */
  lane: number;
}

/** One clock per group. Choose doors only when it's time to enter, since the player can sprint past them. */
export function assault(wave: number, rng: () => number) {
  const rules = plan(wave);
  let pending = rules.count,
    wait = 0,
    side = rng() < 0.5 ? -1 : 1;
  let previous: number[] = [];

  function enter(seconds: number, eye: Pose): Arrival[] {
    if (!pending) return [];
    wait -= seconds;
    if (wait > 0) return [];
    const first = pending === rules.count,
      size = Math.min(pending, (rules.count >= 7 ? 3 : 2) + Math.floor(rng() * 2)),
      gate = gateFor(eye),
      ends: number[] = [];
    if (rules.entries !== 'ways' && size > 1) {
      ends.push(gate);
      if (rules.entries === 'both' && Math.abs(eye.z + gate * END) > CLOSE) ends.push(-gate);
    }
    // Show the first wave and the start of the second head-on before opening the passages behind.
    const near = waysFor(eye, size - ends.length),
      headOn = wave === 1 || (wave === 2 && first),
      through: number[] = [];
    while (through.length < Math.min(near.length, size - ends.length)) {
      const free = near.filter((door) => !through.includes(door)),
        forward = free.filter((door) => (door - eye.z) * gate > 0),
        choices = (headOn || (first && !through.length)) && forward.length ? forward : free,
        fresh = choices.filter((door) => !previous.includes(door)),
        pool = fresh.length ? fresh : choices;
      through.push(pool[Math.floor(rng() * pool.length)]!);
    }
    previous = through;
    const came = ends.length + through.length;
    pending -= came;
    wait += (1.35 + 1.25 * rng()) / rules.speed;
    // Use the other wing of each gate while the last group is still coming through.
    const entrances = [...ends.map((end) => ({ end, side: end * side })), ...through.map((door) => ({ door }))];
    side = -side;
    return entrances.map((from, i) => ({
      ...hidden(eye, from, rng),
      speed: Math.min(2.4, rules.speed * (0.94 + 0.2 * rng())),
      // Spread across the window side, middle and room side instead of queuing up behind the leader.
      lane: 3.8 * ((i + 0.25 + 0.5 * rng()) / came - 0.5),
    }));
  }
  return {
    ...rules,
    enter,
    get pending() {
      return pending;
    },
  };
}
