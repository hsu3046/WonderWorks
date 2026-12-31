// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The hand. The modelled one was a mitten with short thick fingers, so this one is made from what is inside a hand: bones
// of real proportions, each with its flesh around it, melted together where skin runs from one to the next.
// Drawn as the left hand in millimetres: x runs from the wrist to the fingertips, y towards the thumb, z out of the palm.
import {BufferAttribute, BufferGeometry, Color, Vector3} from 'three';
import {clamp, mix, smooth} from './signal.ts';

/** Metres for a millimetre of the drawing, in which the hand is 180 long. Hers is a little shorter than her face is high. */
export const SCALE = .00079;
type P = readonly [number, number, number];
export const names = ['thumb', 'index', 'middle', 'ring', 'little'] as const;
/** Where each digit starts, the way it points, the lengths of its three bones, and its thickness at the start, at both joints and at the tip. */
const plan: Record<(typeof names)[number], {from: P; way: P; long: P; thick: readonly [number, number, number, number]}> = {
  thumb: {from: [15, 15, 9], way: [.74, .58, .34], long: [43, 31, 25], thick: [12.5, 9.1, 8.1, 5.7]},
  index: {from: [87, 23, 0], way: [1, .06, 0], long: [37, 21.5, 19], thick: [8, 6.5, 5.6, 4.6]},
  middle: {from: [90, 4, -2], way: [1, .008, 0], long: [40, 24, 20], thick: [8.1, 6.6, 5.7, 4.7]},
  ring: {from: [85, -14, -1], way: [1, -.055, 0], long: [37.5, 23, 19.5], thick: [7.6, 6.2, 5.4, 4.5]},
  little: {from: [76, -30.5, 2], way: [1, -.15, .01], long: [30, 18, 17], thick: [6.6, 5.4, 4.7, 3.9]},
};
const at = (p: P, q: Vector3, k: number): Vector3 => new Vector3(...p).addScaledVector(q, k);
/** The joints of a digit and its tip. The thumb turns a little towards the others at each joint. */
export const chains = names.map(name => {
  const {from, way, long, thick} = plan[name], along = new Vector3(...way).normalize(), points = [new Vector3(...from)];
  long.forEach((l, k) => { const w = along.clone(); if (name === 'thumb') w.add(new Vector3(.22 * k, -.17 * k, -.09 * k)).normalize(); points.push(at(points.at(-1)!.toArray() as unknown as P, w, l)); });
  return {name, points, thick};
});

/** Joins two shapes and rounds the crease between them over about `k` millimetres. */
const melt = (a: number, b: number, k: number): number => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };
const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
/** Distance to a bone that is thicker at one end than at the other. All of this runs a few hundred thousand times, so everything is worked out beforehand. */
type Shape = (x: number, y: number, z: number) => number;
function bone(a: Vector3, b: Vector3, ra: number, rb: number): Shape {
  const {x: ax, y: ay, z: az} = a, bx = b.x - ax, by = b.y - ay, bz = b.z - az, l = 1 / (bx * bx + by * by + bz * bz), grow = rb - ra;
  return (x, y, z) => { const px = x - ax, py = y - ay, pz = z - az, h = (px * bx + py * by + pz * bz) * l, k = h < 0 ? 0 : h > 1 ? 1 : h, dx = px - bx * k, dy = py - by * k, dz = pz - bz * k; return Math.sqrt(dx * dx + dy * dy + dz * dz) - ra - grow * k; };
}
const ball = ({x: a, y: b, z: c}: Vector3, r: number): Shape => (x, y, z) => { const dx = x - a, dy = y - b, dz = z - c; return Math.sqrt(dx * dx + dy * dy + dz * dz) - r; };
const lump = ([a, b, c]: P, [rx, ry, rz]: P): Shape => (x, y, z) => {
  const X = (x - a) / rx, Y = (y - b) / ry, Z = (z - c) / rz, k = Math.sqrt(X * X + Y * Y + Z * Z), m = Math.sqrt((X / rx) ** 2 + (Y / ry) ** 2 + (Z / rz) ** 2); return m < 1e-9 ? -Math.min(rx, ry, rz) : k * (k - 1) / m;
};

