// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';

// Metres. The ceiling ties follow the same arc as the main roof trusses.
export const vault = (x: number) => 16.45 + 13.46 * Math.sqrt(Math.max(0, 1 - (x / 37.4) ** 2)) - 0.243;
export const islands = [
  [0, -5.4, 2.12, 2.3],
  [-12.2, 12.6, 2.3, 2.38],
  [13.5, 16.2, 2.37, 3.56],
  [-26.5, 24, 2.28, 3.55],
  [29.5, -9.5, 4.15, 5.3],
  [22.4, -33, 3.43, 4.31],
  [-22.9, -36.4, 4.31, 5.65],
  [-31.3, 48.3, 3.87, 4.51],
  [26.5, 46.8, 4.21, 5.33],
];
export type Trail = { width: number; points: T.Vector3[] };
function trail(width: number, points: number[][]): Trail {
  const line = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)));
  return { width, points: line.getSpacedPoints(Math.ceil(line.getLength() / 0.6)) };
}
export const trails: Trail[] = [
  trail(5.46, [
    [0, 57.3],
    [0, 36],
    [0, 14],
    [0, 5],
  ]),
  trail(5.46, [
    [0, -16],
    [0, -36],
    [0, -57.3],
  ]),
];
for (const side of [-1, 1]) {
  const path = (w: number, points: number[][]) =>
    trail(
      w,
      points.map(([x, z]) => [side * x, z]),
    );
  trails.push(
    path(3.12, [
      [0, 7],
      [1.36, 3.2],
      [4.11, -2.2],
      [4.36, -6.47],
      [2.69, -11.54],
      [0, -17],
    ]),
    path(3.38, [
      [0, 39],
      [8.75, 38.8],
      [15.48, 37.58],
      [18.03, 33.65],
      [18.05, 26.6],
      [17.91, 19.46],
      [19.06, 12.25],
      [20.04, 2.2],
      [18.8, -8.7],
      [18.15, -18.6],
      [17.83, -25.1],
      [14.27, -29.32],
      [6.88, -31.21],
      [0, -31.5],
    ]),
    path(2.64, [
      [0, 14.31],
      [6.57, 14.11],
      [12.22, 19.9],
      [17.97, 20.19],
    ]),
  );
}

// Use the very same cross sections for the visible planks and surface tests.
// A round end cap on a centreline approximation would hide sand at junctions.
export const deckEdges = trails.map(({ points, width }) =>
  points.map((point, i) => {
    const tangent = points[Math.min(points.length - 1, i + 1)]
      .clone()
      .sub(points[Math.max(0, i - 1)])
      .normalize();
    const offset = new T.Vector3(-tangent.z, 0, tangent.x).multiplyScalar(width / 2);
    return [point.clone().sub(offset), point.clone().add(offset)];
  }),
);

const panels = deckEdges.flatMap((strip) =>
  strip.slice(1).map(([c, d], i) => {
    const [a, b] = strip[i];
    return {
      corners: [a, b, d, c],
      x0: Math.min(a.x, b.x, c.x, d.x),
      x1: Math.max(a.x, b.x, c.x, d.x),
      z0: Math.min(a.z, b.z, c.z, d.z),
      z1: Math.max(a.z, b.z, c.z, d.z),
    };
  }),
);

// Distance in metres to wood, including the 14.5 cm wide metal edging.
export function sandClearance(x: number, z: number, limit = 2) {
  const rim = 0.073;
  let range = limit + rim;
  for (const { corners, x0, x1, z0, z1 } of panels) {
    if (x < x0 - range || x > x1 + range || z < z0 - range || z > z1 + range) continue;
    let inside = false;
    for (let j = 0; j < 4; j++) {
      const a = corners[j],
        b = corners[(j + 1) % 4];
      const dx = b.x - a.x,
        dz = b.z - a.z;
      if (a.z > z !== b.z > z && x < a.x + (dx * (z - a.z)) / dz) inside = !inside;
      const t = T.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      range = Math.min(range, Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
    }
    if (inside || range <= rim) return 0;
  }
  return range - rim;
}
