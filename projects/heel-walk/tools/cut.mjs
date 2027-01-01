// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Takes the modelled hands off at the cuffs. The page brings its own (tools/hand.py): the modelled ones were mittens with
// short fingers. What is left of the sleeve then belongs to the forearm alone, and the bones of the hands go as well.
// The cut is ragged and one can look into the sleeve, so each gets a lining that follows its inner side.
// Cloth is grey in the picture of the body; the second picture (tools/borders.py) tells where it is and where the skin begins.
//   node tools/cut.mjs rigged.glb cut.glb ../src/body.json parts.png [plain]     plain: the second body, in a top without a coat
import {readFileSync, writeFileSync} from 'node:fs';
import {Matrix4, Ray, Vector3} from 'three';
import {open, readPng} from './glb.mjs';

const [source, target, bodyFile, partsFile, plain_] = process.argv.slice(2);
if (!partsFile) { console.error('node tools/cut.mjs rigged.glb cut.glb body.json parts.png'); process.exit(1); }
/** Metres along the arm, counted from the wrist: beyond the first nothing stays, and up to the second everything goes that has the colour of skin. */
const ALL = plain_ ? -.004 : -.008, SOME = plain_ ? -.012 : -.075;

const {gltf, read, write, skin, mesh, width, toRoom, picture, save} = open(source), bones = skin.joints.map(j => gltf.nodes[j].name), inverse = read(skin.inverseBindMatrices);
const at = read(mesh.attributes.POSITION), index = read(mesh.indices), uv = read(mesh.attributes.TEXCOORD_0), colour = picture().at, parts = readPng(readFileSync(partsFile)).at, body = JSON.parse(readFileSync(bodyFile));
/** Skin at any corner or in the middle. */
const isSkin = corners => [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3]].some(w => { const c = parts(...[0, 1].map(e => corners.reduce((sum, i, k) => sum + uv[i * 2 + e] * w[k], 0))); return c[0] < .5; });

