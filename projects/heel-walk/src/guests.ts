// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Four standing people learn to sit. Every way to sit is worked out once from their bones and then stays as it is.
import {BoxGeometry, BufferAttribute, BufferGeometry, Matrix4, Mesh, Quaternion, Vector3, type MeshStandardMaterial, type Object3D, type Texture} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mix, ramp} from './signal.ts';

type Triple = readonly [number, number, number];
export interface Bones {bones: string[]; head: Record<string, Triple>; tail: Record<string, Triple>; parent: Record<string, string | null>; scale: number; tones: {skin: number; hair: number; cloth: number}; /** Eyes: how far from the middle and how high; and how high the mouth is, from the joint of the head. */ face: Triple}
export interface Guest {geometry: BufferGeometry; bones: Bones; map: Texture; relief: Texture}

/** Metres and directions for a guest at the origin who looks along +z. The left side is given; the right one follows it unless it differs. */
interface Leg {thigh: Triple; calf: Triple; foot: Triple}
interface Arm {wrist: Triple; elbow: Triple; hand: Triple; /** Degrees by which the palm turns down. */ palm: number}
interface Sitting {/** How far hips, waist, chest, neck and head lean forward, in degrees. */ lean: readonly [number, number, number, number, number]; legs: readonly [Leg, Leg?]; arms: readonly [Arm, Arm?]}

const flat: Leg = {thigh: [.13, -.05, 1], calf: [.03, -1, .02], foot: [.12, -.36, 1]};
const under: Leg = {thigh: [-.02, -.07, 1], calf: [-.03, -1, .1], foot: [.05, -.36, 1]}, over: Leg = {thigh: [-.3, .2, 1], calf: [-.3, -1, .36], foot: [-.22, -.62, 1]};
/** Ways to film her, and where the phone is then: in both hands, in one, lying across, and above the heads in front. */
export const phones = {film: [0, 1.165, .352], single: [-.045, 1.15, .375], across: [0, 1.15, .36], aloft: [0, 1.4, .33]} satisfies Record<string, Triple>;
export type Filming = keyof typeof phones;
const sittings = {
  lap: {lean: [-8, 5, 6, 4, -3], legs: [flat], arms: [{wrist: [.075, .69, .2], elbow: [.7, 0, -.8], hand: [-.62, -.3, .72], palm: 80}]},
  crossed: {lean: [-10, 5, 7, 4, -3], legs: [under, over], arms: [{wrist: [.1, .73, .27], elbow: [.7, 0, -.8], hand: [-.75, -.2, .6], palm: 80}, {wrist: [.02, .8, .23], elbow: [.8, -.1, -.6], hand: [-.5, -.25, .8], palm: 85}]},
  film: {lean: [-5, 3, 4, 2, -2], legs: [flat], arms: [{wrist: [.07, 1.07, .29], elbow: [.55, -1, 0], hand: [-.3, .9, .4], palm: 0}]},
  single: {lean: [-9, 5, 6, 3, -2], legs: [under, over], arms: [{wrist: [.06, .7, .22], elbow: [.7, 0, -.8], hand: [-.62, -.3, .72], palm: 80}, {wrist: [.075, 1.05, .32], elbow: [.5, -1, 0], hand: [-.2, .93, .36], palm: 0}]},
  across: {lean: [-3, 4, 6, 2, -3], legs: [flat], arms: [{wrist: [.115, 1.06, .3], elbow: [.7, -1, 0], hand: [-.25, .9, .38], palm: 0}]},
  aloft: {lean: [-4, 1, 1, 0, -6], legs: [flat], arms: [{wrist: [.07, 1.3, .27], elbow: [.8, -.7, .2], hand: [-.3, .9, .4], palm: 0}]},
  forward: {lean: [10, 14, 14, -10, -18], legs: [{thigh: [.24, -.05, 1], calf: [0, -1, -.06], foot: [.2, -.36, 1]}], arms: [{wrist: [.045, .74, .43], elbow: [.45, -1, -.2], hand: [-.55, -.3, .75], palm: 35}]},
  folded: {lean: [-13, 5, 6, 6, -2], legs: [under, over], arms: [{wrist: [-.02, .87, .17], elbow: [.75, -.7, .1], hand: [-.85, .1, -.5], palm: 100}, {wrist: [-.03, .92, .16], elbow: [.75, -.7, .1], hand: [-.85, -.05, -.55], palm: 100}]},
  thinking: {lean: [-4, 6, 9, 4, -4], legs: [under, over], arms: [{wrist: [-.06, .84, .2], elbow: [.9, -.6, .2], hand: [-.95, .05, .1], palm: 40}, {wrist: [.05, 1.05, .19], elbow: [.1, -1, .35], hand: [-.2, .93, -.28], palm: -30}]},
} satisfies Record<string, Sitting>;
export type Way = keyof typeof sittings;
export type Cut = 'own' | 'bob' | 'long';

const HIP = .55, X = new Vector3(1, 0, 0), RAD = Math.PI / 180;

