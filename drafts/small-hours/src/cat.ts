// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A cat asleep before the fire. Its body is a sum of rounded forms, turned into one skin, and forty
// thousand locks of fur lie on that skin in the directions in which a cat licks them.
import * as T from 'three';
import {noiseGlsl, patch} from './glsl';
import {tube} from './kit';
import {cat} from './living';
import {clamp, dice, fbm, mix, noise, smooth} from './place';

type V = [number, number, number];
const TAU = Math.PI * 2;
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// The forms, in the cat's own place: x to its hips, y up, z towards the room. ---------------------

/** The spine runs in an arc from the hips round the back to the shoulders. */
const spine = Array.from({length: 11}, (_, i) => {
  const t = i / 10, a = mix(-.38, 3.55, t);
  return {p: [9.2 * Math.cos(a) + .4, mix(6.0, 5.6, t) + .9 * Math.sin(Math.PI * t), -7.4 * Math.sin(a) - .6] as V, r: 5.9 + 1.5 * Math.sin(Math.PI * clamp(t * 1.12, 0, 1)) - 1.1 * t, a};
});
/** The head and the three directions of the face: out of it, to its left as we see it, and up. */
const head: V = [-8.4, 5.7, 9.4], out = unit([-.20, -.20, 1]), side = unit(cross([.16, 1, .12], out)), up = cross(out, side);
const face = (o: number, s: number, u: number): V => add(add(add(head, out, o), side, s), up, u);

const round = (p: V, c: V, r: number) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r;
const egg = (p: V, c: V, r: V) => { const q: V = [(p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]], k = Math.hypot(...q), g = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]); return k < 1e-6 ? -Math.min(...r) : k * (k - 1) / g; };
function limb(p: V, a: V, b: V, ra: number, rb: number) { const ab = sub(b, a), h = clamp(dot(sub(p, a), ab) / dot(ab, ab), 0, 1); return round(p, add(a, ab, h), mix(ra, rb, h)); }
const melt = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * h * k / 6; };
const crown = face(-.3, 0, .5);
function skull(p: V) {
  const q = sub(p, crown), v: V = [dot(q, out), dot(q, side), dot(q, up)];
  let d = egg(v, [0, 0, 0], [4.1, 4.5, 3.9]);
  for (const s of [-1, 1]) d = melt(d, round(v, [1.9, s * 2.0, -1.7], 2.15), 1.6);
  for (const s of [-1, 1]) d = melt(d, round(v, [3.75, s * .82, -1.55], 1.05), .9);
  d = melt(d, egg(v, [3.5, 0, -.35], [1.25, .95, 1.15]), 1.1);
  return melt(d, round(v, [3.0, 0, -2.55], .95), .9);
}
export function skin(p: V) {
  let d = 1e3;
  for (let i = 0; i < 10; i++) d = melt(d, limb(p, spine[i]!.p, spine[i + 1]!.p, spine[i]!.r, spine[i + 1]!.r), 1.4);
  d = melt(d, egg(p, [0, 3.6, .8], [9.5, 4.6, 7.2]), 3);
  // Thigh, hind foot, and both forelegs folded under the chin.
  d = melt(d, egg(p, [8.8, 5.6, 4.4], [6.0, 5.6, 5.2]), 2.2);
  d = melt(d, limb(p, [8.6, 1.9, 9.0], [1.0, 1.55, 11.2], 2.0, 1.55), 1.6);
  d = melt(d, round(p, [.4, 1.6, 11.4], 1.8), .8);
  d = melt(d, limb(p, [-12.4, 3.4, 4.2], [-11.0, 1.8, 11.4], 2.5, 1.7), 1.8);
  d = melt(d, round(p, [-10.4, 1.7, 12.4], 1.85), .7);
  d = melt(d, limb(p, [-9.4, 2.4, 6.0], [-5.6, 1.7, 12.6], 2.2, 1.6), 1.4);
  d = melt(d, round(p, [-5.2, 1.65, 13.0], 1.8), .7);
  // Neck and head.
  d = melt(d, limb(p, spine[10]!.p, face(-3, 0, -.6), 4.8, 3.6), 2);
  d = melt(d, skull(p), 1.5);
  // It lies on the floor, and spreads a little there.
  return Math.max(d, -p[1] + .02);
}
function slope(p: V, e = .06): V {
  return unit([skin([p[0] + e, p[1], p[2]]) - skin([p[0] - e, p[1], p[2]]), skin([p[0], p[1] + e, p[2]]) - skin([p[0], p[1] - e, p[2]]), skin([p[0], p[1], p[2] + e]) - skin([p[0], p[1], p[2] - e])]);
}
/** The point of the skin that is met when one goes from `p` along `way`. */
function meet(p: V, way: V): V { let q = p; for (let i = 0; i < 60; i++) { const d = skin(q); if (d < .004) break; q = add(q, way, d * .9); } return q; }

