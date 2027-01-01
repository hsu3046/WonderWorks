// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Lets the neck of the second body end exactly on the neck of the first one: the points beside the seam (seam.py) move onto it and
// take over how it faces and which bones carry it. The colours were matched by plain.py.
//   node tools/join.mjs first.glb second.glb joined.glb
import {Matrix3, Triangle, Vector3} from 'three';
import {overSeam as above} from '../src/rest.ts';
import {open} from './glb.mjs';

const [head, source, target] = process.argv.slice(2);
if (!target) { console.error('node tools/join.mjs first.glb second.glb joined.glb'); process.exit(1); }
/** Where the neck begins to give way, where it lies on the first one, and how far up points matter: metres above the seam. */
const FROM = -.011, TO = -.003, HIGH = .034;
const load = file => { const f = open(file), of = name => f.read(f.mesh.attributes[name]), turn = new Matrix3().setFromMatrix4(f.toRoom); return {...f, at: of('POSITION'), normal: of('NORMAL'), joint: of('JOINTS_0'), weight: of('WEIGHTS_0'), index: f.read(f.mesh.indices), names: f.skin.joints.map(j => f.gltf.nodes[j].name), turn}; };
const old = load(head), own = load(source), corner = (m, i) => new Vector3().fromArray(m.at, i * 3).applyMatrix4(m.toRoom), facing = (m, i) => new Vector3().fromArray(m.normal, i * 3).applyMatrix3(m.turn).normalize();

const near = []; for (let i = 0; i < old.index.length; i += 3) { const t = [...old.index.subarray(i, i + 3)], p = t.map(k => corner(old, k)); if (p.every(v => above(v) > -.02 && above(v) < HIGH + .02 && Math.abs(v.x) < .1)) near.push({t, shape: new Triangle(...p)}); }
const back = own.toRoom.clone().invert(), backTurn = own.turn.clone().invert(), hit = new Vector3(), share = new Vector3(); let moved = 0, most = 0;
for (let i = 0; i < own.at.length / 3; i++) {
  const p = corner(own, i), up = above(p); if (up < FROM || up > HIGH + .01 || Math.abs(p.x) > .1) continue;
  let best = 1, found; for (const n of near) { n.shape.closestPointToPoint(p, hit); const d = hit.distanceTo(p); if (d < best) { best = d; found = {n, p: hit.clone()}; } }
  const u = Math.min(1, (up - FROM) / (TO - FROM)), k = u * u * (3 - 2 * u); found.n.shape.getBarycoord(found.p, share); const parts = share.toArray(); if (up < .004) most = Math.max(most, best);
  const n = found.n.t.reduce((sum, c, e) => sum.addScaledVector(facing(old, c), parts[e]), new Vector3()).normalize();
  p.lerp(found.p, k).applyMatrix4(back).toArray(own.at, i * 3); facing(own, i).lerp(n, k).normalize().applyMatrix3(backTurn).normalize().toArray(own.normal, i * 3);
  const carried = new Map(), add = (name, w) => { if (w) carried.set(name, (carried.get(name) ?? 0) + w); };
  for (let e = 0; e < 4; e++) { add(own.names[own.joint[i * 4 + e]], own.weight[i * 4 + e] * (1 - k)); found.n.t.forEach((c, j) => add(old.names[old.joint[c * 4 + e]], old.weight[c * 4 + e] * parts[j] * k)); }
  const list = [...carried].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = list.reduce((s, [, w]) => s + w, 0);
  for (let e = 0; e < 4; e++) { own.joint[i * 4 + e] = list[e] ? own.names.indexOf(list[e][0]) : 0; own.weight[i * 4 + e] = list[e] ? list[e][1] / sum : 0; }
  moved++;
}
// The heat of the thighs had risen into the waist, on one side more than on the other: at every step the cloth there went over the belt.
let freed = 0; for (let i = 0; i < own.at.length / 3; i++) {
  const u = Math.max(0, Math.min(1, (corner(own, i).y - .9) / .08)), k = u * u * (3 - 2 * u); if (!k) continue; let loose = 0;
  for (let e = 0; e < 4; e++) if (/^thigh/.test(own.names[own.joint[i * 4 + e]])) { loose += own.weight[i * 4 + e] * k; own.weight[i * 4 + e] *= 1 - k; } if (!loose) continue; freed++;
  const hips = own.names.indexOf('hips'); let to = [0, 1, 2, 3].find(e => own.joint[i * 4 + e] === hips && own.weight[i * 4 + e] > 0); to ??= [0, 1, 2, 3].reduce((a, b) => own.weight[i * 4 + b] < own.weight[i * 4 + a] ? b : a);
  if (own.joint[i * 4 + to] !== hips) { loose += own.weight[i * 4 + to]; own.weight[i * 4 + to] = 0; own.joint[i * 4 + to] = hips; } own.weight[i * 4 + to] += loose;
}
for (const [name, data, like, type] of [['POSITION', own.at, 5126, 'VEC3'], ['NORMAL', own.normal, 5126, 'VEC3'], ['JOINTS_0', own.joint, own.gltf.accessors[own.mesh.attributes.JOINTS_0].componentType, 'VEC4'], ['WEIGHTS_0', own.weight, 5126, 'VEC4']]) own.mesh.attributes[name] = own.write(data, like, type);
own.save(target); console.log(`${moved} points of the neck joined; at the seam the farthest had to go ${(most * 1000).toFixed(1)} mm; ${freed} points of the waist let go of the thighs`);