const digits = chains.map(({points: [a, b, c, d], thick: [ra, rb, rc, rd]}, i): Shape => {
  // Bones of the same thickness at a joint meet without a seam. Anything added there would show as a ring around the finger. Only the thumb has a bend to round off.
  // The bulge of a fingertip lies on the side of the palm; the side of the nail is flat.
  const first = bone(a!, b!, ra, rb), second = bone(b!, c!, rb, rc), third = bone(c!, d!, rc, rd), pad = ball(c!.clone().lerp(d!, .66).add(i ? V(0, 0, 1.2) : V(-.3, -.5, 1)), rd * 1.02);
  // Far away one look at a ball around the whole digit is enough.
  const middle = a!.clone().add(d!).multiplyScalar(.5), reach = a!.distanceTo(d!) / 2 + ra + 4, round = ball(middle, reach);
  return (x, y, z) => { const far = round(x, y, z); if (far > 16) return far; return melt(i ? Math.min(first(x, y, z), second(x, y, z), third(x, y, z)) : melt(melt(first(x, y, z), second(x, y, z), 1.5), third(x, y, z), 1.5), pad(x, y, z), 2); };
});
const knuckles = chains.slice(1).map(({points: [p]}) => p!);
const inPalm: [Shape, number][] = [
  // Bones from the wrist to each knuckle, and the outer edge of the hand.
  ...knuckles.map((p, i): [Shape, number] => [bone(V(6, [9, 3, -4, -9][i]!, 0), V(p.x - 3, p.y, p.z + 1.6), [11.5, 12.5, 12.5, 11][i]!, [9.9, 10.1, 9.7, 8.9][i]!), 14]),
  [lump([40, -21, 6], [36, 12, 11]), 14],
  // Flesh from knuckle to knuckle. Without it every one of them would stand alone. A second row in front of them slopes down to the fingers.
  ...[[-7, 1.9, 9.6], [5, 1.5, 8.5]].flatMap(([ahead, z, r]) => knuckles.slice(1).map((p, i): [Shape, number] => { const q = knuckles[i]!; return [bone(V(q.x + ahead!, q.y, q.z + z!), V(p.x + ahead!, p.y, p.z + z!), r! - i * .4, r! - .4 - i * .4), 9]; })),
];
/** The skin between the fingers, which part a good way in front of the knuckles. */
const webs = knuckles.slice(1).map((p, i) => { const q = knuckles[i]!; return bone(V(q.x + 13, q.y, q.z + .8), V(p.x + 13, p.y, p.z + .8), 6.7, 6.2); });
const hollow = lump([60, 3, 27], [34, 19, 15]), thenar = lump([33, 21, 12], [29, 14, 11.5]);
/** Distance to the skin. Negative inside. */
export function skin(x: number, y: number, z: number): number {
  // The wrist is wider than it is thick, and slimmer than the arm behind it.
  const h = clamp((x + 70) / 80, 0, 1), dx = x < -70 ? x + 70 : x > 10 ? x - 10 : 0, wy = y * .79, wz = z * 1.12; let s = Math.sqrt(dx * dx + wy * wy + wz * wz) - mix(20.5, 17.4, smooth(h * 1.05));
  for (const [part, k] of inPalm) s = melt(s, part(x, y, z), k);
  s = -melt(-s, hollow(x, y, z), 12);
  let fingers = digits[1]!(x, y, z); for (let i = 2; i < 5; i++) fingers = melt(fingers, digits[i]!(x, y, z), 1.6);
  for (const web of webs) fingers = melt(fingers, web(x, y, z), 7);
  s = melt(s, fingers, 9);
  // The ball of the thumb, and the skin that spans from the thumb to the first finger.
  s = melt(s, melt(digits[0]!(x, y, z), thenar(x, y, z), 12), 17);
  return s;
}