/** One closed surface through a field: a vertex in every cell that it crosses. */
function sheet(cell: number) {
  const lo: V = [-17, -.6, -17], n: V = [Math.ceil(34 / cell), Math.ceil(17 / cell), Math.ceil(34 / cell)], w = n[0] + 1, h = n[1] + 1;
  const at = (i: number, j: number, k: number) => (k * h + j) * w + i, field = new Float32Array(w * h * (n[2] + 1));
  for (let k = 0; k <= n[2]; k++) for (let j = 0; j <= n[1]; j++) for (let i = 0; i <= n[0]; i++) field[at(i, j, k)] = skin([lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell]);
  const points: V[] = [], which = new Int32Array(field.length).fill(-1), index: number[] = [];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    let sum: V = [0, 0, 0], count = 0;
    const v = (c: number) => field[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]!;
    for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) {
      if (c & bit) continue;
      const a = v(c), b = v(c | bit);
      if (a < 0 === b < 0) continue;
      const t = a / (a - b);
      sum = add(sum, [(c & 1) + (bit === 1 ? t : 0), (c >> 1 & 1) + (bit === 2 ? t : 0), (c >> 2) + (bit === 4 ? t : 0)]); count++;
    }
    if (!count) continue;
    which[at(i, j, k)] = points.length;
    points.push([lo[0] + (i + sum[0] / count) * cell, lo[1] + (j + sum[1] / count) * cell, lo[2] + (k + sum[2] / count) * cell]);
  }
  for (let k = 1; k < n[2]; k++) for (let j = 1; j < n[1]; j++) for (let i = 1; i < n[0]; i++) {
    const here = field[at(i, j, k)]! < 0;
    for (const [di, dj, dk, u, v] of [[1, 0, 0, [0, 1, 0], [0, 0, 1]], [0, 1, 0, [0, 0, 1], [1, 0, 0]], [0, 0, 1, [1, 0, 0], [0, 1, 0]]] as const) {
      if (here === field[at(i + di, j + dj, k + dk)]! < 0) continue;
      const q = (a: number, b: number) => which[at(i - u[0] * a - v[0] * b, j - u[1] * a - v[1] * b, k - u[2] * a - v[2] * b)]!;
      const a = q(1, 1), b = q(0, 1), c = q(0, 0), d = q(1, 0);
      if (Math.min(a, b, c, d) < 0) continue;
      if (here) index.push(a, b, c, a, c, d); else index.push(a, c, b, a, d, c);
    }
  }
  const normals = points.map((p, i) => { let q = p; for (let s = 0; s < 2; s++) q = add(q, slope(q), -skin(q)); points[i] = q; return slope(q); });
  return {points, normals, index};
}

// The coat -------------------------------------------------------------------------------------

