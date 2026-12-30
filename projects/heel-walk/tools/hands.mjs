// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Gives every finger its own two bones. The rig before this step has one bone for all fingers and none for the thumb,
// so a hand could only open and close as one piece. The shape and the pictures of the model stay as they are.
//   node tools/hands.mjs rigged.glb hands.glb ../src/body.json
import {readFileSync, writeFileSync} from 'node:fs';
import {Matrix4, Quaternion, Vector3} from 'three';

const [source, target, bodyFile] = process.argv.slice(2);
if (!bodyFile) { console.error('node tools/hands.mjs rigged.glb hands.glb body.json'); process.exit(1); }

/**
 * Joints on the left hand in millimetres: along the hand from the wrist, and across it towards the thumb.
 * Read off a picture of the palm. How deep they lie is measured on the mesh. The right hand is the mirrored left one.
 */
const digits = {
  thumb: [[7, 14], [44, 73], [62, 93]],
  index: [[69, 41], [107, 53], [148, 63]],
  middle: [[67, 19], [110, 29], [156, 37]],
  ring: [[67, -1], [109, 7], [154, 14]],
  little: [[70, -20], [103, -16], [138, -12]],
};
const names = Object.keys(digits), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (x, a, b) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

// ---- the file
const file = readFileSync(source), jsonLength = file.readUInt32LE(12), gltf = JSON.parse(file.subarray(20, 20 + jsonLength)), bin = file.subarray(28 + jsonLength, 28 + jsonLength + file.readUInt32LE(20 + jsonLength));
const TYPES = {5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}, WIDTH = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16};
const read = index => {
  const a = gltf.accessors[index], view = gltf.bufferViews[a.bufferView], Type = TYPES[a.componentType], n = a.count * WIDTH[a.type];
  if (view.byteStride && view.byteStride !== Type.BYTES_PER_ELEMENT * WIDTH[a.type]) throw new Error('Mixed buffers are not expected here');
  const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0); return new Type(bin.buffer.slice(bin.byteOffset + start, bin.byteOffset + start + n * Type.BYTES_PER_ELEMENT));
};
const added = []; let end = bin.length;
const write = (data, componentType, type) => {
  const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength), pad = (4 - end % 4) % 4; added.push(Buffer.alloc(pad), bytes);
  gltf.bufferViews.push({buffer: 0, byteOffset: end + pad, byteLength: bytes.length}); end += pad + bytes.length;
  return gltf.accessors.push({bufferView: gltf.bufferViews.length - 1, componentType, count: data.length / WIDTH[type], type}) - 1;
};
const skin = gltf.skins[0], bones = skin.joints.map(j => gltf.nodes[j].name), node = gltf.nodes.find(n => n.skin === 0), primitives = gltf.meshes[node.mesh].primitives;
if (gltf.skins.length !== 1 || primitives.length !== 1) throw new Error('One body with one skeleton is expected');
if (bones.includes('indexL')) throw new Error('This file already has separate fingers');
const mesh = primitives[0], at = read(mesh.attributes.POSITION), joint = read(mesh.attributes.JOINTS_0), weight = read(mesh.attributes.WEIGHTS_0), index = read(mesh.indices), count = at.length / 3;
if (!(weight instanceof Float32Array)) throw new Error('Weights must be floats');

// ---- places in the room of the model: metres, y up, the figure looks along +z, +x is its left
const world = new Map(), place = (i, parent) => {
  const n = gltf.nodes[i], m = n.matrix ? new Matrix4().fromArray(n.matrix) : new Matrix4().compose(new Vector3(...(n.translation ?? [0, 0, 0])), new Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new Vector3(...(n.scale ?? [1, 1, 1])));
  world.set(i, m.premultiply(parent)); for (const c of n.children ?? []) place(c, world.get(i));
};
for (const i of gltf.scenes[gltf.scene ?? 0].nodes) place(i, new Matrix4());
const inverse = read(skin.inverseBindMatrices), toRoom = world.get(skin.joints[0]).clone().multiply(new Matrix4().fromArray(inverse, 0));
const points = Array.from({length: count}, (_, i) => new Vector3().fromArray(at, i * 3).applyMatrix4(toRoom));

