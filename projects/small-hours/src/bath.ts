// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The bathroom floor as numbers. Somebody went to sleep with the tap running: the floor falls towards
// its drain, a towel lies on the drain, and what ran over the rim of the tub is a sea to a car this small.
// x runs from the living room to the window, z from the tub towards the basin. The sea lies at y = 0.
import {clamp, climb, fbm, mix, noise, smooth, trace, type Footing, type Matter, type Place, type Point, type Solid} from './place.ts';

export const HALF_X = 150, HALF_Z = 78;
/** The wall behind the tub. */
export const WALL = -84;
/** How deep the car lies in the water, with a cork on each side. */
export const DRAFT = .42;

export const tub = {x: -20, z: -52, hw: 75, hd: 31, belly: 10.5, rim: 56, feet: [[-70, -35], [30, -35], [-70, -69], [30, -69]] as readonly Point[]};
/** Where the water comes over the rim, and lands. */
export const fall = {x: 13, z: -18.4, hw: 21};
export const comb = {x: -96, z: 50, hw: 10, hd: 2.7, top: 1.7};
export const soap = {x: -89.6, z: 50, hw: 3.3, hd: 5, top: .92};
/** A folded towel, soaked, right on the drain. */
export const towel = {x: 13, z: 19, hw: 17, hd: 12.5, yaw: .22};
export const jar = {x: -139, z: 66, r: 6.4, yaw: -.62};
export const rock = {x: 94, z: -33, r: 9.6};
export const bomb = {x: 44, z: 27, r: 3.3};
/** A bank of foam that has drifted together. */
export const bank = {x: 71, z: 40, hw: 19, hd: 12};
export const shell = {x: 127, z: 32, r: 6.4};
export const candle = {x: 127.6, z: 31.6};
export const brush = {x: 136, z: 8, hw: 8.8, hd: .75, yaw: 1.15};
export const basin = {x: 34, z: 77, r: 9.5};
export const stool = {x: -22, z: 67, y: 41, legs: [[-35, 59], [-9, 59], [-35, 75], [-9, 75]] as readonly Point[]};
export const rolls = {x: 137, z: -62};

// The road -----------------------------------------------------------------

export const start = {x: -129, z: 50, yaw: 0};
export const goal = {x: 114, z: 10, r: 7};
export const route: readonly Point[] = [
  [-129, 50], [-118, 50], [-106, 50], [-95, 50], [-83, 50], [-72, 49], [-61, 44], [-53, 35], [-49, 22], [-49, 7], [-52, -9], [-52, -25], [-46, -39], [-34, -49], [-18, -53], [-3, -51], [8, -43], [13, -31], [14, -18],
  [13.5, -4], [13, 9], [14, 22], [20, 35], [31, 44], [45, 48], [59, 46], [71, 39.5], [80, 29], [83, 15], [79, 1], [73, -13], [70, -28], [73, -44], [84, -55], [98, -57], [110, -50], [115.5, -37], [116, -22], [115, -8], [114, 3], [114, 10],
];
/** Twelve sugar stars. Each of them lights a candle in a walnut shell. */
export const stars: readonly Point[] = [
  [-109, 50], [-73, 49.3], [-49.5, 21], [-52, -23], [-19, -53], [14, -11], [13.6, 21], [43, 47.6], [71, 39.5], [79, 1], [76, -48.5], [116, -26],
];
const road = trace(route);

// Floor and sea --------------------------------------------------------------

/** Distance from the waterline: into the sea, or negative up the beach. */
export function offshore(x: number, z: number) {
  const west = (x + 124) * .82 - (z - 20) * .57, east = (116 - x) * .95 - (z + 10) * .28, k = 16, h = clamp(.5 + .5 * (west - east) / k, 0, 1);
  return mix(west, east, h) - k * h * (1 - h);
}
const DEEP = 5.2, HIGH = 2.2, SLOPE = .055;
const tiles = (s: number) => s > 0 ? -DEEP * (1 - Math.exp(-s * SLOPE / DEEP)) : HIGH * (1 - Math.exp(s * SLOPE / HIGH));
/** Distance to the rim of the towel, positive inside. */
export function towelEdge(x: number, z: number) {
  const c = Math.cos(towel.yaw), s = Math.sin(towel.yaw), u = (x - towel.x) * c + (z - towel.z) * s, v = -(x - towel.x) * s + (z - towel.z) * c;
  return Math.min(towel.hw - Math.abs(u), towel.hd - Math.abs(v));
}
/** The towel rises just high enough for the wheels to touch it. */
const towelTop = (x: number, z: number) => { const e = towelEdge(x, z); return e < 0 ? -9 : mix(-.62, -.13, smooth(0, 7, e)) + .30 * (noise(x * .12 + 3, z * .09) - .5) * smooth(0, 4, e); };
export const bed = (x: number, z: number) => Math.max(tiles(offshore(x, z)), towelTop(x, z));
/** Bath salt out of the jar, coarse as shingle. */
export function salt(x: number, z: number) {
  const c = Math.cos(jar.yaw), s = Math.sin(jar.yaw), u = (x - jar.x - 8) * c + (z - jar.z + 4) * s, v = -(x - jar.x - 8) * s + (z - jar.z + 4) * c;
  const far = Math.hypot(u / (u > 0 ? 33 : 9), v / (11 + .22 * Math.max(0, u)));
  // Along the way the car goes it lies only thinly.
  const lane = .52 + .48 * smooth(1.6, 5.2, Math.abs(z - start.z + .6 * Math.sin(x * .3)));
  return clamp(1.35 * (1 - far) + .55 * (fbm(x * .16 + 5, z * .16, 3) - .5), 0, 1) * smooth(9, -3, offshore(x, z)) * lane * .95;
}