const ginger = new T.Color(0xb27a45), dark = new T.Color(0x5e351b), pale = new T.Color(0xefe2cc), light = new T.Color(0xd2a066), tint = new T.Color();
/** Where on the arc of the spine a point lies, from the hips (0) to the shoulders (1), and how far it is from the spine. */
function along(p: V) {
  let best = 1e9, t = 0;
  for (let i = 0; i < 10; i++) {
    const a = spine[i]!.p, ab = sub(spine[i + 1]!.p, a), h = clamp(dot(sub(p, a), ab) / dot(ab, ab), 0, 1), d = Math.hypot(...sub(p, add(a, ab, h)));
    if (d < best) { best = d; t = (i + h) / 10; }
  }
  return t;
}
function coat(p: V, n: V) {
  const q = sub(p, crown), f: V = [dot(q, out), dot(q, side), dot(q, up)], inHead = smooth(5.6, 4.4, Math.hypot(...q)), t = along(p);
  const wander = (fbm(p[0] * .22 + 5, p[2] * .22 + p[1] * .2, 3) - .5) * .9;
  // Stripes hang down from the spine.
  const wave = Math.sin(t * 46 + wander * 4 + .5 * Math.sin(p[1] * .5)), stripe = smooth(.05, .75, wave) * smooth(1.4, 5.4, p[1]);
  tint.copy(ginger).lerp(light, .55 * noise(p[0] * .5, p[2] * .5 + p[1])).lerp(dark, stripe * .82 * (1 - inHead));
  // The ridge of the back is darkest.
  tint.lerp(dark, .35 * smooth(.80, .97, n[1]) * smooth(9.5, 11.5, p[1]) * (1 - inHead));
  // Belly, chest and paws are pale.
  let white = smooth(3.6, 1.5, p[1]) * (1 - inHead) * smooth(-6, 3, p[2]);
  white = Math.max(white, smooth(10.2, 11.6, p[2]) * smooth(3.8, 3.1, p[1]) * (1 - inHead));
  if (inHead > 0) {
    // An M on the brow, lines back from the eyes, and a white muzzle.
    const brow = smooth(.6, 1.8, f[2]) * Math.max(...[-2.1, -.72, .72, 2.1].map(s => smooth(.34, .10, Math.abs(f[1] - s * (1 + .13 * (f[2] - 1))))));
    const cheek = smooth(2.6, 3.4, Math.abs(f[1])) * smooth(.42, .12, Math.abs(((f[2] + 3 + .25 * f[0]) / 1.35 % 1) - .5) * 1.35) * smooth(1.6, .4, f[2]);
    tint.lerp(dark, inHead * .85 * Math.max(brow, cheek));
    const muzzle = smooth(1.35, .75, Math.hypot(f[1] * .52, (f[2] + 1.75) * .72)) * smooth(1.2, 2.4, f[0]), chin = smooth(-2.0, -2.8, f[2]), blaze = smooth(.42, .16, Math.abs(f[1])) * smooth(1.6, .3, f[2]) * smooth(1.5, 2.5, f[0]) * .6;
    // Pale rings round the eyes.
    const ring = Math.max(...[-1, 1].map(s => smooth(1.0, .55, Math.hypot((f[1] - s * 1.72) * .8, f[2] - .55)))) * .55;
    white = Math.max(white, inHead * Math.max(muzzle, chin, blaze, ring));
  }
  return tint.lerp(pale, clamp(white, 0, 1));
}
/** Which way the hair lies there, and how long it is. */
function lick(p: V, n: V): {way: V; long: number} {
  const q = sub(p, crown), inHead = smooth(5.8, 4.2, Math.hypot(...q)), t = clamp(along(p), .01, .99), i = Math.min(9, Math.floor(t * 10));
  // Along the back to the tail, and down the flanks.
  let way = add(unit(sub(spine[i]!.p, spine[i + 1]!.p)), [0, -1, 0], .75 * (1 - Math.max(0, n[1])));
  if (inHead > 0) {
    const f: V = [dot(q, out), dot(q, side), dot(q, up)], back = add(add([out[0] * -.6, out[1] * -.6, out[2] * -.6], side, f[1] * .42), up, (f[2] + 1.0) * .42);
    way = add([way[0] * (1 - inHead), way[1] * (1 - inHead), way[2] * (1 - inHead)], back, inHead);
  }
  const paw = smooth(9.6, 11.2, p[2]) * smooth(4, 3, p[1]) * (1 - inHead);
  if (paw > 0) way = add([way[0] * (1 - paw), way[1] * (1 - paw), way[2] * (1 - paw)], [.1, -.35, .9], paw);
  way = unit(add(way, n, -dot(way, n)));
  return {way, long: mix(mix(1.55, .52, inHead), .62, paw) * (1 + .25 * smooth(4, 1.5, p[1]) * (1 - paw))};
}

const breath = {value: 0};
/** How far the flanks move with every breath. */
const breathing = /* glsl */`uniform float breath;vec3 inhale(vec3 p,vec3 n){return n*breath*smoothstep(12.,3.,length((p-vec3(1.,7.,-3.))*vec3(1.,.8,1.)));}`;