// Points that share a place are one point: seams of the picture must not open.
const same = new Map(), key = points.map(p => { const k = p.toArray().map(v => Math.round(v * 1e5)).join(); if (!same.has(k)) same.set(k, same.size); return same.get(k); });
const near = Array.from({length: same.size}, () => new Set());
for (let i = 0; i < index.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = key[index[i + a]], q = key[index[i + b]]; if (p !== q) { near[p].add(q); near[q].add(p); } }

const body = JSON.parse(readFileSync(bodyFile)), rest = {};
/** Share of a point for hand, thumb, thumbTip, index, indexTip … */
const shares = new Map();
for (const [side, o] of [['L', 1], ['R', -1]]) {
  const mirror = p => new Vector3(p.x * o, p.y, p.z), wrist = mirror(new Vector3(...body.joints['hand' + side]));
  const u = new Vector3(.119, -.098, -.02).normalize(), v = new Vector3(0, 0, 1).addScaledVector(u, -u.z).normalize(), n = u.clone().cross(v);
  const whose = i => { let s = 0; for (let k = 0; k < 4; k++) if (['hand', 'fingers', 'tips'].some(b => bones[joint[i * 4 + k]] === b + side)) s += weight[i * 4 + k]; return s; };
  const hand = points.map((p, i) => ({i, s: whose(i), p})).filter(e => e.s > 1e-4).map(e => { const q = mirror(e.p).sub(wrist).multiplyScalar(1000); return {...e, u: q.dot(u), v: q.dot(v), n: q.dot(n)}; });
  // How deep a joint lies: half way between the two skins above and below it.
  const joints = Object.fromEntries(names.map(name => [name, digits[name].map(([a, b], k) => {
    const back = k === 2 ? 6 : 0, [pa, pb] = digits[name][1], long = Math.hypot(a - pa, b - pb), ca = a - (a - pa) / (long || 1) * back, cb = b - (b - pb) / (long || 1) * back;
    // The palm has few points: look a little further until both skins are found.
    let ring = []; for (let r = 5; r < 14 && (ring.length < 4 || Math.max(...ring) - Math.min(...ring) < 9); r++) ring = hand.filter(e => Math.hypot(e.u - ca, e.v - cb) < r).map(e => e.n);
    if (ring.length < 4) throw new Error(`No skin at ${name} ${k}`);
    return new Vector3(a, b, (Math.min(...ring) + Math.max(...ring)) / 2);
  })]));
  for (const name of names) joints[name].forEach((q, k) => {
    const p = wrist.clone().addScaledVector(u, q.x / 1000).addScaledVector(v, q.y / 1000).addScaledVector(n, q.z / 1000);
    rest[name + ['', 'Tip', 'End'][k] + side] = mirror(p).toArray().map(x => +x.toFixed(5) + 0);
  });

  /** Distance to the line of a digit across the hand, and how far along it from each of its two joints. */
  const beside = (e, [a, b, c]) => {
    const leg = (p, q) => { const x = q.x - p.x, y = q.y - p.y, l = Math.hypot(x, y); return {along: ((e.u - p.x) * x + (e.v - p.y) * y) / l, off: Math.abs((e.u - p.x) * y - (e.v - p.y) * x) / l, l}; };
    const first = leg(a, b), second = leg(b, c); return {off: first.along > first.l ? second.off : first.off, base: first.along, tip: second.along};
  };
  for (const e of hand) {
    const line = Object.fromEntries(names.map(name => [name, beside(e, joints[name])])), own = {};
    const thumb = smooth(line.thumb.base, 6, 34) * (1 - smooth(line.thumb.off, 10.5, 18)) * (1 - smooth(e.u, 78, 90));
    // Near the knuckles neighbours share the skin, further out every point belongs to one finger.
    const blend = 5 - 4 * smooth(e.u, 68, 98), pull = names.slice(1).map(name => Math.exp(-line[name].off / blend * 2)), sum = pull.reduce((a, b) => a + b);
    names.slice(1).forEach((name, k) => { own[name] = pull[k] / sum * smooth(line[name].base, -11, 11) * (1 - thumb); }); own.thumb = thumb;
    const share = [1];
    for (const name of names) { const bent = smooth(line[name].tip, -8, 8); share.push(own[name] * (1 - bent), own[name] * bent); share[0] -= own[name]; }
    shares.set(key[e.i], {side, share});
  }
}
// A few rounds of smoothing along the skin, on the hands only.
for (let round = 0; round < 4; round++) {
  const old = new Map([...shares].map(([k, {share}]) => [k, share]));
  for (const [k, entry] of shares) {
    const around = [...near[k]].map(j => old.get(j)).filter(Boolean); if (!around.length) continue;
    entry.share = entry.share.map((s, c) => s * .6 + .4 * around.reduce((a, b) => a + b[c], 0) / around.length);
  }
}

