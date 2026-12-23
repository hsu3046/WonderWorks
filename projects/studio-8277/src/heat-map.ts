// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { defaults, layout } from './plan';
import data from './heat-data.json';
export type Case = (typeof data.cases)[number];
export type Fan = Case['fans'][number];
const p = layout(defaults);
const { s, W, T, A, B, F, Z, C, X, J, Y, U, D, office: o } = p;
// The same temperature always gets the same colour across all setups and heights.
export const scale = [
  [10, 60, 115, 161],
  [12, 124, 182, 203],
  [13.5, 204, 227, 216],
  [15, 255, 232, 174],
  [17, 251, 161, 95],
  [21, 223, 94, 51],
  [30, 139, 44, 48],
];
export const ramp = scale.map(([t, ...rgb]) => 'rgb(' + rgb.join(',') + ') ' + (t - 10) * 5 + '%').join(',');
function temperature(values: Case['fields'][number]) {
  const { nx, nz } = data;
  const c = document.createElement('canvas');
  c.width = nx;
  c.height = nz;
  const ctx = c.getContext('2d')!,
    pixels = ctx.createImageData(nx, nz);
  values.forEach((value, i) => {
    if (value === null) return;
    const t = Math.max(10, Math.min(value / 10, 30));
    const end = scale.findIndex((a, k) => k > 0 && a[0] >= t);
    const a = scale[end - 1],
      b = scale[end],
      f = (t - a[0]) / (b[0] - a[0]);
    for (let j = 1; j <= 3; j++) pixels.data[i * 4 + j - 1] = a[j] * (1 - f) + b[j] * f;
    pixels.data[i * 4 + 3] = 255;
  });
  ctx.putImageData(pixels, 0, 0);
  return c.toDataURL();
}
export function heatMap(item: Case, layer: number, focus = false) {
  let svg = '';
  function rect(x: number, z: number, w: number, d: number, color = '#323736', radius = 0) {
    svg +=
      '<rect x="' +
      x +
      '" y="' +
      z +
      '" width="' +
      w +
      '" height="' +
      d +
      '" rx="' +
      radius +
      '" fill="' +
      color +
      '"/>';
  }
  function label(x: number, z: number, text: string) {
    svg += '<text x="' + x + '" y="' + z + '">' + text + '</text>';
  }
  rect(0, 0, W, T, '#d8d6cc');
  svg +=
    '<image width="' +
    W +
    '" height="' +
    T +
    '" href="' +
    temperature(item.fields[layer]) +
    '" preserveAspectRatio="none"/>';
  svg += '<g stroke="#44484085" stroke-width=".023">';
  rect(0.04, 0.04, D - 0.04, U - 0.04, '#ffffff21', 0.08);
  rect(W - 0.52, 0.68, 0.36, 3.42, '#ffffff55');
  for (let i = 0; i < 6; i++) rect(W - 0.49 + i * 0.054, 0.72, 0.023, 3.33, '#ffffff99');
  const w = B - A - C - 0.51;
  rect(B - C / 2 - w - 0.04, F - 1.405, w, 1.28, '#fff9efaf', 0.05);
  rect(0.05, F + 0.28, 0.42, 1.67, '#fff9ef88');
  rect(X - 1.35, F + 0.21, 0.94, 2.08, '#69645777', 0.11);
  for (let j = 0; j < 2; j++) rect(X - 1.31, F + 0.42 + 0.84 * j, 0.66, 0.82, '#fff9ef77', 0.09);
  rect((X - 0.886) * 0.53 - 0.29, F + 0.72, 0.58, 1.03, '#fff9ef66', 0.06);
  if (!focus) rect((X + J) / 2 - 0.94, Z - 1.245, 1.88, 0.85, '#fff9ef99', 0.42);
  for (const { x, z, w, d, id } of o.furniture)
    rect(x - w / 2, z - d / 2, w, d, '#fff9ef66', id.startsWith('chair') ? 0.19 : 0.025);
  svg += '</g>';
  rect(-0.09, -0.09, W + 0.18, 0.09);
  rect(-0.09, 0, 0.09, T);
  rect(-0.09, T, W + 0.18, 0.09);
  rect(W, 0, 0.09, F + 1.15);
  rect(W, F + 2.06, 0.09, T - F - 2.06);
  svg +=
    '<path fill="none" stroke="#45413c" stroke-width=".025" d="M' +
    W +
    ' ' +
    (F + 1.15) +
    ' h-.91 a.91 .91 0 0 0 .91 .91"/>';
  for (const [a, b] of [
    [0, A],
    [A, B],
    [B, W],
  ])
    rect(a + 0.31, -0.075, b - a - 0.62, 0.06, '#a2d1db');
  rect(-0.075, Z - 1.83, 0.06, 1.62, '#a2d1db');
  for (const [u, width] of [
    [o.left / 2, 1.59],
    [o.cx, 1.44 * o.sx],
  ])
    rect(u - width / 2, T + 0.015, width, 0.06, '#a2d1db');
  for (const u of [A, B]) rect(u - C / 2, F - C / 2, C, C);
  rect(0, F - 0.055, 2.51, 0.11);
  rect(o.left - 0.055, Z, 0.11, T - Z);
  rect(o.left, Z - 0.05, J - o.left, 0.1);
  rect(o.exit, Z - 0.05, Y - o.exit, 0.1);
  rect(Y, Z, 0.11, T - Z);
  label(W / 2, -0.34, '긴 창');
  label(2.05, 2.27, '호리존');
  label(9.14, 2.3, '배경지');
  label((A + B) / 2 + 0.22, F - 0.65, '작업대');
  label(1.38, F + 0.48, '라운지');
  label((X + J) / 2, Z - 0.71, '미팅');
  label(W - 1.27, F + 1.71, '출입구');
  label(o.left / 2, Z + 1.23, '메이크업');
  label((Y + W) / 2, Z + 1.23, '수납');
  const wall = o.ox(0.15),
    off = item.id === 'officeOff';
  rect(wall - 0.44, T - 0.21, 0.88, 0.2, off ? '#7a7f82' : '#923b13', 0.04);
  rect(wall - 0.39, T - 0.17, 0.78, 0.1, '#fff9ea', 0.02);
  if (focus) {
    svg += '<g style="font-size:.19px">';
    label((J + o.exit) / 2, Z - 0.17, '커튼 입구');
    label(o.ox(1.2), o.oz(-0.6), '책상');
    label(o.ox(-1.54), o.cz, '커피대');
    label(o.ox(0.95), T - 0.24, off ? '벽걸이 꺼짐' : '벽걸이');
    svg += '</g>';
  } else label(o.ox(0.64), o.cz, '사무실');
  for (const [x, z] of data.heaters) {
    svg +=
      '<g transform="translate(' +
      x / s +
      ' ' +
      z / s +
      ')" stroke="#7e3e1d" stroke-width=".034" stroke-linecap="round" fill="none"><rect x="-.435" y="-.435" width=".87" height=".87" rx=".11" fill="#fff9ea"/><rect x="-.18" y="-.18" width=".36" height=".36" rx=".05" fill="#e69154" stroke="none"/>';
    for (let i = 0; i < 4; i++)
      svg +=
        '<path transform="rotate(' + i * 90 + ')" d="M-.21 -.30h.42 M0 -.52v-.21 m-.09 .09 .09 -.09 .09 .09"/>';
    svg += '</g>';
  }
  item.fans.forEach(({ x, z, tilt, dir }, i) => {
    const scale = focus ? 0.61 : 1;
    svg += `<g transform="translate(${x / s} ${z / s}) scale(${scale})" class="fan-mark">`;
    if (tilt !== 90) {
      const length = (3.2 - item.fans[i].height) / Math.tan((tilt * Math.PI) / 180) / s / scale;
      svg +=
        '<g transform="rotate(' +
        (Math.atan2(dir[2], dir[0]) * 180) / Math.PI +
        ')"><path d="M0 0H' +
        length +
        'm-.24 -.17 .24 .17 -.24 .17" fill="none" stroke="#144f49" stroke-width=".09" stroke-linejoin="round" stroke-linecap="round"/></g>';
    } else svg += '<circle r=".51" fill="none" stroke="#144f49" stroke-width=".035" stroke-dasharray=".08 .07"/>';
    svg +=
      '<circle r=".365" fill="#104f47" stroke="white" stroke-width=".05"/><text y=".125">' +
      (i + 1) +
      '</text></g>';
  });
  return (
    '<svg viewBox="' +
    (focus
      ? [o.left - 0.25, Z - 0.48, Y - o.left + 0.55, T - Z + 0.76].join(' ')
      : '-.26 -.75 ' + (W + 0.52) + ' ' + (T + 1.04)) +
    '" text-anchor="middle" class="heat-map" role="img" aria-label="난방기와 팬 위치 및 온도 분포">' +
    svg +
    '</svg>'
  );
}
