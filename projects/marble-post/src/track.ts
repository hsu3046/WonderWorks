// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Quaternion, Vector3 } from 'three';
import run from './run.json' with { type: 'json' };

export const hits = run.hits as [number, string, string, number][];
export const actors = run.actors;
export const end = run.seconds,
  samples = run.samples;
export const contact = (a: string, b: string) => {
  const hit = hits.find(h => h.includes(a) && h.includes(b));
  if (!hit) throw Error('Missing contact ' + a + ' / ' + b);
  return hit[0];
};
export class Track {
  data: Float32Array;
  constructor(data: Float32Array) {
    this.data = data;
  }
  /** Seek to any instant, including one just before an object wakes up. */
  sample(t: number, position: Vector3, quaternion?: Quaternion) {
    const frame = Math.max(0, Math.min(t, end)) * run.samples;
    const d = this.data;
    let lo = 0,
      hi = d.length / 8 - 1;
    while (hi - lo > 1) {
      const i = (hi + lo) >> 1;
      if (d[i * 8] > frame) hi = i;
      else lo = i;
    }
    lo *= 8;
    hi *= 8;
    const f = (frame - d[lo]) / (d[hi] - d[lo]);
    position.set(
      d[lo + 1] + (d[hi + 1] - d[lo + 1]) * f,
      d[lo + 2] + (d[hi + 2] - d[lo + 2]) * f,
      d[lo + 3] + (d[hi + 3] - d[lo + 3]) * f,
    );
    if (quaternion) quaternion.fromArray(d, lo + 4).slerp(spin.fromArray(d, hi + 4), f);
    return position;
  }
}
const spin = new Quaternion();
export function readTracks(data: Float32Array) {
  const tracks: Record<string, Track> = {};
  let at = 0;
  actors.forEach((id, i) => {
    const next = at + run.counts[i] * 8;
    if (data[at] !== 0 || data[next - 8] !== run.samples * end) throw Error('Incomplete simulation');
    tracks[id] = new Track(data.subarray(at, next));
    at = next;
  });
  if (at !== data.length) throw Error('Unexpected sample data');
  return tracks;
}
export type Tracks = ReturnType<typeof readTracks>;