/** Hair that falls from under the hair on the head, open in front. Its place is that of the standing head. */
function hairOf(cut: 'bob' | 'long', joint: Vector3, top: Vector3): BufferGeometry {
  const round = 22, down = 14, at: number[] = [], index: number[] = [], long = cut === 'bob' ? .155 : .31, middle = joint.clone().add(new Vector3(0, (top.y - joint.y) * .62, .004));
  for (let j = 0; j <= down; j++) for (let i = 0; i <= round; i++) {
    const v = j / down, over = Math.min(1, v / .42), below = Math.max(0, (v - .42) / .58), open = mix(180, 106, ramp(over, .55, 1)), a = mix(-open, open, i / round) * RAD, bend = over * Math.PI / 2, edge = Math.abs(i / round - .5) * 2;
    const wave = 1 + .035 * Math.sin(i * 2.3 + j * .5) * below, in_ = mix(.8, cut === 'bob' ? 1.02 + .12 * Math.sin(below * 2.2) - .2 * below ** 3 : 1 + .08 * Math.sin(below * 2.4) - .22 * below ** 2 * Math.abs(Math.sin(a)), ramp(over, .6, 1));
    const r = Math.sin(bend) * in_ * wave; at.push(middle.x + Math.sin(a) * r * .094, middle.y + Math.cos(bend) * .1 - below * long * mix(1, .82, edge ** 3), middle.z - Math.cos(a) * r * (Math.cos(a) > 0 ? .124 : .102));
    if (i && j) { const n = j * (round + 1) + i; index.push(n - round - 2, n - 1, n - round - 1, n - round - 1, n - 1, n); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}

/** One person in one way of sitting. `part` tells the shader what is skin, legs, shoes and added hair. `nod` says how much a point turns with the head, and whether hair grows there: not in the face (0), surely on the crown (1). `spot` is the place on the standing head, where the shader paints eyes and a mouth. */
export function seated({geometry: from, bones: rig}: Guest, way: Way, cut: Cut): {geometry: BufferGeometry; pivot: Vector3} {
  const {lean, legs, arms}: Sitting = sittings[way], turned = new Map<string, Quaternion>(), placed = new Map<string, Matrix4>(), start = (bone: string): Vector3 => new Vector3(...rig.head[bone]!), end = (bone: string): Vector3 => new Vector3(...rig.tail[bone]!);
  const joint = (bone: string): Vector3 => { const parent = rig.parent[bone]; return parent ? start(bone).applyMatrix4(placed.get(parent)!) : new Vector3(0, HIP + start('hips').y - start('thighL').y, -.02); };
  const put = (bone: string, q: Quaternion): void => { const p = joint(bone), a = start(bone); turned.set(bone, q); placed.set(bone, new Matrix4().compose(p, q, new Vector3(1, 1, 1)).multiply(new Matrix4().makeTranslation(-a.x, -a.y, -a.z))); };
  /** The smallest turn that brings a bone into a direction, and a twist about it. */
  const aim = (bone: string, way_: Vector3, twist = 0): void => { const to = way_.clone().normalize(); put(bone, new Quaternion().setFromAxisAngle(to, twist).multiply(new Quaternion().setFromUnitVectors(end(bone).sub(start(bone)).normalize(), to))); };
  let sum = 0; (['hips', 'waist', 'chest', 'neck', 'head'] as const).forEach((bone, i) => { sum += lean[i]!; put(bone, new Quaternion().setFromAxisAngle(X, sum * RAD)); });
  for (const [side, tag] of [[1, 'L'], [-1, 'R']] as const) {
    const leg = (side < 0 && legs[1]) || legs[0], arm = (side < 0 && arms[1]) || arms[0], of = ([x, y, z]: Triple): Vector3 => new Vector3(side * x, y, z);
    for (const [bone, to] of [['thigh', leg.thigh], ['calf', leg.calf], ['foot', leg.foot]] as const) aim(bone + tag, of(to));
    const shoulder = joint('arm' + tag), upper = start('arm' + tag).distanceTo(start('fore' + tag)), lower = start('fore' + tag).distanceTo(start('hand' + tag)), goal = of(arm.wrist), along = goal.clone().sub(shoulder), far = Math.min(along.length(), (upper + lower) * .995);
    along.normalize(); const near = (upper ** 2 - lower ** 2 + far ** 2) / (2 * far), out = Math.sqrt(Math.max(0, upper ** 2 - near ** 2)), bend = of(arm.elbow); bend.addScaledVector(along, -bend.dot(along)).normalize();
    const elbow = shoulder.clone().addScaledVector(along, near).addScaledVector(bend, out); aim('arm' + tag, elbow.sub(shoulder)); aim('fore' + tag, goal.sub(joint('fore' + tag)), side * arm.palm * .55 * RAD); aim('hand' + tag, of(arm.hand), side * arm.palm * RAD);
  }
  if (rig.bones.includes('jaw')) put('jaw', turned.get('head')!.clone());

  const position = from.getAttribute('position'), normal = from.getAttribute('normal'), uv = from.getAttribute('uv'), joints = from.getAttribute('skinIndex'), weights = from.getAttribute('skinWeight'), n = position.count;
  const share: Record<string, number> = {head: 1, jaw: 1, neck: .5, chest: .1, waist: .03}, skin = new Set(['head', 'jaw', 'handL', 'handR']), lower = new Set(['thighL', 'thighR', 'calfL', 'calfR', 'footL', 'footR', 'hips']);
  const p = new Float32Array(n * 3), q = new Float32Array(n * 3), part = new Float32Array(n * 4), nod = new Float32Array(n * 2), spot = new Float32Array(n * 3), root = start('head'), eye = rig.face[1], a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3();
  for (let i = 0; i < n; i++) {
    a.set(0, 0, 0); b.set(0, 0, 0); c.fromBufferAttribute(position, i).multiplyScalar(rig.scale); const facing = new Vector3().fromBufferAttribute(normal, i); let whole = 0;
    for (let k = 0; k < 4; k++) {
      const w = weights.getComponent(i, k); if (!w) continue; const bone = rig.bones[joints.getComponent(i, k)]!; whole += w;
      a.addScaledVector(d.copy(c).applyMatrix4(placed.get(bone)!), w); b.addScaledVector(d.copy(facing).applyQuaternion(turned.get(bone)!), w);
      nod[i * 2]! += w * (share[bone] ?? 0); if (skin.has(bone) || (bone === 'neck' && c.y > rig.head.head![1] - .055 && Math.hypot(c.x, c.z - rig.head.head![2]) < .066)) part[i * 4]! += w; if (lower.has(bone)) part[i * 4 + 1]! += w; if (bone.startsWith('foot')) part[i * 4 + 2]! += w;
    }
    c.sub(root).toArray(spot, i * 3); const oval = (c.x / .066) ** 2 + ((c.y - eye + .02) / .092) ** 2, crown = Math.max(ramp(c.y, eye + .08, eye + .115), ramp(-c.z, .035, .06) * ramp(c.y, eye - .035, eye - .005), ramp(oval, 1.25, 1.6) * ramp(c.y, eye + .01, eye + .035)); nod[i * 2 + 1] = Math.max(crown, c.y < eye - .095 ? 0 : .5 * Math.max(ramp(oval, .8, 1.2), ramp(.05 - c.z, 0, .03)));
    a.divideScalar(whole).toArray(p, i * 3); b.normalize().toArray(q, i * 3);
  }
  const body = new BufferGeometry(); body.setAttribute('position', new BufferAttribute(p, 3)); body.setAttribute('normal', new BufferAttribute(q, 3)); body.setAttribute('uv', new BufferAttribute(Float32Array.from({length: n * 2}, (_, i) => uv.getComponent(i >> 1, i & 1)), 2));
  body.setAttribute('part', new BufferAttribute(part, 4)); body.setAttribute('nod', new BufferAttribute(nod, 2)); body.setAttribute('spot', new BufferAttribute(spot, 3)); const old = from.getIndex()!; body.setIndex(new BufferAttribute(Uint16Array.from(old.array), 1));
  const pivot = joint('head'); if (cut === 'own') return {geometry: body, pivot};
  const hair = hairOf(cut, start('head'), end('head')).applyMatrix4(placed.get('head')!), m = hair.getAttribute('position').count; hair.setIndex(new BufferAttribute(Uint16Array.from(hair.getIndex()!.array), 1));
  hair.setAttribute('uv', new BufferAttribute(Float32Array.from({length: m * 2}, (_, i) => i % 2 ? Math.floor((i >> 1) / 23) / 14 : (i >> 1) % 23 / 22), 2)); hair.setAttribute('part', new BufferAttribute(Float32Array.from({length: m * 4}, (_, i) => +(i % 4 === 3)), 4)); hair.setAttribute('nod', new BufferAttribute(new Float32Array(m * 2).fill(1), 2)); hair.setAttribute('spot', new BufferAttribute(new Float32Array(m * 3), 3));
  return {geometry: mergeGeometries([body, hair]), pivot};
}

/** A plain chair, with the same data as a guest. */
export function chair(): BufferGeometry {
  const box = (w: number, h: number, l: number, x: number, y: number, z: number): BufferGeometry => { const g = new BoxGeometry(w, h, l); g.translate(x, y, z); return g; }, parts = [box(.44, .025, .43, 0, .445, .02), box(.42, .3, .02, 0, .72, -.22)];
  for (const s of [-1, 1]) parts.push(box(.02, .86, .02, s * .2, .43, -.215), box(.02, .44, .02, s * .2, .22, .21));
  const g = mergeGeometries(parts), n = g.getAttribute('position').count; g.setAttribute('part', new BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('nod', new BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('spot', new BufferAttribute(new Float32Array(n * 3), 3)); return g;
}

/** The four people out of their file. */
export function people(scene: Object3D): Guest[] {
  const found: Guest[] = [];
  scene.traverse(o => { if (!(o instanceof Mesh)) return; const {map, normalMap} = o.material as MeshStandardMaterial; if (!map || !normalMap) throw new Error('A guest has no picture'); found.push({geometry: o.geometry as BufferGeometry, bones: o.userData as Bones, map, relief: normalMap}); });
  if (found.length !== 4) throw new Error(`Four guests are expected, not ${found.length}`);
  return found;
}