// ---- the new skeleton
const gone = new Set(['fingersL', 'fingersR', 'tipsL', 'tipsR']), keep = skin.joints.filter((_, k) => !gone.has(bones[k])), list = keep.map(j => gltf.nodes[j].name);
const matrices = bones.flatMap((name, k) => gone.has(name) ? [] : [...inverse.subarray(k * 16, k * 16 + 16)]);
for (const n of gltf.nodes) if (n.children) { n.children = n.children.filter(c => !gone.has(gltf.nodes[c].name)); if (!n.children.length) delete n.children; }
for (const side of ['L', 'R']) for (const name of names) {
  let parent = gltf.nodes.findIndex(n => n.name === 'hand' + side);
  for (const part of ['', 'Tip']) {
    const here = new Matrix4().makeTranslation(...rest[name + part + side]), local = world.get(parent).clone().invert().multiply(here), t = new Vector3(), q = new Quaternion(), s = new Vector3(); local.decompose(t, q, s);
    const i = gltf.nodes.push({name: name + part + side, translation: t.toArray(), rotation: q.toArray()}) - 1; (gltf.nodes[parent].children ??= []).push(i); world.set(i, here);
    keep.push(i); list.push(name + part + side); matrices.push(...here.clone().invert().multiply(toRoom).elements); parent = i;
  }
}
const slot = new Map(list.map((name, k) => [name, k])), parts = names.flatMap(name => [name, name + 'Tip']);
const newJoint = new Uint8Array(count * 4), newWeight = new Float32Array(count * 4); let cut = 0;
for (let i = 0; i < count; i++) {
  const sum = new Map(), add = (name, w) => { if (w > 1e-4) sum.set(name, (sum.get(name) ?? 0) + w); }, entry = shares.get(key[i]); let hand = 0;
  for (let k = 0; k < 4; k++) { const name = bones[joint[i * 4 + k]], w = weight[i * 4 + k]; if (entry && /^(hand|fingers|tips)[LR]$/.test(name)) hand += w; else add(name, w); }
  if (entry) entry.share.forEach((s, c) => add((c ? parts[c - 1] : 'hand') + entry.side, s * hand));
  const best = [...sum].sort((a, b) => b[1] - a[1]), total = best.slice(0, 4).reduce((a, [, w]) => a + w, 0); cut = Math.max(cut, 1 - total);
  best.slice(0, 4).forEach(([name, w], k) => { newJoint[i * 4 + k] = slot.get(name); newWeight[i * 4 + k] = w / total; });
}
mesh.attributes.JOINTS_0 = write(newJoint, 5121, 'VEC4'); mesh.attributes.WEIGHTS_0 = write(newWeight, 5126, 'VEC4');
skin.joints = keep; skin.inverseBindMatrices = write(new Float32Array(matrices), 5126, 'MAT4');

// ---- write
gltf.buffers[0].byteLength = end;
const text = Buffer.from(JSON.stringify(gltf)), json = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]), data = Buffer.concat([bin, ...added]), full = Buffer.concat([data, Buffer.alloc((4 - data.length % 4) % 4)]);
const head = Buffer.alloc(20), second = Buffer.alloc(8); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + full.length, 8); head.writeUInt32LE(json.length, 12); head.write('JSON', 16);
second.writeUInt32LE(full.length); second.write('BIN\0', 4, 'latin1'); writeFileSync(target, Buffer.concat([head, json, second, full]));
for (const name of ['fingersL', 'fingersR', 'tipsL', 'tipsR']) delete body.joints[name];
Object.assign(body.joints, rest); writeFileSync(bodyFile, JSON.stringify(body));
console.log(`${list.length} bones, ${shares.size} points on the hands, at most ${(cut * 100).toFixed(1)}% of a weight left out`);
