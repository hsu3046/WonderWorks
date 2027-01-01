// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The living room floor as numbers: a rug with a deep pile that is a meadow to a car this small,
// a cat asleep on it that is a hill, and a tree with a railway round its foot.
// x runs from the kitchen door to the tree, z from the fireplace towards the sofa.
import {clamp, climb, dice, fbm, mix, noise, smooth, trace, type Footing, type Matter, type Place, type Point, type Solid} from './place.ts';

export const HALF_X = 150, HALF_Z = 78;
/** The wall with the fireplace. */
export const WALL = -80;

export const rug = {x: -2, z: 6, hw: 94, hd: 60, back: .16};
export const hearth = {x: -10, z: -73, hw: 46, hd: 9, top: 4.6, mouth: 27, arch: 40};
export const table = {x: -28, z: 43, hw: 37, hd: 26, y: 38, legs: [[-58, 24], [-58, 62], [2, 24], [2, 62]] as readonly Point[]};
export const wedge = {x: 23, z: 43, hw: 7.4, hd: 3.7, top: 2.5};
/** The cat, curled up with its face to the room and its back to the fire. */
export const cat = {x: 20, z: -25, head: {x: 10.4, z: -13.6, r: 5.2}, tail: {x: 30, z: -37}};
/** Where its tail lies across the lane, until somebody wants to pass. */
export const barrier = {x: 25, z: -51};
export const yarn = {x: -75, z: 35, r: 5.2};
export const tree = {x: 124, z: -25, rail: 18.6, fence: 23.2};
export const platform = {x: 113, z: 6.4, hw: 9.6, hd: 4.4, top: .44};
export const globe = {x: -113, z: 45};
export const baubles: readonly (readonly [x: number, z: number, r: number, color: number])[] = [
  [99, 33, 3.7, 0xb3261b], [106.5, 40, 3.0, 0xd9a24a], [97, -47, 3.4, 0x2f6272], [138, 52, 3.8, 0xc9c5bc],
];
export const gifts: readonly (readonly [x: number, z: number, hw: number, hd: number, h: number, yaw: number, paper: number, ribbon: number])[] = [
  [139, 27, 8.4, 6.6, 9.5, .16, 0x8c2a22, 0xe6cf9a], [121, 51, 6.2, 6.2, 12.5, -.28, 0x2c5561, 0xd9a24a], [139.5, -62, 7.2, 8.4, 14, .1, 0xd7c7a0, 0x8c2a22], [114, -64, 8.2, 5.6, 7, -.2, 0x3f5b3c, 0xe6cf9a],
];
/** Wooden building blocks: a tower, and some that were left where they fell. */
export const blocks: readonly (readonly [x: number, z: number, y: number, yaw: number, paint: number])[] = [
  [22, 54, 0, .12, 0], [26.6, 54.4, 0, -.06, 1], [24, 54.1, 4, .3, 2], [33.5, 51.5, 0, .7, 3], [40, 31, 0, .4, 1], [13, 33.6, 0, -.5, 2], [36.6, 28.4, 0, 1.1, 0],
];
export const BLOCK = 4;

// The road -----------------------------------------------------------------

export const start = {x: -128, z: 9, yaw: 0};
export const goal = {x: 113, z: 6.4, r: 7};
export const route: readonly Point[] = [
  [-128, 9], [-116, 8.5], [-104, 8], [-93, 6], [-82, 1.5], [-71, -7], [-59, -11.5], [-47, -9], [-40.5, 0], [-41, 12], [-45, 24], [-44, 36], [-35, 44], [-20, 45], [-6, 43.5], [6, 43], [18, 43], [31, 43], [43, 42],
  [56, 37], [64.5, 26], [67.5, 11], [67, -6], [64, -23], [58, -38], [48, -48], [36, -51], [22, -51.5], [6, -50.5], [-8, -46], [-17, -36], [-19.5, -23], [-14, -10], [-3, -2.5], [10, .5], [26, 2], [42, 3], [58, 5], [74, 6], [90, 6.5], [101, 6.6], [108, 6.5], [113, 6.4],
];
/** Twelve sugar stars again. Each of them wakes one string of lights on the tree. */
export const stars: readonly Point[] = [
  [-108, 8.2], [-82, 1.5], [-59, -11.5], [-41, 12], [-28, 45], [-3, 43.2], [46, 41.4], [67.5, 9], [57, -39.5], [5, -50.5], [-15.5, -12.5], [82, 6.3],
];
const road = trace(route);

// The rug ------------------------------------------------------------------

