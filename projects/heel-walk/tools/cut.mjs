// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Takes the modelled hands off at the cuffs. The page draws its own (src/hand.ts): the modelled ones were mittens with
// short fingers. What is left of the sleeve then belongs to the forearm alone, and the bones of the hands go as well.
//   node tools/cut.mjs rigged.glb cut.glb ../src/body.json
import {readFileSync, writeFileSync} from 'node:fs';
import {Vector3} from 'three';
import {open} from './glb.mjs';

const [source, target, bodyFile] = process.argv.slice(2);
if (!bodyFile) { console.error('node tools/cut.mjs rigged.glb cut.glb body.json'); process.exit(1); }
/** Metres along the arm, counted from the wrist: beyond the first nothing stays, and up to the second everything goes that has the colour of skin. */
const ALL = -.008, SOME = -.075, SKIN = [.62, .47, .40], COAT = [.21, .23, .31];

const {gltf, read, write, skin, mesh, width, toRoom, picture, save} = open(source), bones = skin.joints.map(j => gltf.nodes[j].name), inverse = read(skin.inverseBindMatrices);
const at = read(mesh.attributes.POSITION), index = read(mesh.indices), uv = read(mesh.attributes.TEXCOORD_0), colour = picture().at, body = JSON.parse(readFileSync(bodyFile)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Skin at any corner or in the middle. */
const isSkin = corners => [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3]].some(w => { const c = colour(...[0, 1].map(e => corners.reduce((sum, i, k) => sum + uv[i * 2 + e] * w[k], 0))); return far(c, SKIN) < far(c, COAT); });

// ---- which triangles stay
const arms = ['L', 'R'].map(s => { const wrist = new Vector3(...body.joints['hand' + s]), elbow = new Vector3(...body.joints['lowerArm' + s]); return {wrist, way: wrist.clone().sub(elbow).normalize()}; });
const kept = []; let gone = 0; const p = new Vector3(), q = new Vector3();
for (let i = 0; i < index.length; i += 3) {
  p.set(0, 0, 0); for (let k = 0; k < 3; k++) p.add(q.fromArray(at, index[i + k] * 3)); p.divideScalar(3).applyMatrix4(toRoom);
  const {wrist, way} = arms[p.x > 0 ? 0 : 1], s = q.copy(p).sub(wrist).dot(way);
  if (Math.abs(p.x) > .4 && (s > ALL || s > SOME && isSkin([...index.subarray(i, i + 3)]))) gone++; else kept.push(index[i], index[i + 1], index[i + 2]);
}
const slot = new Int32Array(at.length / 3).fill(-1), order = []; for (const i of kept) if (slot[i] < 0) { slot[i] = order.length; order.push(i); }

// ---- the bones that stay, and the points without the hands
const hand = /^(hand|fingers|tips)([LR])$/, keep = skin.joints.filter((_, k) => !hand.test(bones[k])), names = keep.map(j => gltf.nodes[j].name), to = bones.map(name => names.indexOf(name.replace(hand, 'lowerArm$2')));
for (const n of gltf.nodes) if (n.children) { n.children = n.children.filter(c => !hand.test(gltf.nodes[c].name ?? '')); if (!n.children.length) delete n.children; }
const joint = read(mesh.attributes.JOINTS_0), weight = read(mesh.attributes.WEIGHTS_0), newJoint = new Uint8Array(order.length * 4), newWeight = new Float32Array(order.length * 4);
order.forEach((i, n) => {
  const sum = new Map(); for (let k = 0; k < 4; k++) { const w = weight[i * 4 + k], b = to[joint[i * 4 + k]]; if (w) sum.set(b, (sum.get(b) ?? 0) + w); }
  [...sum].sort((a, b) => b[1] - a[1]).forEach(([b, w], k) => { newJoint[n * 4 + k] = b; newWeight[n * 4 + k] = w; });
});
for (const [name, old] of Object.entries(mesh.attributes)) {
  if (name === 'JOINTS_0' || name === 'WEIGHTS_0') continue;
  const a = gltf.accessors[old], wide = width[a.type], data = read(old), less = new data.constructor(order.length * wide); order.forEach((i, n) => { for (let k = 0; k < wide; k++) less[n * wide + k] = data[i * wide + k]; });
  mesh.attributes[name] = write(less, a.componentType, a.type); if (a.normalized) gltf.accessors.at(-1).normalized = true;
}
mesh.attributes.JOINTS_0 = write(newJoint, 5121, 'VEC4'); mesh.attributes.WEIGHTS_0 = write(newWeight, 5126, 'VEC4'); mesh.indices = write(Uint32Array.from(kept, i => slot[i]), 5125, 'SCALAR');
skin.inverseBindMatrices = write(new Float32Array(bones.flatMap((name, k) => hand.test(name) ? [] : [...inverse.subarray(k * 16, k * 16 + 16)])), 5126, 'MAT4'); skin.joints = keep;

save(target);
for (const name of Object.keys(body.joints)) if (/^(fingers|tips|thumb|index|middle|ring|little)/.test(name)) delete body.joints[name];
writeFileSync(bodyFile, JSON.stringify(body));
console.log(`${gone} triangles of the hands are gone, ${kept.length / 3} stay on ${names.length} bones`);
