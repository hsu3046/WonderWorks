// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What makes each wave harder. One thing changes at a time and the screen says which, so that
// a player can tell a crowd from a sprint. Six waves make a round, and every round starts higher.

export interface Wave {
  title: string;
  note: string;
  /** How many come. */
  count: number;
  /** Metres a second. The player walks 3.5. */
  speed: number;
  /** Shots in the body that bring one down. One in the head always does. */
  hits: number;
  /** From both ends of the corridor, or only from the one that the player sees. */
  both: boolean;
  /** The part of them that comes out of the rooms beside the corridor, from 0 to 1. */
  rooms: number;
}

export function plan(wave: number): Wave {
  const round = Math.floor((wave - 1) / 6),
    usual = {
      count: 4 + 2 * round,
      speed: 0.95 + 0.2 * round,
      hits: 2 + Math.floor(round / 2),
      both: false,
      // Once a player has met them there, the rooms never fall silent again.
      rooms: round ? 0.35 : 0,
    };
  const kinds: Wave[] = [
    round
      ? { ...usual, title: 'Harder', note: round % 2 ? 'More of them, and faster' : 'More, faster and tougher' }
      : { ...usual, title: 'Outbreak', note: 'Aim for the head' },
    { ...usual, title: 'More', note: 'A bigger crowd', count: usual.count + 3 + round },
    { ...usual, title: 'Ambush', note: 'They come out of the rooms', rooms: 1 },
    { ...usual, title: 'Faster', note: 'They hurry now', speed: usual.speed * 1.75 },
    { ...usual, title: 'Tougher', note: `${usual.hits + 1} shots in the body, or 1 in the head`, hits: usual.hits + 1 },
    { ...usual, title: 'All out', note: 'From everywhere', count: usual.count + 4 + round, speed: usual.speed * 1.35, both: true, rooms: 0.4 },
  ];
  const now = kinds[(wave - 1) % 6]!;
  // Eighteen is what the corridor holds, and nobody outruns the player.
  return { ...now, count: Math.min(18, now.count), speed: Math.min(2.4, now.speed), hits: Math.min(6, now.hits) };
}
