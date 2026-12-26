// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The music of the ward: a low pulse while nothing is after you, drums and brass once something is.
import { createTrack, type Part, type Track } from '../../shared/runtime/sound.ts';

/** One bar at 140 beats a minute. Both parts sit on the same bars, so one can take over from the other. */
const bar = 60 / 140 * 4;
/** Six bars that wait, after two that are heard once. */
export const dread: Part = { from: 0.012, loop: [3.4406, 13.7263] };
/** Twenty bars of the fight, after eight that build up to it. */
export const siege: Part = { from: 13.7263, loop: [27.4406, 61.7263] };

export interface Tension {
  /** From START until the health runs out, also in the breath between two waves. */
  running: boolean;
  /** True while a wave is on and nothing covers the scene. */
  fighting: boolean;
  /** From 0 to 100. */
  health: number;
}

export function follow(track: Track, now: Tension) {
  track.play(now.running ? siege : dread, { bar, fade: now.running ? 0.05 : 1.6 });
  track.level(now.fighting ? 0.8 : now.running ? 0.52 : 0.62, now.fighting ? 0.25 : 0.6);
  // Badly hurt, you hear it through your own pulse: the top goes and the drums stay.
  track.tone(now.running && now.health < 30 ? 900 + now.health * 40 : 20000, 0.4);
}

export const openMusic = (context: BaseAudioContext, music: AudioNode) =>
  createTrack(context, music, new URL('./siege.mp3', import.meta.url).href);
