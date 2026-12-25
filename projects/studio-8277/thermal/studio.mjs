// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { defaults, layout } from '../src/plan.ts';
import { createSim } from './engine.mjs';
export const p = layout(defaults);
const { s, W, F, Z, T, H, A, B, C, K, L, V, X, J, Y } = p;
// Physical coordinates from the long window and the cyclorama wall.
const o = p.office;
export const sites = {
  office: [o.ox(-0.5) * s, o.oz(-1.3) * s, '사무실 창가', '사무실 입구 쪽'],
  seat: [o.ox(-0.55) * s, o.oz(0.6) * s, '사무실 의자 뒤', '사무실 창 쪽'],
  window: [5.2, 0.9, '가운데 창 앞', '호리존 쪽'],
  rolls: [10.85, 1.0, '배경지 벽과 창 사이', '작업대 쪽'],
  post: [8.32, 5.98, '출입구 쪽 기둥 앞', '가운데 창 쪽'],
  side: [0.62, 5.45, '호리존 옆 가벽 앞', '가운데 창 쪽'],
  back: [7.43, 9.57, '미팅 공간 커튼 옆', '작업대 쪽'],
  lounge: [0.68, 9.46, '라운지 창 옆', '소파 쪽'],
  mid: [7.42, 0.94, '가운데 창 오른쪽', '작업대 쪽'],
};
const target = {
  office: [sites.office[0], Z * s],
  seat: [sites.seat[0], T * s],
  window: [2.5, 2.6],
  rolls: [6, 5.6],
  post: [5.8, 1],
  side: [5.8, 1],
  back: [6, 5.5],
  lounge: [2.7, 7.8],
  mid: [6, 5.5],
};
export function fan(site, height = 0.7, tilt = 90, type = 'circulator') {
  const [x, z, name, aim] = sites[site],
    [u, v] = target[site],
    d = Math.hypot(u - x, v - z),
    r = (Math.PI * tilt) / 180;
  return {
    site,
    x,
    z,
    name,
    height,
    tilt,
    aim: tilt === 90 ? '천장 바로 위' : aim,
    type,
    dir: [(Math.cos(r) * (u - x)) / d, Math.sin(r), (Math.cos(r) * (v - z)) / d],
    V: type === 'circulator' ? 4 : 2.5,
    D: type === 'circulator' ? 0.25 : 0.35,
  };
}
export const trial = {
  base: [],
  officePairStand: [fan('window'), fan('post'), fan('seat', 1.1, 60, 'stand')],
  officeOff: [],
  officeLow: [fan('office', 0.25)],
  officeHigh: [fan('office', 0.7)],
  officeStand: [fan('seat', 1.1, 60, 'stand')],
  officeMix: [fan('window'), fan('post'), fan('office', 0.25)],
  window: [fan('window')],
  rolls: [fan('rolls')],
  post: [fan('post')],
  side: [fan('side')],
  back: [fan('back')],
  lounge: [fan('lounge')],
  mid: [fan('mid')],
  window60: [fan('window', 0.7, 60)],
  low: [fan('window', 0.32)],
  high: [fan('window', 1.1)],
  stand: [fan('window', 0.7, 90, 'stand')],
  split: [fan('window'), fan('back')],
  edge: [fan('side'), fan('rolls')],
  pair: [fan('window'), fan('post')],
  triple: [fan('window'), fan('post'), fan('back')],
  two: [fan('window', 0.7, 60), fan('post')],
  three: [fan('window', 0.7, 60), fan('post'), fan('lounge')],
  both: [fan('window', 0.7, 60), fan('lounge')],
  low60: [fan('window', 0.32, 60)],
  high60: [fan('window', 1.1, 60)],
  post60: [fan('post', 0.7, 60)],
  cross: [fan('window', 0.7, 60), fan('post', 0.7, 60)],
  corner: [fan('post'), fan('lounge')],
  midPair: [fan('mid'), fan('post')],
  allUp: [fan('window'), fan('post'), fan('lounge')],
  winterPair: [fan('window'), fan('post')],
  winterUp: [fan('window'), fan('post'), fan('lounge')],
  winterTriple: [fan('window'), fan('post'), fan('back')],
  winterSplit: [fan('window'), fan('back')],
  down: [],
  seal: [],
  blinds: [],
  winter: [],
  winterTwo: [fan('window', 0.7, 60), fan('post')],
  winterThree: [fan('window', 0.7, 60), fan('post'), fan('lounge')],
};
export function setup(fans = [], h = 0.36, kw = 5.9, mode = 'base') {
  const w = W * s,
    l = T * s;
  const panels = [];
  function add(x, z, b, dx, dz, top) {
    const margin = h * 1.04;
    panels.push({
      min: [s * x - w / 2 - Math.max(margin, s * dx) / 2, b * s, s * z - l / 2 - Math.max(margin, s * dz) / 2],
      max: [s * x - w / 2 + Math.max(margin, s * dx) / 2, s * top, s * z - l / 2 + Math.max(margin, s * dz) / 2],
    });
  }
  for (const x of [A, B]) {
    add(x, F, 0, C, C, H);
    add(x, F / 2, H - K, C * 0.83, F, H);
  }
  add(W / 2, F, H - K, W, C * 0.91, H);
  add(1.255, F, 0, 2.51, 0.12, H);
  add((o.left + J) / 2, Z, 0, J - o.left, 0.13, H);
  add((o.exit + Y) / 2, Z, 0, Y - o.exit, 0.13, H);
  add((J + o.exit) / 2, Z, 2.5 * o.sy, o.exit - J, 0.13, H);
  for (const { id, x, z, w, d, h: top } of o.furniture) {
    if (id.startsWith('chair')) continue;
    add(x, z, id.startsWith('desk') ? 0.56 : 0, w, d, top);
  }
  add(o.left, (T + Z) / 2, 0, 0.12, T - Z, H);
  add(Y, (T + Z) / 2, 0, 0.12, T - Z, H);
  add((A + B) / 2 + 0.15, F - 0.765, 0, B - A - C - 0.38, 1.28, 0.88);
  add(X - 0.886, F + 1.249, 0, 0.94, 2.08, 0.73);
  add(0.25, F + 1.115, 0, 0.46, 1.67, 0.59);
  add((X + J) * 0.5, Z - 0.82, 0.55, 1.88, 0.85, 0.84);
  const windows = [];
  function win(wall, a, b) {
    const origin = wall === 'W' ? l / 2 : w / 2;
    windows.push({
      wall,
      a0: a * s - origin,
      a1: b * s - origin,
      y0: L * s,
      y1: (L + V) * s,
      R: mode === 'blinds' || mode.startsWith('winter') ? 0.26 : 0.12,
    });
  }
  for (const [a, b] of [
    [0, A],
    [A, B],
    [B, W],
  ])
    win('N', a + 0.31, b - 0.31);
  win('W', Z - 1.83, Z - 0.21);
  win('S', o.left * 0.5 - 0.795, o.left * 0.5 + 0.795);
  win('S', o.ox(0.72), o.ox(-0.72));
  Object.assign(windows.at(-1), { y0: 1.12, y1: 2.32 });
  windows.push({
    wall: 'E',
    a0: (F + 1.15) * s - l / 2,
    a1: (F + 2.06) * s - l / 2,
    y0: 0,
    y1: 2.18,
    R: 0.18,
    Tb: 10,
    kind: 'door',
  });
  return {
    W: w,
    L: l,
    H: H * s,
    h,
    dt: h * 0.31,
    T0: 14,
    ach: mode === 'seal' || mode.startsWith('winter') ? 0.4 : 0.8,
    cgTol: 3e-4,
    units: [
      ...[
        [(A + B) * 0.5, F * 0.55, H - 0.18],
        [(A + B) * 0.47, F + 1.35, H - 0.41],
      ].map(([x, z, y]) => ({
        x: x * s - w / 2,
        y: y * s,
        z: z * s - l / 2,
        angle: mode === 'down' ? 65 : 40,
        flow: (kw === 8.1 ? 25 : kw === 4.5 ? 15 : 16) / 60,
        power: kw * 1000,
      })),
      ...(mode === 'officeOff' || !kw
        ? []
        : [
            { wall: true, x: o.ox(0.15) * s - w / 2, z: l / 2 - 0.18, y: 2.76, angle: 45, flow: 0.2, power: 2500 },
          ]),
    ],
    heatSources: o.furniture
      .slice(0, 3)
      .map(({ x, z, w: dx, d: dz }, i) => ({
        W: [110, 90, 40][i],
        min: [(x - dx * 0.45) * s - w / 2, 0.84, (z - dz * 0.45) * s - l / 2],
        max: [(x + dx * 0.45) * s - w / 2, 1.25, (z + dz * 0.45) * s - l / 2],
      }))
      .concat([
        {
          W: 40,
          min: [o.cx * s - w / 2 - 0.8, 2.95, o.cz * s - l / 2 - 1.4],
          max: [o.cx * s - w / 2 + 0.8, 3.2, o.cz * s - l / 2 + 1.4],
        },
      ]),
    surfaces: {
      Tout: 3,
      Tb: { N: 3, S: 3, W: 3, E: 13, floor: 14, ceil: 5 },
      wallR: { N: 0.4, S: 0.4, W: 0.4, E: 0.45 },
      floorR: 0.5,
      ceilR: 0.4,
      windows,
    },
    solids: panels,
    fans: fans.map((f) => ({ ...f, pos: [f.x - w / 2, f.height, f.z - l / 2] })),
  };
}
// Plan coordinates of a cell centre, and the two rooms whose averages the page reports.
const inStudio = (x, z) => z < Z - 0.1 && (z < F || x < B + 1.32);
const inOffice = (x, z) => z > Z + 0.08 && x > o.left + 0.055 && x < Y - 0.06;
export function livingCells({ nx, ny, nz, hx, hy, hz, solid }) {
  const studio = [],
    office = [];
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++) {
      const y = (j + 0.5) * hy;
      if (y < 0.1 || y > 1.8) continue;
      for (let i = 0; i < nx; i++) {
        const c = i + nx * (j + ny * k),
          x = ((i + 0.5) * hx) / s,
          z = ((k + 0.5) * hz) / s;
        if (solid[c]) continue;
        if (inStudio(x, z)) studio.push(c);
        else if (inOffice(x, z)) office.push(c);
      }
    }
  return { studio, office };
}
export function run(id, seconds, h, kw = 5.9) {
  const fans = trial[id];
  if (!fans) throw Error(id);
  const cfg = setup(fans, h, kw, id),
    sim = createSim(cfg);
  const { nx, ny, nz, hx, hy, hz } = sim;
  const samples = new Float64Array(sim.N),
    v2 = new Float64Array(sim.N);
  const start = Date.now();
  let n = 0;
  sim.metrics();
  while (sim.time < seconds) {
    sim.step();
    if (sim.time < seconds * 0.7) continue;
    if (!Number.isFinite(sim.T[0])) throw Error('Numeric divergence');
    n++;
    const { T, U, V, W } = sim;
    for (let c = 0; c < T.length; c++) {
      samples[c] += T[c];
      const i = c % nx,
        j = ((c / nx) | 0) % ny,
        k = (c / (nx * ny)) | 0;
      const a = i + (nx + 1) * (j + ny * k),
        b = i + nx * (j + (ny + 1) * k);
      v2[c] += 0.5 * Math.hypot(U[a] + U[a + 1], V[b] + V[b + nx], W[c] + W[c + nx * ny]);
    }
  }
  const metrics = sim.metrics(),
    cell = (i, j, k) => i + nx * (j + ny * k);
  const summary = {},
    fields = [];
  const areas = {
    office: [],
    officeFeet: [],
    officeHead: [],
    all: [],
    shot: [],
    bench: [],
    lounge: [],
    ankle: [],
    head: [],
    top: [],
    draft: [],
  };
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx; i++) {
      const x = ((i + 0.5) * hx) / s,
        z = ((k + 0.5) * hz) / s;
      const use = inStudio(x, z);
      const room = inOffice(x, z);
      for (let j = 0; j < ny; j++) {
        const y = (j + 0.5) * hy,
          c = cell(i, j, k),
          t = samples[c] / n;
        if (sim.solid[c]) continue;
        if (room && y >= 0.1 && y <= 1.8) {
          areas.office.push(t);
          if (j === 0) areas.officeFeet.push(t);
          if (j === Math.floor(1.1 / hy)) areas.officeHead.push(t);
        }
        if (!use) continue;
        if (y >= cfg.H - 0.6) areas.top.push(t);
        if (y < 0.1 || y > 1.8) continue;
        areas.all.push(t);
        if (j === 0) areas.ankle.push(t);
        if (j === Math.floor(1.1 / hy)) areas.head.push(t);
        if (y < 1.4) areas.draft.push(v2[c] / n > 0.35 ? 1 : 0);
        if (z < F - 0.9) areas.shot.push(t);
        else if (x < X && z > F) areas.lounge.push(t);
        else areas.bench.push(t);
      }
    }
  for (const [key, vals] of Object.entries(areas))
    summary[key] = +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(4);
  for (const y of [0.18, 1.1, cfg.H - 0.35]) {
    const j = Math.floor(y / hy),
      arr = [];
    for (let k = 0; k < nz; k++)
      for (let i = 0; i < nx; i++) {
        const c = cell(i, j, k);
        arr.push(sim.solid[c] ? null : Math.round((samples[c] / n) * 10));
      }
    fields.push(arr);
  }
  if (
    !Object.values(summary).every(Number.isFinite) ||
    !Number.isFinite(metrics.bal.err) ||
    Math.abs(metrics.bal.err) > 3
  )
    throw Error(JSON.stringify(metrics));
  return {
    id,
    seconds,
    h,
    kw,
    nx,
    nz,
    ny,
    summary,
    fields,
    fans,
    bal: metrics.bal,
    elapsed: (Date.now() - start) / 1000,
  };
}