// What stands and what floats in it --------------------------------------------

const box = (x: number, z: number, hw: number, hd: number, yaw: number, top: number, matter: Matter, round = .3): Solid => ({kind: 'box', x, z, hw, hd, yaw, top, matter, round});
const disc = (x: number, z: number, r: number, top: number, matter: Matter): Solid => ({kind: 'disc', x, z, r, top, matter});
/** Things that give way when they are pushed, and drift back: how lightly they lie, and what they are. */
const adrift = (x: number, z: number, r: number, top: number, matter: Matter, light: number): Solid => ({...disc(x, z, r, top, matter), light});
export const ducks: readonly (readonly [x: number, z: number, size: number, yaw: number])[] = [[-33, 31, 1, 2.75], [-64, 28, .36, -.5], [-68, 19, .33, -.9], [-65, 9.5, .35, -1.2]];
export const sail = {x: 50, z: 4, yaw: .5};
export const papers: readonly (readonly [x: number, z: number, yaw: number])[] = [[-24, 12, .7], [57, -30, -.5], [62, 63, 2.6]];
/** Walnut shells with candles, one for each star. */
export const shells: readonly Point[] = [
  [-80, 37], [-79, 62], [-38, 15], [-66, -20], [-1, -30], [27, -6], [-2, 33], [30, 58], [88, 47], [64, 2], [63, -50], [103, -17],
];
/** Where the floating ones begin in the list of solids: ducks, the boat, paper boats, then shells. */
const floating: Solid[] = [
  ...ducks.map(([x, z, s]) => adrift(x, z, 5.7 * s, 10 * s, 'rubber', s === 1 ? .55 : .85)),
  adrift(sail.x, sail.z, 3.3, 12, 'board', .7), ...papers.map(([x, z]) => adrift(x, z, 2.4, 3, 'paper', .92)), ...shells.map(([x, z]) => adrift(x, z, 1.5, 2.2, 'cork', .9)),
];
const fixed: Solid[] = [
  {kind: 'ramp', x: comb.x, z: comb.z, hw: comb.hw, hd: comb.hd, yaw: 0, top: comb.top, matter: 'horn'},
  box(soap.x, soap.z, soap.hw, soap.hd, 0, soap.top, 'soap', 1.6),
  box(jar.x, jar.z, 8.5, jar.r, jar.yaw, jar.r * 2, 'glass', 1.5),
  ...tub.feet.map(([x, z]) => ({...disc(x, z, 3.1, tub.belly + 2, 'metal'), bare: true})), {...disc(46, -52, 1.7, 20, 'metal'), bare: true},
  disc(rock.x, rock.z, rock.r, 5, 'pumice'), disc(rock.x + 7.4, rock.z - 6.2, 5.6, 2.6, 'pumice'), disc(rock.x - 8.6, rock.z + 5.4, 3.6, 1.6, 'pumice'),
  disc(bomb.x, bomb.z, bomb.r, 2.4, 'biscuit'),
  disc(shell.x, shell.z, shell.r, 4, 'clay'), box(brush.x, brush.z, brush.hw, brush.hd, brush.yaw, 2.6, 'horn', .5),
  disc(basin.x, basin.z, basin.r, 60, 'clay'), ...stool.legs.map(([x, z]) => ({...disc(x, z, 1.7, stool.y, 'wood'), bare: true})),
  box(rolls.x, rolls.z, 10, 13, 0, 17, 'cloth', 3),
];
export const solids: Solid[] = [...fixed, ...floating];
export const afloatFrom = fixed.length;

export function ground(x: number, z: number, reach: number, out: Footing) {
  const y = bed(x, z), heap = salt(x, z);
  out.y = y + heap * .55; out.matter = heap > .06 ? 'salt' : 'clay';
  if (y < 0) { out.y = Math.max(y, -DRAFT); out.matter = 'sea'; }
  return climb(fixed, x, z, reach, out);
}
/** Foam in heaps, open along the way the car goes. */
export function foamHeap(x: number, z: number) {
  const l = 1 - ((x - bank.x) / bank.hw) ** 2 - ((z - bank.z) / bank.hd) ** 2;
  if (l <= 0) return 0;
  let near = 99;
  for (const [a, b] of road) near = Math.min(near, Math.hypot(a - x, b - z));
  return 6.2 * l ** .7 * (.35 + .9 * noise(x * .17 + 4, z * .17)) * smooth(2.7, 6.2, near);
}
/** For the sea: 1 where the wheels have lost the floor. */
export const wet = (x: number, z: number) => clamp(-bed(x, z) / DRAFT, 0, 1);

export const bath: Place = {
  name: 'bath', halfX: HALF_X, halfZ: HALF_Z, walls: ['clay', 'wood', 'clay', 'clay'],
  solids, stars, start, goal, road, ground, landmark: {x: rock.x, z: rock.z, r: rock.r + 6},
  depth: (matter, x, z) => matter === 'sea' ? wet(x, z) : matter === 'salt' ? salt(x, z) : 0,
};

// How the sea moves -------------------------------------------------------------

/** Long low waves: direction and number, speed, height and phase. The picture and the car both ask these. */
export const SWELL: readonly (readonly [kx: number, kz: number, w: number, high: number, phase: number])[] = [
  [.215, .095, 1.52, .120, 0], [.29, -.21, 1.90, .078, 1.7], [.10, .53, 2.32, .048, 4.1], [.70, .42, 2.85, .026, 2.6],
];
/** Height of the swell over still water. */
export function swell(x: number, z: number, time: number) {
  let y = 0;
  for (const [kx, kz, w, high, phase] of SWELL) y += high * Math.sin(kx * x + kz * z + w * time + phase);
  return y * smooth(.1, 2.4, -bed(x, z));
}
