// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Familiar things drawn at the same scale as the view: width in metres, name, box height for a width of 100, drawing, and the size to print when it is not the width.
const P = (d, o = '') => `<path d="${d}" ${o}/>`, C = (x, y, r, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${o}/>`, DIM = 'opacity=".45"';
const RAY = P('M1 8h98', 'fill="none"') + P('M1 2v12M99 2v12M93 4l6 4-6 4', 'fill="none"'), LS = 299792458, YR = 9.4607305e15;
const LIGHT = (s, name) => [s * LS, name, 16, RAY];
export const REFS = [
  ...[[6.6e7, 'Light’s journey since the dinosaurs'], [4.54e9, 'Light’s journey in the age of Earth'], [1e6, 'Light’s journey in a million years'], [3e5, 'Light’s journey since the first humans'], [4360, 'Light’s journey since Korea’s first kingdom'], [583, 'Light’s journey since Hangul was invented'], [80, 'Light’s journey in a lifetime'], [10, 'Light’s journey in 10 years'], [1, 'Light’s journey in a year']].map(([y, n]) => [y * YR, n, 16, RAY]),
  LIGHT(2629800, 'Light’s journey in a month'), LIGHT(86400, 'Light’s journey in a day'), LIGHT(3600, 'Light’s journey in an hour'), LIGHT(499.005, 'Earth to the Sun'), LIGHT(60, 'Light’s journey in a minute'), LIGHT(1, 'Light’s journey in a second'),
  [1.3914e9, 'Sun', 100, C(50, 50, 49) + C(36, 40, 3, DIM) + C(44, 43, 2, DIM) + C(66, 60, 3.5, DIM)],
  [3474e3, 'Moon', 100, C(50, 50, 49) + C(34, 36, 11, DIM) + C(62, 30, 6, DIM) + C(60, 62, 14, DIM) + C(30, 66, 7, DIM)],
  [73e3, 'Length of Jeju Island', 48, P('M2 30C8 14 28 4 52 3s44 6 46 16-14 22-40 26S0 46 2 30Z') + P('M42 24l8-8 8 8', DIM)],
  [4240, 'Height of Mount Halla', 46, P('M1 45 32 14 42 6l9 5 9-4 10 10 29 28Z'), 1950],
  [105, 'Soccer field', 65, P('M1 1h98v63H1Z') + P('M50 1v63M1 16h16v33H1M99 16H83v33h16', DIM) + C(50, 32.5, 9, DIM)],
  [11, 'City bus', 30, P('M4 2h92q3 0 3 3v18H1V7q0-5 3-5Z') + C(20, 23, 5) + C(78, 23, 5) + P('M6 6h84v8H6Z', DIM)],
  [.5, 'Height of a person', 340, C(50, 26, 22) + P('M22 56q28-12 56 0 14 6 14 26v88q0 9-8 9t-8-9v-70h-3v220q0 12-11 12t-11-12V196h-2v124q0 12-11 12t-11-12V100h-3v70q0 9-8 9t-8-9V82q0-20 14-26Z'), 1.7],
  [.0856, 'Credit card', 63, P('M6 1h88q5 0 5 5v51q0 5-5 5H6q-5 0-5-5V6q0-5 5-5Z') + P('M1 14h98M10 32h16v12H10Z', DIM)],
  [.003, 'Sesame seed', 58, P('M2 29C14 8 40 0 66 4c22 4 33 16 33 25S88 50 66 54C40 58 14 50 2 29Z')],
  [5e-4, 'Grain of sand', 84, P('M18 8 58 2l32 20 8 32-26 26-40 3L4 58 2 28Z') + P('M58 2 46 34 4 58M46 34l52 20', DIM)],
  [8e-5, 'Width of a hair', 100, C(50, 50, 49) + C(50, 50, 39, DIM) + C(50, 50, 9, DIM)],
  [7.5e-6, 'Red blood cell', 100, C(50, 50, 49) + C(50, 50, 22, DIM)],
  [2e-6, 'E. coli', 34, P('M17 1h66a16 16 0 0 1 0 32H17a16 16 0 0 1 0-32Z') + P('M24 17q8-9 16 0t16 0 16 0', DIM)],
  [5.5e-7, 'One wavelength of green light', 50, P('M1 25C10-7 20-7 26 5S42 57 50 45', 'fill="none"') + P('M50 45C62 57 68 -6 78 5s12 40 21 20', 'fill="none"') + P('M1 25h98', DIM)],
  [1e-7, 'Coronavirus', 100, C(50, 50, 36) + Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.2832, c = Math.cos(a), s = Math.sin(a); return P(`M${50 + 36 * c} ${50 + 36 * s}L${50 + 45 * c} ${50 + 45 * s}`) + C(50 + 46.500 * c, 50 + 46.500 * s, 2.6); }).join('')],
  [3e-8, 'Cold virus', 100, P('M50 1 92 26v48L50 99 8 74V26Z') + P('M50 1 28 62h44ZM28 62 8 26M72 62 92 26M28 62l22 37 22-37', DIM)],
  [1e-8, 'Antibody', 88, P('M44 87V48L14 22l8-9 28 26 28-26 8 9-30 26v39Z') + P('M50 39v48', DIM)],
  [2e-9, 'Width of DNA', 120, P('M2 2C2 40 98 40 98 78M98 2C98 40 2 40 2 78M2 78c0 18 20 28 48 40M98 78c0 18-20 28-48 40', 'fill="none"') + P('M10 14h80M22 28h56M22 52h56M10 66h80M6 88h88', DIM)],
  [2.8e-10, 'Water molecule', 74, C(50, 32, 31) + C(17, 57, 16) + C(83, 57, 16)],
  [1.06e-10, 'Hydrogen atom', 100, C(50, 50, 49, 'stroke-dasharray="3 3"') + C(50, 50, 1.5)],
  [2e-11, 'One wavelength of a medical X-ray', 50, P('M1 25C10-7 20-7 26 5S42 57 50 45', 'fill="none"') + P('M50 45C62 57 68 -6 78 5s12 40 21 20', 'fill="none"') + P('M1 25h98', DIM)],
  [3.4e-15, 'Helium nucleus', 100, C(32, 32, 29) + C(68, 36, 29) + C(34, 68, 29) + C(68, 70, 29)],
];
// lengths in the unit people use: metres and kilometres (with million, billion, trillion), light-years from a tenth of one upwards
const UN = [[1e3, 'km'], [1, 'm'], [1e-2, 'cm'], [1e-3, 'mm'], [1e-6, 'µm'], [1e-9, 'nm'], [1e-12, 'pm'], [1e-15, 'fm']], nf = d => new Intl.NumberFormat('en-US', { maximumSignificantDigits: d });
const big = (v, d) => { const u = v >= 9.995e11 ? [1e12, ' trillion'] : v >= 9.995e8 ? [1e9, ' billion'] : v >= 9.995e5 ? [1e6, ' million'] : [1, '']; return nf(d).format(v / u[0]) + u[1]; };
const years = (v, d) => { const n = big(v, d); return [n, n === '1' ? 'light-year' : 'light-years']; };
export const fmt = (m, d = 3) => m >= .0995 * YR ? years(m / YR, d) : m >= 999.5 ? [big(m / 1e3, d), 'km'] : (u => [nf(d).format(m / u[0]), u[1]])(UN.find(u => m >= u[0] * .9995) || UN[7]);
export const sizeText = m => fmt(m, 4).join(' ');
export function pick(mpp, max) { let b = null, s = 9; for (const r of REFS) { const w = r[0] / mpp, h = w * r[2] / 100; if (w < 26 || Math.max(w, h) > max) continue; const e = Math.abs(Math.log(Math.max(w, h) / (max * .62))); if (e < s) { s = e; b = r; } } return b; }