function strand(width: number, joints: number) {
  const position: number[] = [], index: number[] = [];
  for (let i = 0; i <= joints; i++) { const t = i / joints, w = width * (1 - t ** 2.2) ** .8; if (i === joints) position.push(0, t, 0); else position.push(-w, t, 0, w, t, 0); }
  for (let i = 0; i < joints - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  index.push(joints * 2 - 2, joints * 2 - 1, joints * 2);
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setIndex(index);
  return g;
}
const hairShade: Parameters<typeof patch>[4] = [
  ['common', noiseGlsl + 'varying vec3 vDye;varying vec2 vHair;varying vec3 vLie;'],
  ['color_fragment', 'diffuseColor.rgb=vDye*mix(.42,1.12,smoothstep(.0,.8,vHair.y))*(.86+.28*noise2(vec2(vHair.x*3.4+vDye.r*91.,vHair.y*1.5)));'],
  ['=normal_fragment_begin', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'],
  ['lights_fragment_end', /* glsl */`{
    // Hair shines across its length, and lights up when the fire is behind it.
    vec3 t=normalize(vLie),e=normalize(vViewPosition);
    #if NUM_SPOT_LIGHTS>0
      vec3 toFire=normalize(spotLights[0].position+vViewPosition);float along=dot(t,normalize(toFire+e));
      reflectedLight.directSpecular+=reflectedLight.directDiffuse*.55*pow(max(0.,1.-along*along),24.);
      reflectedLight.directDiffuse+=vDye*spotLights[0].color*.0009*pow(max(0.,-dot(toFire,e)),2.5)*smoothstep(.25,1.,vHair.y)*lit_;
    #endif
  }`],
  ['aomap_fragment', 'reflectedLight.indirectDiffuse*=vShade;reflectedLight.directDiffuse*=mix(.55,1.,vShade);'],
];

export interface Cat { group: T.Group; live: (time: number, dt: number, car: {x: number; z: number}, loud: boolean) => void; /** Fewer and broader locks from afar. */ see: (eye: T.Vector3) => void }
export function buildCat(phone: boolean): Cat {
  const group = new T.Group(), random = dice(71), {points, normals, index} = sheet(phone ? .8 : .62);
  group.position.set(cat.x, .5, cat.z);
  const flatten = (list: readonly V[]) => new T.Float32BufferAttribute(list.flat(), 3);
  // Skin, a little darker than the fur, so that partings read as depth.
  const body = new T.BufferGeometry(), dye = points.map((p, i) => { const c = coat(p, normals[i]!); return [c.r * .5, c.g * .5, c.b * .5] as V; });
  body.setAttribute('position', flatten(points)); body.setAttribute('normal', flatten(normals)); body.setAttribute('color', flatten(dye)); body.setIndex(index);
  const under = new T.MeshStandardMaterial({vertexColors: true, roughness: 1});
  patch(under, 'catskin', {breath}, [['common', breathing], ['begin_vertex', 'transformed+=inhale(position,normal);']], []);
  const mesh = new T.Mesh(body, under);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);

  // Locks, spread evenly over the skin that can be seen.
  const weight: number[] = []; let total = 0;
  for (let i = 0; i < index.length; i += 3) {
    const a = points[index[i]!]!, b = points[index[i + 1]!]!, c = points[index[i + 2]!]!, n = cross(sub(b, a), sub(c, a)), y = (a[1] + b[1] + c[1]) / 3, inHead = smooth(6, 4.6, Math.hypot(...sub(a, crown)));
    total += y < .25 ? 0 : Math.hypot(...n) * (1 + 2.6 * inHead);
    weight.push(total);
  }
  const count = phone ? 17000 : 46000, root = new Float32Array(count * 3), lie = new Float32Array(count * 3), stand = new Float32Array(count * 3), color = new Float32Array(count * 3), more = new Float32Array(count * 2);
  // In a mixed order, so that any part of them still covers the whole cat.
  const order = Array.from({length: count}, (_, i) => i);
  for (let i = count - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; }
  for (let nth = 0, at = 0; nth < count; nth++) {
    const k = order[nth]!;
    const want = (nth + random()) / count * total;
    while (weight[at]! < want) at++;
    let u = random(), v = random(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const [a, b, c] = [0, 1, 2].map(o => index[at * 3 + o]!) as [number, number, number], blendOf = (list: readonly V[]): V => add(add([list[a]![0] * (1 - u - v), list[a]![1] * (1 - u - v), list[a]![2] * (1 - u - v)], list[b]!, u), list[c]!, v);
    const p = blendOf(points), n = unit(blendOf(normals)), {way, long} = lick(p, n), clump = noise(p[0] * 1.3 + p[1], p[2] * 1.3 + 40) - .5, across = cross(n, way);
    const c3 = coat(p, n), tone = .84 + .32 * random();
    root.set(p, k * 3); stand.set(n, k * 3); lie.set(unit(add(way, across, clump * 1.1 + (random() - .5) * .42)), k * 3); color.set([c3.r * tone, c3.g * tone, c3.b * tone], k * 3);
    more[k * 2] = long * (.72 + .56 * random()); more[k * 2 + 1] = random();
  }
  const locks = strand(1, 4);
  for (const [name, data, size] of [['root', root, 3], ['lie', lie, 3], ['stand', stand, 3], ['dye', color, 3], ['more', more, 2]] as const) locks.setAttribute(name, new T.InstancedBufferAttribute(data, size));
  locks.setAttribute('normal', locks.getAttribute('position')); locks.instanceCount = count;
  const hair = new T.MeshStandardMaterial({roughness: .82, side: T.DoubleSide});
  const broad = {value: 1};
  patch(hair, 'fur', {breath, broad}, [
    ['common', breathing + 'uniform float broad;attribute vec3 root,lie,stand,dye;attribute vec2 more;varying vec3 vDye,vLie;varying vec2 vHair;varying float vShade;'],
    ['=beginnormal_vertex', `vec3 across=cross(stand,lie);float t=position.y,l=more.x;vec3 objectNormal=normalize(stand+lie*.35*t+across*position.x*.55);
      vDye=dye;vHair=vec2(position.x+more.y*20.,t);vLie=normalize((modelViewMatrix*vec4(lie+stand*.3,0.)).xyz);
      vShade=smoothstep(.1,4.5,root.y)*.72+.28;`],
    ['=begin_vertex', `vec3 transformed=root+inhale(root,stand)+(lie*(.86*t+.10*t*t)+stand*(.40*t-.18*t*t))*l+across*position.x*${phone ? '.17' : '.105'}*(.7+.5*l)*broad;`],
  ], hairShade.map(([name, code]) => [name, code.replace('lit_', '1.').replace('varying vec3 vLie;', 'varying vec3 vLie;varying float vShade;')] as const));
  const fur = new T.Mesh(locks, hair);
  fur.frustumCulled = false; fur.receiveShadow = true;
  group.add(fur);

  // The sleeping face --------------------------------------------------------------------------
  const ink = new T.MeshStandardMaterial({color: 0x24120a, roughness: .5}), pink = new T.MeshPhysicalMaterial({color: 0xc97468, roughness: .42, clearcoat: .3}), white = new T.MeshStandardMaterial({color: 0xfff6e6, roughness: .4, emissive: 0x3a3026});
  const stroke = (points: readonly (readonly [s: number, u: number])[], r: number, lift: number, material: T.Material) => {
    const path = points.map(([s, u]) => add(meet(face(8, s, u + .5), [-out[0], -out[1], -out[2]]), out, lift));
    const m = new T.Mesh(tube(path, r, 24, 8), material); group.add(m); return m;
  };
  for (const s of [-1, 1]) {
    stroke([[s * .98, .34], [s * 1.35, .08], [s * 1.85, .04], [s * 2.35, .26], [s * 2.62, .58]], .105, .30, ink);
    stroke([[0, -1.42], [s * .10, -1.86], [s * .46, -2.08], [s * .92, -1.94]], .055, .16, ink);
  }
  const nose = new T.Mesh(new T.SphereGeometry(1, 20, 14), pink), tip = add(meet(face(8, 0, -.62), [-out[0], -out[1], -out[2]]), out, .02);
  nose.position.set(...tip); nose.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(...side), new T.Vector3(...up), new T.Vector3(...out))); nose.scale.set(.52, .34, .32);
  group.add(nose);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const from = meet(face(8, s * (.95 + .2 * (i % 2)), -.95 - i * .16), [-out[0], -out[1], -out[2]]), l = 5.4 + 1.6 * random();
    const m = new T.Mesh(tube([from, add(add(add(from, side, s * l * .5), up, .5 - i * .20), out, .5), add(add(add(from, side, s * l), up, .3 - i * .55), out, -.3)], .022, 14, 4), white);
    group.add(m);
  }
  const ears = [-1, 1].map(s => ear(s, group, random, hair));

  const tail = buildTail(group, phone, random);
  let twitch = 0, next = 3, lift = 0, which = 0;
  return {group, see(eye) {
    const part = clamp(46 / Math.hypot(eye.x - cat.x, eye.z - cat.z), .3, 1);
    locks.instanceCount = Math.round(count * part); broad.value = part ** -.7;
  }, live(time, dt, car, loud) {
    // Nineteen breaths a minute, in a little quicker than out. The purr keeps the same time.
    const t = time / 3.2 % 1, k = t < .46 ? t / .46 : 1 - (t - .46) / .54;
    breath.value = .34 * k * k * (3 - 2 * k);
    const near = Math.hypot(car.x - cat.x, car.z - cat.z) < 27;
    if (time > next || near && loud && twitch <= 0) { next = time + (near ? 1.6 : 5) + random() * 5; twitch = .5; which = random() < .5 ? 0 : 1; }
    twitch = Math.max(0, twitch - dt);
    ears.forEach((e, i) => { e.rotation.z = (i === which || loud && near ? 1 : .2) * Math.sin(twitch * 38) * twitch * .55; });
    // The tail makes way for whoever comes along the lane.
    const wanted = Math.hypot(car.x - 25, (car.z + 51) * 1.2) < 25 ? 1 : 0;
    lift += (wanted - lift) * (1 - Math.exp(-dt * (wanted ? 5.5 : 1.6)));
    tail(lift, time);
  }};
}

