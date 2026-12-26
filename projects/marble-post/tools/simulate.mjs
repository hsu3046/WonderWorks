// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { simulate, samples, actors, subdivisions } from '../src/physics.ts';
import { tileProjection } from '../src/projection.ts';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Store a sparse sequence of rigid transforms. Keep the last resting sample
// *before* every movement too, so interpolation doesn't anticipate a hit.
export async function bake(seconds = 24, trace) {
  const project = tileProjection();
  const tracks = actors.map(() => []);
  const last = actors.map(() => []);
  let lastFrame = 0;
  const contacts = await simulate(seconds, (t, bodies) => {
    const frame = Math.round(t * samples * subdivisions) / subdivisions;
    trace?.(t, bodies);
    const dx = project(bodies);
    actors.forEach((id, i) => {
      const b = bodies.get(id),
        p = b.translation(),
        q = b.rotation();
      const sample = [p.x + (dx.get(id) ?? 0), p.y, p.z, q.x, q.y, q.z, q.w];
      const row = tracks[i],
        previous = row.length - 8;
      if (
        previous < 0 ||
        sample.some((v, k) => Math.abs(v - row[previous + k + 1]) > 0.00004) ||
        frame === seconds * samples
      ) {
        if (previous >= 0 && lastFrame > row[previous]) row.push(lastFrame, ...last[i]);
        row.push(frame, ...sample);
      }
      last[i] = sample;
    });
    lastFrame = frame;
  });
  const hits = [],
    points = [],
    recent = new Map();
  for (const [t, a, b, speed, point] of contacts) {
    const pair = [a, b].sort().join('/');
    if (t - (recent.get(pair) ?? -1) < 0.055) continue;
    recent.set(pair, t);
    points.push(point?.map(v => Math.round(v * 10000) / 10000) ?? null);
    hits.push([Math.round(t * 100000) / 100000, a, b, Math.round(speed * 100) / 100]);
  }
  const bytes = Buffer.from(new Float32Array(tracks.flat()).buffer);
  const counts = tracks.map(a => a.length / 8);
  return { bytes, meta: { samples, actors, seconds, counts, hits, points } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const trace = (process.env.TRACK ?? '').split(',').filter(Boolean);
  const from = Number(process.env.FROM ?? 0),
    every = Number(process.env.STEP ?? 24);
  const { bytes, meta } = await bake(24, (t, bodies) => {
    if (trace.length && Math.abs((t * samples) / every - Math.round((t * samples) / every)) < 0.00001 && t >= from)
      console.log(
        t.toFixed(3),
        trace
          .map(id => {
            const b = bodies.get(id),
              p = b.translation(),
              q = b.rotation();
            return id + ' ' + [p.x, p.y, p.z, 2 * Math.atan2(q.z, q.w)].map(x => x.toFixed(2)).join(' ');
          })
          .join(' / '),
      );
  });
  const { hits } = meta;
  if (process.env.HITS)
    for (const event of hits)
      if (event[0] >= from && new RegExp(process.env.HITS).test(event.join('/'))) console.log(...event);
  if (!hits.some(evt => evt.includes('button') && evt.includes('coach'))) throw Error('Delivery failed');
  await writeFile('public/motion.bin', bytes);
  await writeFile('src/run.json', JSON.stringify(meta) + '\n');
  console.log(meta.actors.length, 'actors,', hits.length, 'contact events,', bytes.length, 'bytes.');
}
