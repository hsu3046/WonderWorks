// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Metres, Y up. Looking down -Z from the street. Shift keeps architectural verticals parallel.
// A separate stop between the projection room and the gallery. Preserve existing
// numbered links, access keys and product orientations when the tour grows.
export const essenceView = {
  name: 'PITERA™ Essence',
  x: -9.5,
  z: -30.48,
  y: 1.255,
  yaw: 0,
  shift: 0.003,
  fov: 39.7,
};
export const salonRing = { x: 4.4, z: -25.9, radius: 4, ceiling: 3.78, insert: 1.73 };
// The shelf, centre vial and both product cameras share the island's local +Z axis.
export const testingView = {
  name: 'Testing Room',
  x: 1.32,
  z: salonRing.z,
  y: 1.238,
  yaw: -90,
  shift: -0.052,
  fov: 50,
};
export const lockView = {
  name: 'Pink Glass Lock',
  x: salonRing.x - 2.09,
  z: salonRing.z,
  y: 1.272,
  yaw: testingView.yaw,
  shift: -0.01,
  fov: 20.5,
};
// The two foreground pairs sit close to the viewer. Frame the lock on
// phones and include both complete pairs in the wider composition.
export function lockFovScale(aspect: number) {
  return Math.max(1, (aspect < 0.58 ? 0.52 : 1.3) / aspect);
}
export const shots = [
  { name: 'Street View', x: 24.4, z: 13.1, y: 1.65, yaw: 47.6, shift: 0.301, fov: 56 },
  { name: 'Corner View', x: -29.74, z: 10.5, y: 1.57, yaw: -43, shift: 0.27, fov: 54 },
  { name: 'Courtyard', x: -11.76, z: -7.56, y: 1.74, yaw: -42, shift: 0.162, fov: 54 },
  { name: 'Prologue', x: -11.68, z: -18.73, y: 1.5, yaw: -53, shift: 0.04, fov: 57 },
  { name: 'PITERA™ Room', x: -9.5, z: -23.19, y: 1.54, yaw: 0, shift: 0.144, fov: 65 },
  essenceView,
  { name: 'Serum Gallery', x: -6.07, z: -31.62, y: 1.48, yaw: -74, shift: 0.18, fov: 60 },
  testingView,
  lockView,
  { name: 'Ritual Bar', x: 0.36, z: -21.54, y: 1.491, yaw: 90, shift: 0.012, fov: 65 },
  { name: 'Engraving Bar', x: 3.96, z: -18.32, y: 1.29, yaw: -10, shift: -0.015, fov: 65 },
];
// Keep the alley projection behind the rear wall, inside the gap between buildings.
export const westWall = { x: -19.98, thickness: 0.16, rear: -34.71 };
export const streetEnd = 90;
export const lockCount = 53;

// Local to the salon. The bottom crimp and ceiling collet each enclose the cable end.
export function hangingPosition(i: number) {
  const k = i / (lockCount - 1);
  const r = 0.105 + k * 1.2;
  const t = i * 0.497;
  const y = 1.54 + 1.87 * k + 0.13 * Math.sin(t * 3);
  const eye = y + 0.073;
  return {
    x: Math.sin(t) * r,
    y,
    z: Math.cos(t) * r,
    angle: i * 2.4,
    eye,
    start: eye + 0.012,
    end: salonRing.ceiling - 0.023,
  };
}