// ---- which triangles stay
const arms = ['L', 'R'].map(s => { const wrist = new Vector3(...body.joints['hand' + s]), elbow = new Vector3(...body.joints['lowerArm' + s]); return {wrist, way: wrist.clone().sub(elbow).normalize()}; });
const kept = []; let gone = 0; const p = new Vector3(), q = new Vector3();
for (let i = 0; i < index.length; i += 3) {
  p.set(0, 0, 0); for (let k = 0; k < 3; k++) p.add(q.fromArray(at, index[i + k] * 3)); p.divideScalar(3).applyMatrix4(toRoom);
  const {wrist, way} = arms[p.x > 0 ? 0 : 1], s = q.copy(p).sub(wrist).dot(way);
  if (Math.abs(p.x) > .4 && (s > ALL || s > SOME && isSkin([...index.subarray(i, i + 3)]))) gone++; else kept.push(index[i], index[i + 1], index[i + 2]);
}
// ---- the linings: from the edge of the cuff inwards, always a little closer to the arm than the outside of the sleeve.
// The modelled sleeve had no inside but a skin that closed it round the wrist; what is left of that goes.
const ROUND = 40, DEEP = [.0006, .004, .009, .018, .03, .045, .06, .076], LINING = plain_ ? .42 : .37, CLOTH = .584, lining = {at: [], normal: [], index: [], like: []}, corner = i => new Vector3().fromArray(at, i * 3).applyMatrix4(toRoom), rest = new Set();
/** A point of the coat that is as light as this. */
const alike = wish => { let hit = 0, best = 9; for (const i of new Set(kept)) { const at = [uv[i * 2], uv[i * 2 + 1]], of = parts(...at), d = Math.abs(colour(...at)[1] - wish); if (d < best && of[0] > .95 && of[2] > .95) { best = d; hit = i; } } return hit; }, dark = alike(LINING), plain = alike(CLOTH);
for (const {wrist, way} of arms) {
  const side = new Vector3(0, 1, 0).addScaledVector(way, -way.y).normalize(), up = way.clone().cross(side), near = [];
  for (let i = 0; i < kept.length; i += 3) { const t = [0, 1, 2].map(k => corner(kept[i + k])); if (t.some(v => { const s = v.clone().sub(wrist).dot(way); return s > -.16 && s < .06 && v.distanceTo(wrist) < .2; })) near.push({i, t}); }
  // A straight line through the middles of two slices of the sleeve.
  const points = near.flatMap(n => n.t).map(v => v.clone().sub(wrist)), slice = s => { const row = points.filter(v => Math.abs(v.dot(way) - s) < .015), box = [side, up].map(e => row.map(v => v.dot(e))); return box.map(b => (Math.min(...b) + Math.max(...b)) / 2); }, one = slice(-.03), two = slice(-.09);
  const middle = s => { const k = (s + .03) / -.06; return wrist.clone().addScaledVector(way, s).addScaledVector(side, one[0] + (two[0] - one[0]) * k).addScaledVector(up, one[1] + (two[1] - one[1]) * k); };
  const angles = Array.from({length: ROUND}, (_, k) => k / ROUND * Math.PI * 2), out = angles.map(a => side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a))), smooth = (row, f) => row.map((_, k) => f(row.at(k - 1), row[k], row[(k + 1) % ROUND]));
  /** From the middle to the outside of the sleeve. */
  const ray = new Ray(), hit = new Vector3(), reach = (s, k) => { ray.origin.copy(middle(s)); ray.direction.copy(out[k]); let r = 0; for (const {t: [a, b, c]} of near) if (ray.intersectTriangle(a, b, c, false, hit)) { const d = hit.distanceTo(ray.origin); if (d < .09) r = Math.max(r, d); } return r; };
  let edge = angles.map((_, k) => { for (let s = .05; s > -.1; s -= .0005) if (reach(s, k) > .02) return s; return -.02; }); edge = smooth(edge, (a, b, c) => Math.min(a, b, c)); edge = smooth(edge, (a, b, c) => (a + b * 2 + c) / 4);
  const rows = DEEP.map((deep, row) => {
    const from = row ? (deep + DEEP[row - 1]) / 2 : deep, to = row ? (deep + (DEEP[row + 1] ?? deep + .02)) / 2 : deep;
    let r = angles.map((_, k) => { let least = .09; for (let s = from; s <= to; s += .002) least = Math.min(least, reach(edge[k] - s, k) || .09); return least; });
    if (row) r = smooth(r, (a, b, c) => Math.min(a, b, c)); for (let i = 0; i < 2; i++) r = smooth(r, (a, b, c) => (a + b * 2 + c) / 4);
    return r.map(v => v - [.0004, .0032][row] || v - .0042);
  });
  // The cut left teeth along the edge: a narrow hem goes over it, from the outside round to the lining.
  const hem = lining.at.length, outside = angles.map((_, k) => reach(edge[k] - .0075, k)), brim = angles.map((_, k) => reach(edge[k] - .002, k)), round = smooth(outside, (a, b, c) => (a + b * 2 + c) / 4), tip = smooth(brim, (a, b, c) => (a + b * 2 + c) / 4);
  const fold = [[-.0075, round, .0002], [-.0068, round, .0011], [-.002, tip, .0011], [.0008, tip, .0001], [.0011, tip, -.0016], [-.001, tip, -.0034], [-.006, rows[2], -.0002]];
  fold.forEach(([s, r, more], row) => angles.forEach((_, k) => { lining.at.push(middle(edge[k] + s).addScaledVector(out[k], r[k] + more)); lining.normal.push(out[k].clone().multiplyScalar([.6, 1, 1, .7, 0, -.8, -1][row]).addScaledVector(way, [-.8, 0, 0, .7, 1, .6, 0][row]).normalize()); lining.like.push(plain);
    if (row) { const n = (k + 1) % ROUND, a = hem + (row - 1) * ROUND + k, b = hem + (row - 1) * ROUND + n; lining.index.push([a, a + ROUND, b], [b, a + ROUND, b + ROUND]); } }));
  const base = lining.at.length;
  rows.forEach((r, row) => {
    angles.forEach((_, k) => { lining.at.push(middle(edge[k] - DEEP[row]).addScaledVector(out[k], r[k])); lining.normal.push(row ? out[k].clone().negate() : way.clone()); lining.like.push(dark); });
    if (row) for (let k = 0; k < ROUND; k++) { const n = (k + 1) % ROUND, a = base + (row - 1) * ROUND + k, b = base + (row - 1) * ROUND + n; lining.index.push([a, a + ROUND, b], [b, a + ROUND, b + ROUND]); }
  });
  // It is closed at the end; the arm goes through there.
  const end = lining.at.length, last = end - ROUND; lining.at.push(middle(-.02 - DEEP.at(-1))); lining.normal.push(way.clone()); lining.like.push(dark); for (let k = 0; k < ROUND; k++) lining.index.push([last + k, last + (k + 1) % ROUND, end]);
  /** Inside the lining, at most `more` metres beyond it, or out in front of the edge. */
  const within = (v, more) => {
    const s = v.clone().sub(wrist).dot(way), d = v.clone().sub(middle(s)), a = (Math.atan2(d.dot(up), d.dot(side)) / Math.PI / 2 * ROUND + ROUND) % ROUND, k = Math.floor(a), n = (k + 1) % ROUND, f = a - k, deep = edge[k] * (1 - f) + edge[n] * f - s;
    if (deep > DEEP.at(-1)) return false; const row = Math.max(1, DEEP.findIndex(x => x >= deep)), g = Math.max(0, Math.min(1, (deep - DEEP[row - 1]) / (DEEP[row] - DEEP[row - 1]))), at = r => r[k] * (1 - f) + r[n] * f;
    return d.length() < at(rows[row - 1]) * (1 - g) + at(rows[row]) * g + more;
  };
  for (const {i, t} of near) if (t.every(v => within(v, .0004)) || t.some(v => within(v, -.0025))) rest.add(i);
}
gone += rest.size; const stay = kept.filter((_, n) => !rest.has(n - n % 3)); kept.length = 0; for (const i of stay) kept.push(i);
// Each triangle has to look at the arm.
for (const t of lining.index) { const [a, b, c] = t.map(i => lining.at[i]); if (b.clone().sub(a).cross(c.clone().sub(a)).dot(lining.normal[t[2]]) < 0) t.reverse(); }

