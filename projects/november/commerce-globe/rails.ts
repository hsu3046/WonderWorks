// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { bridges, pointAt } from './connections.ts';
import { ridge } from './lines.ts';

export const railTop = 0.895;
export const railRadius = 0.055;
type Foot = { x: number; y: number; z: number };

// The rendered tube, fast landing prediction, minimap and grind constraint
// use the same polyline. Store both the post base and the contact height.
function rail(bases: Foot[], height: number, highLine = false) {
  const points = bases.map((p) => ({ ...p, base: p.y, y: p.y + height }));
  const xs = points.map((p) => p.x),
    zs = points.map((p) => p.z);
  const segments = points.slice(1).map((end, i) => {
    const start = points[i]!;
    const length = Math.hypot(end.x - start.x, end.z - start.z);
    return {
      start,
      end,
      length,
      dx: (end.x - start.x) / length,
      dz: (end.z - start.z) / length,
      slope: (end.y - start.y) / length,
    };
  });
  return {
    points,
    segments,
    highLine,
    left: Math.min(...xs) - 1,
    right: Math.max(...xs) + 1,
    near: Math.min(...zs) - 1,
    far: Math.max(...zs) + 1,
  };
}

function flat(x: number, z: number, reach = 2, highLine = false) {
  return rail(
    [
      { x: x - reach, y: 0, z },
      { x: x + reach, y: 0, z },
    ],
    railTop,
    highLine,
  );
}
function curved(id: 'cape' | 'swell' | 'skip', from: number, to: number, offset: number, height: number) {
  const line = bridges.find((b) => b.id === id)!;
  const steps = Math.ceil((to - from) * 3);
  return rail(
    Array.from({ length: steps + 1 }, (_, i) => pointAt(line, from + ((to - from) * i) / steps, offset)),
    height,
  );
}
export const bridgeRails = {
  swell: curved('swell', 6, 19, -1.65, 0.84),
  cape: curved('cape', 24, 40, -1.52, 0.78),
  skip: curved('skip', 17, 25, -1.82, 0.66),
};
// Stagger the two long bars around the diagonal drop-in and the centre lane.
export const plazaRails = [flat(-5.5, -8.25, 4), flat(5.5, 7, 4)];
export const rails = [
  ...plazaRails,
  ...[-1, 1].map((side) => flat(ridge.x - 6, side * (ridge.radius - 1.6), 4.4, true)),
  ...Object.values(bridgeRails),
];
export type Rail = (typeof rails)[number];

export function nearestRail(r: Rail, x: number, z: number) {
  if (x < r.left || x > r.right || z < r.near || z > r.far) return;
  let best = 1;
  let hit;
  for (const seg of r.segments) {
    const { start, dx, dz, slope, length } = seg;
    const along = (x - start.x) * dx + (z - start.z) * dz;
    const d = Math.max(0, Math.min(length, along));
    const px = start.x + d * dx,
      pz = start.z + d * dz;
    const dist2 = (x - px) ** 2 + (z - pz) ** 2;
    if (dist2 >= best) continue;
    best = dist2;
    const beyond = (along < 0 && seg === r.segments[0]) || (along > length && seg === r.segments.at(-1));
    hit = {
      x: px,
      z: pz,
      y: start.y + d * slope,
      dx,
      dz,
      slope,
      beyond,
      overhang: beyond ? along - d : 0,
      distance: Math.sqrt(dist2),
    };
  }
  return hit;
}

// Give a descending board room to catch the leading end, but never
// pull the rider back onto a rail they just left.
export const airAngle = Math.cos((72 * Math.PI) / 180);
export const catchReach = (release: number) => 0.55 + 0.27 * release;
export function canCatch(hit: NonNullable<ReturnType<typeof nearestRail>>, along: number, release = 0) {
  if (hit.distance > catchReach(release) || Math.abs(along) < airAngle) return false;
  return !hit.beyond || (Math.abs(hit.overhang) <= 0.32 && hit.overhang * along < 0);
}

// Both rolling and jumping can enter from either end, along its inward tangent.
export const railEnds = rails.flatMap((rail) => {
  const first = rail.segments[0]!, last = rail.segments.at(-1)!;
  return [
    { rail, end: first.start, tx: first.dx, tz: first.dz },
    { rail, end: last.end, tx: -last.dx, tz: -last.dz },
  ];
});

// Test the projected crossing as well as the angle, so parallel traffic can pass beside a bar.
// Leave room to pop even on a fast approach. The landing lies just inside the cap.
export const entryLength = (speed: number) => Math.min(3.5, Math.max(1.4, speed * 0.29));
const rollAngle = Math.cos((32 * Math.PI) / 180);
export function railEntry(x: number, y: number, z: number, dx: number, dz: number) {
  for (const { rail, end, tx, tz } of railEnds) {
    const along = tx * dx + tz * dz;
    if (along < rollAngle) continue;
    const ahead = (end.x - x) * tx + (end.z - z) * tz;
    if (ahead <= 0 || ahead > 4) continue;
    const side = (end.z - z) * tx - (end.x - x) * tz;
    const miss = side - ((tx * dz - tz * dx) * ahead) / along;
    if (Math.abs(side) > 1.05 || Math.abs(miss) > 0.54) continue;
    return { rail, end, x, y, z, dx: tx, dz: tz, length: ahead };
  }
}
