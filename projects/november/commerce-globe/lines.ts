// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Distances are metres along the centre line. Positive offsets point into the bend.
export const dropHeading = 2.23;
export const startX = -17.25,
  startZ = 6.4;
export const halfWidth = 24.5,
  halfDepth = 19;
const dx = Math.sin(dropHeading),
  dz = Math.cos(dropHeading);
export const lip = 4.5,
  landing = 9.5,
  hoop = (lip + landing) / 2,
  hoopHeight = 3.25,
  kickerLength = 3.3;

function lane(
  id: 'air' | 'tide' | 'ridge',
  x: number,
  z: number,
  fx: number,
  fz: number,
  straight: number,
  radius: number,
  width: number,
  apron: number,
) {
  return { id, x, z, fx, fz, straight, radius, width, apron, length: straight * 2 + Math.PI * radius };
}

export const air = lane('air', startX + ((-halfDepth - startZ) * dx) / dz, -halfDepth, dx, dz, 20, 7.9, 3.4, 4.6);
export const tide = lane('tide', 11, halfDepth, 0, 1, 7.2, 11, 3.9, 0);
export const ridge = lane('ridge', -halfWidth, 9.5, -1, 0, 15, 9.5, 3.3, 0);
export const lines = [air, tide, ridge];
export const paintDepth = (line: { id: string }) => (line === air ? 0.04 : 0.013);
export type Line = typeof air;
export const gates = [0.24, 0.5, 0.76].map((fraction, i) => ({
  s: fraction * tide.length,
  offset: i === 1 ? -1.25 : 1.25,
}));
export const gateRadius = 1.13;
const saturate = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

// The two lips face one another. A wheelbase of virtual run-out inside
// the gap lets grade() see the tangent at take-off without extending the deck.
function kicker(s: number, offset: number) {
  const run = Math.max(0, 1 - Math.max(lip - s, s - landing) / kickerLength);
  const shoulder = smooth(saturate((air.width - Math.abs(offset)) / 1.18));
  return 0.96 * run * run * shoulder;
}

export const funbox = { x: -6.55, z: -14.65, half: 6, width: 2.35, table: 1.5 };
export function funboxHeight(x: number, z: number) {
  const { half, width, table } = funbox;
  const run = saturate((half - Math.abs(x - funbox.x)) / (half - table));
  const side = smooth(saturate((width - Math.abs(z - funbox.z)) / 1.25));
  return 1.44 * run * run * side;
}

function height(line: Line, s: number, offset: number) {
  const distance = Math.min(s, line.length - s);
  const bank = smooth(saturate((distance - line.straight) / 6));
  // Roll into a bowl section. A shallow centre lets the rider pump from
  // the low inside hip to a steep outer transition, then drop back in.
  const across = offset / line.width;
  const outside = (1 - across) / 2;
  const wall =
    line === tide
      ? bank * outside ** 2 * 1.65
      : bank *
        (0.55 * outside ** 2 +
          (line === air ? 3.2 : 2.85) * Math.max(0, -across) ** 2.45 +
          0.94 * Math.max(0, across - 0.18) ** 2);
  if (line === ridge) return wall + 3.8 * smooth(saturate((distance - ridge.straight) / 14));
  if (line === tide) {
    const wave = Math.sin(3 * Math.PI * saturate((s - line.straight) / (line.length - 2 * line.straight)));
    return wall + 1.16 * wave * wave;
  }
  return wall + kicker(s, offset);
}

/** Straight, semicircle, return straight. All three joins share their tangent. */
export function at(line: Line, s: number, offset: number) {
  const { fx, fz, radius, straight, length } = line;
  const angle = Math.PI * saturate((s - straight) / (Math.PI * radius));
  const u = Math.min(s, straight, length - s) + (radius - offset) * Math.sin(angle);
  const v = radius - (radius - offset) * Math.cos(angle);
  return {
    x: line.x + fx * u - fz * v,
    z: line.z + fz * u + fx * v,
    y: height(line, s, offset),
  };
}

export function locate(line: Line, x: number, z: number, margin = 0) {
  const { fx, fz, radius, straight, length } = line;
  const u = (x - line.x) * fx + (z - line.z) * fz;
  const v = (z - line.z) * fx - (x - line.x) * fz - radius;
  // Round trips through the rotated basis can move a point by a few ulps at a painted edge.
  const w = line.width + margin + 1e-8;
  if (u < -line.apron - margin - 1e-8 || u > straight + radius + w || Math.abs(v) > radius + w) return;
  const beyond = u - straight;
  const offset = radius - (beyond <= 0 ? Math.abs(v) : Math.hypot(beyond, v));
  if (Math.abs(offset) > w) return;
  const s = beyond > 0 ? straight + radius * Math.atan2(beyond, -v) : v < 0 ? u : length - u;
  return { line, s, offset, y: height(line, s, offset) };
}

export function laneAt(x: number, z: number, margin = 0) {
  // The diagonal apron overlaps the plaza at both ends.
  if (Math.abs(x) < halfWidth - margin && Math.abs(z) < halfDepth - margin)
    return x > 0 && z < 0 ? locate(air, x, z, margin) : undefined;
  for (const line of lines) {
    const p = locate(line, x, z, margin);
    if (p && !(line === air && p.s > lip + margin + 1e-8 && p.s < landing - margin - 1e-8)) return p;
  }
}