/** A leaf of skin with fur outside and pink within. */
function ear(s: number, group: T.Group, random: () => number, hair: T.Material) {
  void random; void hair;
  const pivot = new T.Group(), rows = 12, cols = 12, make = (inner: boolean) => {
    const position: number[] = [], index: number[] = [], color: number[] = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const v = j / rows, u = i / cols * 2 - 1, w = 1.72 * (1 - v ** 1.35) ** .82 * (inner ? .84 : 1), curl = (1 - u * u) * .95 * (1 - .55 * v);
      position.push(u * w, v * 3.5 * (inner ? .93 : 1), -curl * (inner ? .92 : 1) + (inner ? .10 : 0) + v * .35);
      const c = inner ? new T.Color(0xd98b78).lerp(new T.Color(0x8a4638), .7 * (1 - Math.abs(u)) * (1 - v)) : new T.Color(0xae7540).lerp(new T.Color(0x57301a), smooth(.5, 1, v));
      color.push(c.r, c.g, c.b);
      if (i && j) { const k = j * (cols + 1) + i; index.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('color', new T.Float32BufferAttribute(color, 3)); g.setIndex(index); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({vertexColors: true, roughness: .85, side: T.DoubleSide, emissive: inner ? 0x2a0c06 : 0}));
    m.castShadow = !inner; m.receiveShadow = true;
    return m;
  };
  pivot.add(make(false), make(true));
  const holder = new T.Group(), foot = face(-.55, s * 2.45, 2.6);
  holder.position.set(...foot);
  holder.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(...side), new T.Vector3(...up), new T.Vector3(...out)));
  holder.rotateZ(-s * .34); holder.rotateY(s * .42); holder.rotateX(-.10);
  holder.add(pivot); group.add(holder);
  return pivot;
}