const CELL = 2.5, LOW = V(-62, -52, -32), SIZE = [107, 58, 32] as const;
export interface Drawn {geometry: BufferGeometry; joint: Uint8Array; weight: Float32Array}
/** The skin as a net of points, one for every cell that it passes through. */
function net(): {points: Vector3[]; index: number[]} {
  const [nx, ny, nz] = SIZE, field = new Float32Array(nx * ny * nz).fill(99), id = (i: number, j: number, k: number): number => i + nx * (j + ny * k), STEP = 4;
  // Most of the box is empty: look at every block once and only fill the ones near the skin.
  for (let k = 0; k < nz; k += STEP) for (let j = 0; j < ny; j += STEP) for (let i = 0; i < nx; i += STEP) {
    const m = (STEP - 1) / 2, middle = skin(LOW.x + (i + m) * CELL, LOW.y + (j + m) * CELL, LOW.z + (k + m) * CELL), whole = Math.abs(middle) > CELL * STEP * 1.5;
    for (let c = k; c < Math.min(nz, k + STEP); c++) for (let b = j; b < Math.min(ny, j + STEP); b++) for (let a = i; a < Math.min(nx, i + STEP); a++) field[id(a, b, c)] = whole ? middle : skin(LOW.x + a * CELL, LOW.y + b * CELL, LOW.z + c * CELL);
  }
  const points: Vector3[] = [], cell = new Int32Array(field.length).fill(-1), index: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0;
    for (let e = 0; e < 12; e++) {
      const axis = e >> 2, u = e & 1, v = e >> 1 & 1, a = axis === 0 ? [0, u, v] : axis === 1 ? [u, 0, v] : [u, v, 0], b = [...a]; b[axis] = 1;
      const fa = field[id(i + a[0]!, j + a[1]!, k + a[2]!)]!, fb = field[id(i + b[0]!, j + b[1]!, k + b[2]!)]!; if (fa < 0 === fb < 0) continue;
      const t = fa / (fa - fb); sx += a[0]! + (axis === 0 ? t : 0); sy += a[1]! + (axis === 1 ? t : 0); sz += a[2]! + (axis === 2 ? t : 0); n++;
    }
    if (n) { cell[id(i, j, k)] = points.length; points.push(V(LOW.x + (i + sx / n) * CELL, LOW.y + (j + sy / n) * CELL, LOW.z + (k + sz / n) * CELL)); }
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const inside = field[id(i, j, k)]! < 0;
    ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as const).forEach(([a, b, c], axis) => {
      if (inside === field[id(i + a, j + b, k + c)]! < 0) return;
      const q = ([[0, 0], [1, 0], [1, 1], [0, 1]] as const).map(([u, v]) => cell[axis === 0 ? id(i, j - u, k - v) : axis === 1 ? id(i - v, j, k - u) : id(i - u, j - v, k)]!) as [number, number, number, number];
      if (inside) index.push(q[0], q[1], q[2], q[0], q[2], q[3]); else index.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    });
  }
  return {points, index};
}
/** The way out of the skin, from four looks around a point. */
const slope = ({x, y, z}: Vector3, to: Vector3): Vector3 => {
  const h = .35, a = skin(x + h, y - h, z - h), b = skin(x - h, y - h, z + h), c = skin(x - h, y + h, z - h), d = skin(x + h, y + h, z + h);
  return to.set(a - b - c + d, -a - b + c + d, -a + b - c + d).normalize();
};

/** Bone 0 is the forearm, bone 1 the hand, then three for every digit. */
export const BONES = 2 + names.length * 3;
/** How much each bone holds a point of the skin. */
function hold(p: Vector3): Float64Array {
  const w = new Float64Array(BONES), near = digits.map(d => d(p.x, p.y, p.z)), least = Math.min(...near.slice(1));
  let left = 1;
  chains.forEach(({points}, i) => {
    const along = (k: number): number => { const a = points[k]!, b = points[k + 1]!, d = b.clone().sub(a); return p.clone().sub(a).dot(d) / d.length(); };
    // Neighbours share the skin between them. The ball of the thumb gives way slowly.
    const own = i ? smooth((along(0) + 21) / 42) * smooth(1 - (near[i]! - least) / 5) * smooth(1 - (near[i]! - 5) / 7) : smooth((along(0) - 4) / 30) * smooth(1 - near[0]! / 11), second = smooth((along(1) + 12) / 24), third = smooth((along(2) + 9) / 18);
    w[2 + i * 3] = own * (1 - second); w[3 + i * 3] = own * second * (1 - third); w[4 + i * 3] = own * second * third; left -= own;
  });
  const sum = w.reduce((a, b) => a + b); if (left < 0) { for (let k = 0; k < BONES; k++) w[k] = w[k]! / sum; left = 0; }
  const arm = 1 - smooth((p.x + 16) / 26); w[0] = left * arm; w[1] = left * (1 - arm); return w;
}
function pack(points: Vector3[], normals: Vector3[], colours: Color[], index: number[], holds: Float64Array[]): Drawn {
  const geometry = new BufferGeometry(), n = points.length, joint = new Uint8Array(n * 4), weight = new Float32Array(n * 4), flat = (list: Vector3[], scale: number): BufferAttribute => { const a = new Float32Array(n * 3); list.forEach((p, i) => { a[i * 3] = p.x * scale; a[i * 3 + 1] = p.y * scale; a[i * 3 + 2] = p.z * scale; }); return new BufferAttribute(a, 3); };
  geometry.setAttribute('position', flat(points, SCALE)); geometry.setAttribute('normal', flat(normals, 1));
  const colour = new Float32Array(n * 3); colours.forEach((c, i) => c.toArray(colour, i * 3)); geometry.setAttribute('color', new BufferAttribute(colour, 3)); geometry.setIndex(index);
  holds.forEach((w, i) => {
    const best = [...w].map((k, b) => [k, b] as const).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = best.reduce((a, [k]) => a + k, 0); best.forEach(([k, b], s) => { joint[i * 4 + s] = b; weight[i * 4 + s] = k / sum; });
  });
  return {geometry, joint, weight};
}