const slot = new Int32Array(at.length / 3).fill(-1), order = []; for (const i of kept) if (slot[i] < 0) { slot[i] = order.length; order.push(i); }

// ---- the bones that stay, and the points without the hands
const hand = /^(hand|fingers|tips)([LR])$/, keep = skin.joints.filter((_, k) => !hand.test(bones[k])), names = keep.map(j => gltf.nodes[j].name), to = bones.map(name => names.indexOf(name.replace(hand, 'lowerArm$2')));
for (const n of gltf.nodes) if (n.children) { n.children = n.children.filter(c => !hand.test(gltf.nodes[c].name ?? '')); if (!n.children.length) delete n.children; }
const joint = read(mesh.attributes.JOINTS_0), weight = read(mesh.attributes.WEIGHTS_0), whole = order.length + lining.at.length, newJoint = new Uint8Array(whole * 4), newWeight = new Float32Array(whole * 4), back = toRoom.clone().invert();
order.forEach((i, n) => {
  const sum = new Map(); for (let k = 0; k < 4; k++) { const w = weight[i * 4 + k], b = to[joint[i * 4 + k]]; if (w) sum.set(b, (sum.get(b) ?? 0) + w); }
  [...sum].sort((a, b) => b[1] - a[1]).forEach(([b, w], k) => { newJoint[n * 4 + k] = b; newWeight[n * 4 + k] = w; });
});
lining.at.forEach((v, n) => { newJoint[(order.length + n) * 4] = names.indexOf(v.x > 0 ? 'lowerArmL' : 'lowerArmR'); newWeight[(order.length + n) * 4] = 1; });
for (const [name, old] of Object.entries(mesh.attributes)) {
  if (name === 'JOINTS_0' || name === 'WEIGHTS_0') continue;
  const a = gltf.accessors[old], wide = width[a.type], data = read(old), less = new data.constructor(whole * wide); order.forEach((i, n) => { for (let k = 0; k < wide; k++) less[n * wide + k] = data[i * wide + k]; });
  lining.at.forEach((v, n) => { const own = name === 'POSITION' ? v.clone().applyMatrix4(back) : name === 'NORMAL' ? lining.normal[n].clone().transformDirection(back) : null; for (let k = 0; k < wide; k++) less[(order.length + n) * wide + k] = own ? own.getComponent(k) : data[lining.like[n] * wide + k]; });
  mesh.attributes[name] = write(less, a.componentType, a.type); if (a.normalized) gltf.accessors.at(-1).normalized = true;
}
mesh.attributes.JOINTS_0 = write(newJoint, 5121, 'VEC4'); mesh.attributes.WEIGHTS_0 = write(newWeight, 5126, 'VEC4'); mesh.indices = write(Uint32Array.from([...kept.map(i => slot[i]), ...lining.index.flat().map(i => order.length + i)]), 5125, 'SCALAR');
skin.inverseBindMatrices = write(new Float32Array(bones.flatMap((name, k) => hand.test(name) ? [] : [...inverse.subarray(k * 16, k * 16 + 16)])), 5126, 'MAT4'); skin.joints = keep;

save(target);
for (const name of Object.keys(body.joints)) if (/^(fingers|tips|thumb|index|middle|ring|little)/.test(name)) delete body.joints[name];
writeFileSync(bodyFile, JSON.stringify(body));
console.log(`${gone} triangles of the hands are gone, ${kept.length / 3} stay on ${names.length} bones, ${lining.index.length} line the sleeves`);
