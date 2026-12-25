// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The same temperature always gets the same colour across all setups, heights and the live view.
const scale = [
  [10, 60, 115, 161],
  [12, 124, 182, 203],
  [13.5, 204, 227, 216],
  [15, 255, 232, 174],
  [17, 251, 161, 95],
  [21, 223, 94, 51],
  [30, 139, 44, 48],
];
export const ramp = scale.map(([t, ...rgb]) => 'rgb(' + rgb.join(',') + ') ' + (t - 10) * 5 + '%').join(',');
export function heatColour(celsius: number): [number, number, number] {
  const t = Math.max(10, Math.min(celsius, 30));
  const end = scale.findIndex((a, k) => k > 0 && a[0] >= t);
  const a = scale[end - 1],
    b = scale[end],
    f = (t - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((j) => a[j] * (1 - f) + b[j] * f) as [number, number, number];
}