/** Skin of the left hand, in metres from the wrist. */
export function makeSkin(): Drawn {
  const {points, index} = net(), normals = points.map(() => new Vector3());
  points.forEach((p, i) => { p.addScaledVector(slope(p, normals[i]!), -skin(p.x, p.y, p.z)); slope(p, normals[i]!); });
  const tone = new Color(0xa8705a), pale = new Color(0xb98570), warm = new Color(0xa85f4c), colours = points.map((p, i) => {
    const c = tone.clone().lerp(pale, .7 * smooth((normals[i]!.z - .1) / .7));
    // Blood shows a little at the joints and more in the tips.
    let red = 0; chains.forEach(({points: q}, k) => { red = Math.max(red, .2 * smooth(1 - p.distanceTo(q[1]!) / 14), .16 * smooth(1 - p.distanceTo(q[2]!) / 12), .75 * smooth(1 - p.distanceTo(q[3]!) / 13), k ? .14 * smooth(1 - p.distanceTo(q[0]!) / 18) : 0); });
    return c.lerp(warm, red);
  });
  return pack(points, normals, colours, index, points.map(hold));
}
/** Five nails, round and varnished in the colour of the shoes. Those of the fingers reach a little over the tips, that of the thumb is short. */
export function makeNails(): Drawn {
  const ACROSS = 10, ALONG = 14, points: Vector3[] = [], normals: Vector3[] = [], index: number[] = [], holds: Float64Array[] = [];
  chains.forEach(({points: q, thick}, i) => {
    const from = q[2]!, tip = q[3]!, way = tip.clone().sub(from), long = way.length(); way.normalize();
    // The nail looks away from the palm. That of the thumb is turned towards the side.
    const back = (i ? V(0, 0, -1) : V(-.35, .52, -.78)); back.addScaledVector(way, -back.dot(way)).normalize(); const side = way.clone().cross(back), r = mix(thick[2], thick[3], .7), free = i ? 3 : .2, start = points.length;
    // The nail lies on the skin of the last joint and goes straight on from there.
    const height = (x: number, y: number): number => { let low = 0, high = 14; for (let k = 0; k < 14; k++) { const h = (low + high) / 2, p = from.clone().addScaledVector(way, x).addScaledVector(side, y).addScaledVector(back, h); if (skin(p.x, p.y, p.z) < 0) low = h; else high = h; } return low; };
    const grid: Vector3[] = [], last = long * .86;
    for (let a = 0; a <= ALONG; a++) for (let c = 0; c <= ACROSS; c++) {
      const u = c / ACROSS * 2 - 1, end = long + thick[3] * .72 + free, first = long * (i ? .46 : .58) + 2.2 * u * u, k = a / ALONG, x = mix(first, end - 5.2 * u * u * (i ? 1 : .8), k), beyond = clamp((x - long) / (end - long), 0, 1);
      const y = u * r * .84 * mix(1, .84, beyond * beyond), on = Math.min(x, last), fall = height(last, y) - height(last - 3, y);
      grid.push(new Vector3(x, y, height(on, y) + .42 * smooth(k * 6 + .25) + (x - on) * clamp(fall / 3, -.16, 0)));
    }
    const at = (a: number, c: number): Vector3 => { const {x, y, z} = grid[clamp(a, 0, ALONG) * (ACROSS + 1) + clamp(c, 0, ACROSS)]!; return from.clone().addScaledVector(way, x).addScaledVector(side, y).addScaledVector(back, z); };
    for (const under of [0, 1]) for (let a = 0; a <= ALONG; a++) for (let c = 0; c <= ACROSS; c++) {
      const n = at(a + 1, c).sub(at(a - 1, c)).cross(at(a, c + 1).sub(at(a, c - 1))).normalize(); if (n.dot(back) < 0) n.negate();
      points.push(at(a, c).addScaledVector(back, -.5 * under)); normals.push(n.multiplyScalar(under ? -1 : 1)); const w = new Float64Array(BONES); w[4 + i * 3] = 1; holds.push(w);
    }
    const n = (ALONG + 1) * (ACROSS + 1), of = (under: number, a: number, c: number): number => start + under * n + a * (ACROSS + 1) + c;
    for (let a = 1; a <= ALONG; a++) for (let c = 1; c <= ACROSS; c++) for (const under of [0, 1]) { const [p, s, t, v] = [of(under, a - 1, c - 1), of(under, a - 1, c), of(under, a, c - 1), of(under, a, c)]; if (under) index.push(p, t, s, s, t, v); else index.push(p, s, t, s, v, t); }
    // Close the free edge.
    for (let c = 1; c <= ACROSS; c++) { const [p, s, t, v] = [of(0, ALONG, c - 1), of(0, ALONG, c), of(1, ALONG, c - 1), of(1, ALONG, c)]; index.push(p, s, t, s, v, t); }
  });
  return pack(points, normals, points.map(() => new Color(0xffffff)), index, holds);
}