// The island's local +Z points west. Set the two nearest pairs once, so the
// printing stays fixed to each bottle when the viewer turns or walks away.
export function displayPose(a: number) {
  const x = Math.sin(a) * 0.949,
    z = Math.cos(a) * 0.949;
  const shot = lockView;
  const angle = Math.cos(a) > 0.9 ? Math.atan2(shot.z - salonRing.z - x, salonRing.x - shot.x - z) : a;
  return { x, z, angle };
}
export const engravingCenter = { x: 4.56, z: -21.597 };
export const laneEnd = { x: -24.56, z: -36, width: 8.84 };
export const westTower = { x: -36.5, z: -31, width: 13, depth: 19 };
// Street backgrounds are viewer-only and are excluded from the architectural GLB.
export const streetViews = [
  { name: 'Yeonmujang-gil', x: 6.2, z: 6.43, y: 1.61, yaw: 93, shift: 0.177, fov: 64 },
  { name: 'Storefronts', x: -5.35, z: 1.25, y: 1.63, yaw: -153, shift: 0.207, fov: 62 },
  { name: 'Print Shop Alley', x: -27, z: 9.78, y: 1.63, yaw: 60, shift: 0.18, fov: 61 },
  { name: 'Leather Studio', x: 23.7, z: 8.5, y: 1.63, yaw: -55, shift: 0.19, fov: 61 },
  { name: 'Glass Doors', x: -9, z: 8.5, y: 1.63, yaw: -58, shift: 0.235, fov: 59 },
  { name: 'Entrance', x: 14.5, z: -1.75, y: 1.63, yaw: 151, shift: 0.09, fov: 64 },
];
export const views = [...shots, ...streetViews];
const detailIndex = views.indexOf(essenceView);
export function viewCode(i: number) {
  if (i === detailIndex) return '05A';
  return String(i < detailIndex ? i + 1 : i).padStart(2, '0');
}
export function viewIndex(value: string | null) {
  if (/^0?5a$/i.test(value ?? '')) return detailIndex;
  const n = Math.max(1, Math.min(views.length - 1, Math.floor(Number(value) || 1)));
  return n > detailIndex ? n : n - 1;
}
type Rect = [number, number, number, number];
export const spaces: Rect[] = [
  [-34, 0.26, 34, 15],
  [-27.41, -7.65, -20.87, 1],
  [20.41, -7.65, 30, 1],
  [11.39, -7.8, 17.61, 1],
  [-19.4, -17.71, 19.4, -7.4],
  [-8.49, -18.43, -7.1, -16],
  [-12.23, -22.5, -6.79, -18.26],
  [-10.37, -23.22, -8.63, -22.39],
  [-12.2, -34.07, -6.8, -23.09],
  [-7.14, -33.81, -6.1, -32.54],
  [-6.26, -34.1, 4.92, -31.25],
  [3.87, -31.34, 4.9, -28.86],
  [-6.09, -30.81, 8.66, -18.24],
  [-0.74, -18.45, 0.79, -17.45],
];
export const blocks: Rect[] = [
  [-10.24, -18.12, -9.68, -15.24],
  [-3.3, -18.12, -2.73, -15.24],
  [-6.55, -15.83, -2.8, -15.18],
  [-2.67, -17.9, -0.97, -16.51],
  [1.18, -17.99, 9.98, -16.48],
  [-10.11, -33.91, -8.89, -32.63],
  [6.93, -27.56, 8.7, -24.24],
  [3.13, -21.9, 5.66, -20.33],
  [1.73, -22.4, 3.11, -20.49],
  [-5.68, -23.72, -4.45, -19.22],
  [-6.11, -25.26, -0.9, -24.93],
  [5.66, -22.12, 6.95, -20.5],
  [20.34, -0.47, 22.21, 0.05],
  ...[-23.5, -13.5, -3.5].map((x): Rect => [x - 1.69, 11.74, x + 1.69, 13.55]),
];
function within(x: number, z: number, [left, back, right, front]: Rect) {
  return x >= left && x <= right && z >= back && z <= front;
}
export function walkable(x: number, z: number) {
  if (z > 10.78 && z < 11.22 && Math.abs(x - 9 - 20 * Math.round((x - 9) / 20)) < 0.24) return false;
  if (!spaces.some((r) => within(x, z, r)) || blocks.some((r) => within(x, z, r))) return false;
  if (z < -18 && x > -6.5) {
    const dx = x - salonRing.x,
      dz = z - salonRing.z,
      r = Math.hypot(dx, dz);
    if (r < 1.28) return false;
    if (
      Math.abs(r - salonRing.radius) < 0.25 &&
      !(dx < 0 && Math.abs(dz) < 0.92) &&
      !(dz < 0 && Math.abs(dx) < 0.71)
    )
      return false;
    if (x < -2.48 && x > -4.84 && Math.abs(z + 21.54) < 0.96 + (-2.48 - x) * 0.64) return false;
  }
  return true;
}
// Sweep at a fraction of the thinnest partition, with tangent sliding.
export function move(x: number, z: number, dx: number, dz: number) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.052));
  for (let i = 0; i < steps; i++) {
    if (walkable(x + dx / steps, z)) x += dx / steps;
    if (walkable(x, z + dz / steps)) z += dz / steps;
  }
  return { x, z };
}