/** The tail bends on the graphics card: four points steer it, and skin and hair follow the same curve. */
function buildTail(group: T.Group, phone: boolean, random: () => number) {
  const knots = Array.from({length: 4}, () => new T.Vector3()), uniforms = {knots: {value: knots}};
  const down = [[10.5, 3.2, -10.6], [15.5, 1.9, -17], [5, 1.8, -24], [2.4, 1.9, -35]] as const, raised = [[10.5, 4.6, -10.8], [15.5, 13, -15], [11, 27, -15], [2, 27.5, -24]] as const;
  const curve = /* glsl */`uniform vec3 knots[4];
    vec3 bend(float t){float s=1.-t;return knots[0]*s*s*s+knots[1]*3.*s*s*t+knots[2]*3.*s*t*t+knots[3]*t*t*t;}
    vec3 heading(float t){float s=1.-t;return normalize((knots[1]-knots[0])*s*s+(knots[2]-knots[1])*2.*s*t+(knots[3]-knots[2])*t*t);}
    void frame(float t,out vec3 h,out vec3 a,out vec3 b){h=heading(t);a=normalize(cross(h,vec3(.94,.05,.34)));b=cross(h,a);}
    float girth(float t){return 1.42*(1.-.28*t)*sqrt(max(0.,1.-pow(t,14.)));}
    vec3 bands(float t){float w=smoothstep(.1,.6,sin(t*44.));vec3 c=mix(vec3(.47,.205,.068),vec3(.115,.037,.013),w*.88);return mix(c,vec3(.095,.030,.011),smoothstep(.86,.93,t));}`;
  const core = new T.CylinderGeometry(1, 1, 1, 14, 48, true).translate(0, .5, 0), inside = new T.MeshStandardMaterial({roughness: 1});
  patch(inside, 'tail', uniforms, [
    ['common', curve + 'varying vec3 vDye;'], ['=beginnormal_vertex', 'vec3 h,a,b;frame(position.y,h,a,b);vec3 objectNormal=a*position.x+b*position.z;'],
    ['=begin_vertex', 'vec3 transformed=bend(position.y)+objectNormal*girth(position.y);vDye=bands(position.y);'],
  ], [['common', 'varying vec3 vDye;'], ['color_fragment', 'diffuseColor.rgb=vDye*.6;']]);
  const mesh = new T.Mesh(core, inside);
  mesh.frustumCulled = false; mesh.receiveShadow = true;
  // The shadow is drawn with the same bend.
  mesh.castShadow = true;
  const depth = new T.MeshDepthMaterial();
  patch(depth, 'tailshade', uniforms, [['common', curve], ['=begin_vertex', 'vec3 h,a,b;frame(position.y,h,a,b);vec3 transformed=bend(position.y)+(a*position.x+b*position.z)*girth(position.y);']], []);
  mesh.customDepthMaterial = depth;
  group.add(mesh);
  const count = phone ? 2600 : 7000, seat = new Float32Array(count * 4), g = strand(1, 4);
  for (let i = 0; i < count; i++) seat.set([(i + random()) / count * .985, random() * TAU, random(), random()], i * 4);
  g.setAttribute('seat', new T.InstancedBufferAttribute(seat, 4)); g.setAttribute('normal', g.getAttribute('position')); g.instanceCount = count;
  const hair = new T.MeshStandardMaterial({roughness: .82, side: T.DoubleSide});
  patch(hair, 'tailfur', uniforms, [
    ['common', curve + 'attribute vec4 seat;varying vec3 vDye,vLie;varying vec2 vHair;varying float vShade;'],
    ['=beginnormal_vertex', `float t=position.y,s=seat.x;vec3 h,a,b;frame(s,h,a,b);vec3 n=a*cos(seat.y)+b*sin(seat.y),w=cross(n,h);
      vec3 lie=normalize(h+w*(seat.z-.5)*.7);vec3 objectNormal=normalize(n+w*position.x*.55+h*.3*t);
      vDye=bands(s)*(.80+.4*seat.w);vHair=vec2(position.x+seat.w*20.,t);vLie=normalize((modelViewMatrix*vec4(lie+n*.3,0.)).xyz);vShade=.55+.45*smoothstep(-.8,.6,n.y);`],
    ['=begin_vertex', `float l=1.55*(.75+.5*seat.z);vec3 transformed=bend(s)+n*girth(s)*.96+(lie*(.85*t+.1*t*t)+n*(.52*t-.20*t*t))*l+w*position.x*${phone ? '.19' : '.12'};transformed.y=max(transformed.y,.15);`],
  ], hairShade.map(([name, code]) => [name, code.replace('lit_', '1.').replace('varying vec3 vLie;', 'varying vec3 vLie;varying float vShade;')] as const));
  const fur = new T.Mesh(g, hair);
  fur.frustumCulled = false; fur.receiveShadow = true;
  group.add(fur);
  return (lift: number, time: number) => {
    const ease = lift * lift * (3 - 2 * lift);
    knots.forEach((k, i) => {
      const a = down[i]!, b = raised[i]!, sway = i === 3 ? 1 : i === 2 ? .35 : 0;
      k.set(mix(a[0], b[0], ease), mix(a[1], b[1], ease), mix(a[2], b[2], ease));
      k.x += sway * (ease * 1.6 * Math.sin(time * 1.9) + (1 - ease) * 1.1 * Math.max(0, Math.sin(time * .8)) ** 6 * Math.sin(time * 7)); k.y += sway * ease * .8 * Math.sin(time * 1.3);
    });
  };
}