/** How far a spot is from the middle of the lane that is cut into the pile, looked up in a grid of one centimetre. */
let lanes: Float32Array | undefined;
const GW = rug.hw * 2 + 3, GH = rug.hd * 2 + 3;
function lane(x: number, z: number) {
  if (!lanes) {
    lanes = new Float32Array(GW * GH);
    const cut = road.filter(([a, b]) => Math.abs(a - rug.x) < rug.hw + 6 && Math.abs(b - rug.z) < rug.hd + 6);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const u = i - 1 + rug.x - rug.hw, v = j - 1 + rug.z - rug.hd;
      let best = 1e6;
      for (const [a, b] of cut) {
        const d = (a - u) ** 2 + (b - v) ** 2;
        if (d < best) best = d;
      }
      lanes[j * GW + i] = Math.sqrt(best);
    }
  }
  const u = clamp(x - rug.x + rug.hw + 1, 0, GW - 1.001), v = clamp(z - rug.z + rug.hd + 1, 0, GH - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * GW + i;
  return mix(mix(lanes[k]!, lanes[k + 1]!, f), mix(lanes[k + GW]!, lanes[k + GW + 1]!, f), g);
}
/** In some places the lane has been cut wide, in others the meadow has closed over it. */
export function laneAt(x: number, z: number) {
  const open = smooth(.40, .54, fbm(x * .031 + 9.3, z * .031 + 2.2, 2));
  return 1 - smooth(2.7 * open + .2, 2.7 * open + 1.9, lane(x, z) + 1.1 * (noise(x * .35, z * .35) - .5));
}
export interface Flower { x: number; z: number; r: number; kind: 0 | 1 | 2 | 3; turn: number }
/** Flowers knotted into the rug, thick beside the lane and by the cat. */
export const flowers: readonly Flower[] = (() => {
  const random = dice(52), list: Flower[] = [];
  for (let tries = 0; list.length < 132 && tries < 9000; tries++) {
    const x = rug.x + (random() * 2 - 1) * (rug.hw - 11), z = rug.z + (random() * 2 - 1) * (rug.hd - 11), r = 1.9 + 1.7 * random() ** 1.6, d = lane(x, z);
    const drift = fbm(x * .045 + 30, z * .045, 2);
    if (d < r + 2.2 || random() > smooth(.42, .62, drift) + .75 * Math.exp(-Math.max(0, d - 4) / 5)) continue;
    if (Math.hypot(x - cat.x, z - cat.z) < 17 || list.some(f => Math.hypot(f.x - x, f.z - z) < f.r + r + .5)) continue;
    const kind = Math.floor(clamp(noise(x * .04 + 70, z * .04) * 5.4 - .9 + random() * .9, 0, 3.99)) as Flower['kind'];
    list.push({x, z, r, kind, turn: random() * 6.283});
  }
  return list;
})();
/** Distance to the rim of the rug, positive inside. */
export const rugEdge = (x: number, z: number) => Math.min(rug.hw - Math.abs(x - rug.x), rug.hd - Math.abs(z - rug.z));
/** Height of the standing pile. The pattern is sculpted: lanes are shorn, flowers stand above the grass. */
export function pile(x: number, z: number) {
  const edge = rugEdge(x, z);
  if (edge < 0) return 0;
  const tall = 1.02 + .62 * fbm(x * .07 + 2, z * .07 + 8, 3) + .30 * smooth(.55, .8, noise(x * .16 + 40, z * .16));
  const shorn = Math.max(laneAt(x, z), 1 - smooth(4.6, 6.2, edge) + .55 * smooth(2.8, 2.0, edge));
  return mix(tall, .46, clamp(shorn, 0, 1)) * smooth(-.1, .5, edge);
}

// What stands on the floor ---------------------------------------------------

const box = (x: number, z: number, hw: number, hd: number, yaw: number, top: number, matter: Matter, round = .3): Solid => ({kind: 'box', x, z, hw, hd, yaw, top, matter, round});
const disc = (x: number, z: number, r: number, top: number, matter: Matter): Solid => ({kind: 'disc', x, z, r, top, matter});
export const solids: Solid[] = [
  box(hearth.x, hearth.z, hearth.hw, hearth.hd, 0, hearth.top, 'clay', .8),
  disc(54, -68, 8.6, 17, 'wood'), disc(-72, -70, 5.4, 26, 'metal'),
  ...table.legs.map(([x, z]) => ({...disc(x, z, 2.3, table.y, 'wood'), bare: true})),
  disc(cat.x + 1.6, cat.z - .4, 15.2, 12.5, 'fur'), disc(cat.head.x, cat.head.z, cat.head.r + .5, 9, 'fur'), disc(cat.x + 9, cat.z + 7, 9.6, 10, 'fur'),
  disc(yarn.x, yarn.z, yarn.r - .4, yarn.r * 2, 'cloth'),
  {kind: 'ramp', x: wedge.x, z: wedge.z, hw: wedge.hw, hd: wedge.hd, yaw: 0, top: wedge.top, matter: 'board'},
  ...blocks.filter(b => !b[2]).map(([x, z, , yaw]) => box(x, z, BLOCK / 2, BLOCK / 2, yaw, x > 20 && x < 28 ? BLOCK * 2 : BLOCK, 'board', .3)),
  box(globe.x, globe.z, 10.6, 8, .3, 3.4, 'paper', .3),
  disc(tree.x, tree.z, tree.fence + .4, 3, 'wood'),
  box(platform.x, platform.z, platform.hw, platform.hd, 0, platform.top, 'board', .3),
  ...baubles.map(([x, z, r]) => disc(x, z, r * .92, r * 2, 'glass')),
  ...gifts.map(([x, z, hw, hd, h, yaw]) => box(x, z, hw, hd, yaw, h, 'paper', .2)),
];

/** Pressed under a wheel, a deep pile still holds it up a little. */
const seat = (x: number, z: number) => rug.back * smooth(-.4, .4, rugEdge(x, z)) + .16 * pile(x, z);
export function ground(x: number, z: number, reach: number, out: Footing) {
  out.y = 0; out.matter = 'wood';
  if (rugEdge(x, z) > -.4) { out.y = seat(x, z); out.matter = 'pile'; }
  return climb(solids, x, z, reach, out);
}
/** 0 in the shorn lane, 1 where the meadow is deep. */
export const deep = (x: number, z: number) => clamp((pile(x, z) - .46) / .95, 0, 1);

export const living: Place = {
  name: 'living', halfX: HALF_X, halfZ: HALF_Z, walls: ['wood', 'wood', 'cloth', 'wood'],
  solids, stars, start, goal, road, ground,
  depth: (matter, x, z) => matter === 'pile' ? deep(x, z) : 0,
};
