// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Right-handed metres. X goes from sweep to rolls, Z from windows to entry.
const reference = {
  width: 10.8,
  front: 6.12,
  rear: 3.45,
  extra: 3.15625,
  height: 3,
  first: 3.55,
  second: 7.25,
  column: 0.38,
  beam: 0.49,
  sill: 1.03,
  window: 1.34,
  sweep: 4.04,
  run: 4.45,
  radius: 0.46,
  officeWidth: 3.46875,
};
export type Dim = typeof reference;
export const defaults = Object.fromEntries(
  Object.entries(reference).map(([k, v]) => [k, Number(((v * 3.2) / 3).toFixed(3))]),
) as Dim;
export type Key = keyof Dim;
export const fields: Record<Key, string> = {
  width: '촬영장 가로',
  front: '창에서 기둥 중심까지',
  rear: '기둥에서 뒷벽까지',
  extra: '안쪽 깊이 (사무실 앞벽 중심부터)',
  height: '바닥에서 천장까지',
  first: '호리존 벽 → 첫 기둥',
  second: '호리존 벽 → 둘째 기둥',
  column: '기둥 폭',
  beam: '보 높이',
  sill: '창 하단 높이',
  window: '창 높이',
  sweep: '호리존 폭',
  run: '호리존 바닥 길이',
  radius: '곡면 반경',
  officeWidth: '사무실 내측 폭',
};
export const keys = Object.keys(defaults) as Key[];
export function check(d: Dim) {
  const s = d.width / reference.width;
  if (keys.some((k) => !Number.isFinite(d[k]) || d[k] <= 0) || s < 0.5 || s > 2)
    return '가로는 5.4~21.6m, 모든 값은 양수로 입력해 주세요.';
  if (d.first < 2.95 * s || d.second - d.first < 3 * s || d.width - d.second < 2.6 * s)
    return '기둥 중심을 왼쪽부터 순서대로 입력해 주세요. 각 구간은 가구가 들어갈 만큼 넓어야 합니다.';
  if (
    d.column > 0.62 * s ||
    d.beam > d.height * 0.28 ||
    d.height - d.beam < 2 * s ||
    d.height < 2.55 * s ||
    d.height > 5 * s
  )
    return '기둥 폭과 보 아래의 여유 높이를 확인해 주세요.';
  if (d.window + d.sill > d.height - 0.18 * s || d.window < 0.55 * s || d.sill < 0.28 * s)
    return '창의 위아래에 벽체가 들어갈 공간을 남겨 주세요.';
  if (
    d.front < 4.6 * s ||
    d.front > 10 * s ||
    d.rear < 2.98 * s ||
    d.rear > 6 * s ||
    d.extra < 1.5 * s ||
    d.extra > 5 * s
  )
    return '가로에 비해 앞쪽이나 뒤쪽 깊이가 너무 크거나 작습니다.';
  if (d.officeWidth < 2.8 * s || d.officeWidth > 4.2 * s)
    return '사무실 폭은 촬영장 가로에 비례해 2.8~4.2m 범위로 입력해 주세요.';
  if (
    d.sweep > d.front - 0.35 * s ||
    d.sweep < 1.2 * s ||
    d.run > d.width * 0.67 ||
    d.run < d.radius + 0.1 * s ||
    d.radius < 0.08 * s ||
    d.radius > Math.min(d.height * 0.6, 1.2 * s)
  )
    return '호리존이 촬영장 또는 곡면이 들어갈 수 있는 범위를 벗어납니다.';
  return '';
}
export function layout(d: Dim) {
  // Normalize to the photographic baseline so the calibration also scales small details.
  const s = d.width / reference.width;
  const [W, F, R, E, H, A, B, C, K, L, V, U, D, Q] = keys.map((k) => d[k] / s);
  const Z = F + R,
    T = Z + E,
    X = A - 0.08,
    // Rotate the supplied office half a turn. Local -Z faces the window.
    sx = d.officeWidth / (3.7 * s),
    sz = (E - 0.0625) / 3.3,
    sy = H / 3.2,
    cx = Math.max(B - 1.68 * sx, X + 1.85 * sx + 0.055),
    cz = T - 1.65 * sz,
    ox = (x: number) => cx - x * sx,
    oz = (z: number) => cz - z * sz,
    left = ox(1.85) - 0.055,
    Y = ox(-1.85) + 0.06,
    J = ox(-0.25),
    exit = ox(-1.5);
  const items = [
    ['desk1', 0.25, -0.05, 0.8, 1.2, 0.74],
    ['desk2', 1.25, -0.65, 1.2, 0.8, 0.74],
    ['desk3', 1.25, 0.15, 1.2, 0.8, 0.74],
    ['counter', -1.55, -0.35, 0.6, 2.4, 0.76],
    ['shelf', 0.835, 1.42, 1.97, 0.42, 1.55],
    ['chair1', -0.5, -0.05, 0.54, 0.57, 1.22],
    ['chair2', 1.2, 0.93, 0.55, 0.55, 1.22],
  ] as const;
  const furniture = items.map(([id, x, z, w, d, h]) => ({
    id,
    x: ox(x),
    z: oz(z),
    w: w * sx,
    d: d * sz,
    h: h * sy,
  }));
  const office = { sx, sy, sz, cx, cz, left, exit, ox, oz, furniture };
  const stops = [
    ['호리존', W * 0.62, F * 0.457, 0.01, F * 0.493, 1.443, 71],
    ['창가', W * 0.5, F - 1.88, W * 0.5, 0, 1.48, 72],
    ['배경지', W * 0.464, F * 0.47, W, F * 0.5, 1.47, 74],
    ['작업대', W * 0.495, F * 0.347, W * 0.495, Z, 1.52, 83],
    ['라운지', A - 0.029, F + 1.62, 0, F + R * 0.54, 1.46, 79],
    ['메이크업', X * 0.385, Z - 0.61, X * 0.6, T, 1.42, 79],
    ['출입구', B + 0.86, F + 0.53, W + 0.48, F + R * 0.65, 1.48, 80],
    ['미팅 공간', A + 1.28, F + 0.39, X + 0.51, Z, 1.48, 76],
    ['AIB 사무실', ox(-0.9), oz(1.24), ox(0.37), oz(-0.48), 1.51 * sy, 82],
  ] as const;
  return { office, s, W, F, R, E, H, A, B, C, K, L, V, U, D, Q, Z, T, X, J, Y, stops };
}
export type Plan = ReturnType<typeof layout>;
