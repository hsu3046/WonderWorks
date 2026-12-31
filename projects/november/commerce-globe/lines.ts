// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Distances are metres along the centre line. Positive offsets point into the bend.
export const startX = -17.75,
  startZ = 13.5;
export const halfWidth = 24.5,
  halfDepth = 19;
// The pier stays fixed when the plaza drop-in is moved.
const skyHeading = 2.23;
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

export const air = lane('air', 15.5314, -halfDepth, Math.sin(skyHeading), Math.cos(skyHeading), 20, 7.9, 3.4, 4.6);
export const dropHeading = Math.atan2(air.x - startX, air.z - startZ);
export const tide = lane('tide', 11, halfDepth, 0, 1, 7.2, 11, 3.9, 4);
export const ridge = lane('ridge', -halfWidth, 9.5, -1, 0, 15, 9.5, 3.3, 3.5);
export const lines = [air, tide, ridge];
export const paintDepth = (line: { id: string }) => (line === air ? 0.04 : line === tide || line === ridge ? 0.034 : 0.013);
export type Line = typeof air;
export const gates = [0.24, 0.5, 0.76].map((fraction, i) => ({
  s: fraction * tide.length,
  offset: i === 1 ? -1.25 : 1.25,
}));
export const gateRadius = 1.13;
const saturate = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

// Widen the painted approach, tapering back before the first bridge or kicker.
export function mouthWidth(line: Line, distance: number) {
  const run = line === ridge ? 4 : line === air ? 1.2 : 0.55;
  return line.width + (line === air ? 1.1 : 1.65) * smooth(saturate((run - distance) / (run + line.apron)));
}

// Round the exposed corner behind the white drop-in, from flag to flag.
// The two ends sit outside the flared approaches to High Line and Tide Run.
export const guardHeight = 1.22;
const radius = 2.6, west = -halfWidth + .25, south = halfDepth - .25;
export const dropGuard = [
  { x: west, z: ridge.z + mouthWidth(ridge, 0) + .12 },
  ...Array.from({ length: 17 }, (_, i) => {
    const angle = i * Math.PI / 32;
    return { x: west + radius * (1 - Math.cos(angle)), z: south - radius * (1 - Math.sin(angle)) };
  }),
  { x: -tide.x - mouthWidth(tide, 0) - .12, z: south },
];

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

// Elliptical transition with a finite tangent at the coping. A wheelbase
// beyond it, extend the tangent for pitch sampling, never the rideable deck.
const roundness = 0.974;
const scale = 1 / (1 - Math.sqrt(1 - roundness));
export function quarter(q: number) {
  if (q <= 0) return 0;
  if (q > 1) return 1 + (q - 1) * roundness * scale / Math.sqrt(1 - roundness);
  return scale * (1 - Math.sqrt(1 - roundness * q * q));
}

export function bankAmount(line: Line, s: number) {
  return smooth(saturate((Math.min(s, line.length - s) - line.straight) / 6));
}

function height(line: Line, s: number, offset: number) {
  const distance = Math.min(s, line.length - s);
  const bank = bankAmount(line, s);
  // Keep the centre and slalom gates clear. Both lips rise out of the
  // bend only after the connecting bridges and rail approaches have ended.
  const across = offset / line.width;
  const outside = (1 - across) / 2;
  const outerHeight = line === air ? 4.95 : line === ridge ? 4.55 : 3.3;
  const wall = bank * (
    (line === tide ? 1.65 : .55) * outside ** 2 +
    outerHeight * quarter((-across - .12) / .88) +
    1.85 * quarter((across - .38) / .62)
  );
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
  const w = mouthWidth(line, u) + margin + 1e-8;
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
