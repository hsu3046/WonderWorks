// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';

// The first and last tangents pass straight through the daytime pose. The
// intermediate waypoints are in hall metres, not relative to an exhibit.
const routes: Record<string, number[][]> = {
  rex: [
    [-1, 48.18],
    [8.7, 46.36],
    [15.5, 39],
    [18, 32],
    [20.8, 16.9],
    [18.94, 9.41],
    [10, 7.14],
    [-2, 13.6],
    [-12, 18.4],
    [-18, 29],
    [-19, 37],
  ],
  trike: [
    [0.55, 43.47],
    [-10, 40.49],
    [-15, 32.4],
    [-10, 25],
    [-1, 23],
    [5, 31],
    [11, 35.4],
    [18, 34.46],
    [21, 42.29],
    [17.9, 44.7],
  ],
  stego: [
    [-2, 27.6],
    [3, 19],
    [0.5, 10],
    [-9, 5.1],
    [-17, 10],
    [-20, 19],
    [-19.3, 24],
  ],
  brachio: [
    [2.5, 2.48],
    [-3.5, 3.05],
    [-9.5, -4],
    [-8.4, -12.7],
    [-5, -19.8],
    [8, -12.5],
    [17.3, -14.89],
    [17.33, -22.82],
    [9.65, -24.9],
    [4.2, -18.75],
    [12.4, -12.53],
  ],
  spino: [
    [-5, 6.5],
    [4.8, 13],
    [7.4, 22],
    [0.1, 25],
    [-10, 21],
    [-18.1, 13.4],
    [-26, 1.6],
    [-25, -7.85],
  ],
  anky: [
    [-3.5, -19.9],
    [0.4, -26.8],
    [-5.7, -32.45],
    [-13, -32],
    [-16, -25.5],
  ],
  allo: [
    [2, -17.2],
    [-6, -8.4],
    [-2.6, 1.43],
    [7, 3.4],
    [15, 1.5],
    [21, -4.2],
    [22, -13],
  ],
  diplo: [
    [10.72, -30.12],
    [17.1, -25.7],
    [25.62, -26.9],
    [29.55, -33.25],
    [29.4, -42.38],
    [25, -49.15],
    [18.6, -51.1],
    [11.57, -48.89],
  ],
  para: [
    [16.72, 29],
    [8.1, 22.6],
    [7.54, 11.4],
    [13, 6.5],
    [22, 3.7],
    [28.3, 9.5],
    [29, 21.2],
  ],
  carno: [
    [-16.33, 36.54],
    [-5.8, 40.23],
    [7.68, 38.5],
    [11.53, 27.5],
    [7, 20.1],
    [0, 18.36],
    [-9, 23.9],
    [-19.2, 26.3],
    [-31, 29.71],
    [-32, 33.38],
  ],
  dilo: [
    [-18.1, 17.57],
    [-9, 20.46],
    [-1.1, 15.7],
    [-1.8, 4.09],
    [-8, -4.87],
    [-18.3, -6.9],
    [-27.6, -2],
    [-29.14, 8.46],
  ],
  styra: [
    [21.3, 15.9],
    [16.9, 24.83],
    [8.7, 25.24],
    [3.3, 18.44],
    [7.42, 9.8],
    [14, 1.65],
    [22.28, -2.36],
    [29, 3.3],
  ],
  galli: [
    [-26, 9.23],
    [-20, 19.7],
    [-10, 23.13],
    [2, 17.67],
    [11.46, 11.49],
    [17.35, -0.7],
    [12.68, -12],
    [4.82, -25.86],
    [-11.2, -27.53],
    [-23, -17.13],
  ],
  raptor: [
    [0.02, 25.13],
    [-5.32, 21.65],
    [-5.3, 11.8],
    [-10.55, 5.1],
    [-10, -6.5],
    [-0.2, -13.7],
    [9.73, -12.43],
    [19.8, -0.6],
    [20.51, 10.21],
    [20.96, 25.77],
    [15, 29.26],
  ],
  compy: [
    [11, 21.92],
    [17.3, 20],
    [19.4, 11.15],
    [15, 4.29],
    [5, 1.31],
    [-1.34, 6.74],
    [-1.04, 15.35],
  ],
};

export function trailFor(
  id: string,
  x: number,
  z: number,
  bearing: number,
  mid: number,
  lane: number,
  waypoints = routes[id],
  family?: { lane: number; behind: number; leaderMid: number },
) {
  const centre = family?.leaderMid ?? mid;
  const start = new T.Vector3(x + Math.sin(bearing) * centre, 0, z + Math.cos(bearing) * centre);
  const guide = new T.Vector3(Math.sin(bearing), 0, Math.cos(bearing)).multiplyScalar(
    centre > 1.5 ? 4.9 : centre ? 3.42 : 2.4,
  );
  const pts = waypoints.map(([a, b], i) => {
    const [ax, az] = waypoints[Math.max(0, i - 1)],
      [bx, bz] = waypoints[Math.min(waypoints.length - 1, i + 1)];
    const l = Math.hypot(bx - ax, bz - az);
    return new T.Vector3(a + (lane * (bz - az)) / l, 0, b - (lane * (bx - ax)) / l);
  });
  // Uniform cubic B-splines keep heading and curvature continuous at each
  // waypoint. Sample by distance so foot contacts don't depend on knot spacing.
  const knots = [start, start.clone().add(guide), ...pts, start.clone().sub(guide)];
  const spline: T.Vector3[] = [];
  for (let i = 0; i < knots.length; i++) {
    for (let j = 0; j < 12; j++) {
      const u = j / 12;
      const weights = [(1 - u) ** 3, 4 - 6 * u * u + 3 * u ** 3, 1 + 3 * u + 3 * u * u - 3 * u ** 3, u ** 3];
      const point = new T.Vector3();
      weights.forEach((w, k) => point.addScaledVector(knots[(i + k - 1 + knots.length) % knots.length], w / 6));
      spline.push(point);
    }
  }
  const path = new T.CatmullRomCurve3(spline, true);
  path.arcLengthDivisions = 960;
  const length = path.getLength(),
    count = Math.ceil(length * 5),
    points = path.getSpacedPoints(count);
  const samples = points.slice(0, count).map((p, i) => {
    const a = points[(i + count - 3) % count],
      b = points[(i + 3) % count];
    return { x: p.x, z: p.z, yaw: i ? Math.atan2(b.x - a.x, b.z - a.z) : bearing };
  });
  if (family && family.lane !== 0) {
    // Offset along the local normal of the same centreline. Retain the
    // leader's arclength parameter, including through the loop seam.
    for (const p of samples) {
      p.x += family.lane * Math.cos(p.yaw);
      p.z -= family.lane * Math.sin(p.yaw);
    }
  }
  const sample = (d: number) => {
    const station = d - (family?.behind ?? 0);
    const p = (((station < 0 ? station + length : station) % length) * count) / length;
    const i = Math.floor(p),
      a = samples[i],
      b = samples[(i + 1) % count],
      u = p - i;
    const yaw = a.yaw + u * Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    return {
      x: a.x + (b.x - a.x) * u - mid * Math.sin(yaw),
      z: a.z + (b.z - a.z) * u - mid * Math.cos(yaw),
      yaw,
    };
  };
  return Object.assign(sample, { metres: length });
}
