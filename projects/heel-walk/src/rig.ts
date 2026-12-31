// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Puts the solved joints on the modelled body. Every bone is placed by itself: where its joint is now, and how far
// it has turned from the pose in which the body was modelled. The smallest such turn never twists a limb.
import {Quaternion, Vector3} from 'three';
import {read, readExtra, type Joint, type Walk} from './gait.ts';
import {chains, SCALE, shapes, THUMB, type Shape} from './hand.ts';
import {mix} from './signal.ts';
import {ankle, rest} from './rest.ts';

const sides = ['L', 'R'] as const;
/** By how many seconds each digit trails the hand. */
const digits = [{name: 'thumb', late: 0}, {name: 'index', late: .016}, {name: 'middle', late: .04}, {name: 'ring', late: .062}, {name: 'little', late: .084}] as const;
/** The three bones of a digit, from the palm to the tip. */
const PARTS = ['', 'Mid', 'Last'] as const;
const BONES = ['hips', 'spine', 'chest', 'neck', 'head', ...sides.flatMap(s =>
  ['shoulder', 'upperArm', 'lowerArm', 'hand', ...digits.flatMap(({name}) => PARTS.map(part => name + part)), 'thigh', 'shin', 'foot', 'toe'].map(n => n + s).concat(`lowerArm${s}Half`, `shin${s}Half`))] as const;
export const boneIndex = new Map(BONES.map((name, i) => [name as string, i]));

const bends = ({thumb, fingers}: Shape, digit: number): readonly number[] => (digit ? fingers[digit - 1]! : thumb).bend;
const down = new Vector3(0, -1, 0);
/** Turns a limb from the direction it was modelled in to hanging straight down, where the solver starts. */
const settle = (from: Vector3, to: Vector3): Quaternion => new Quaternion().setFromUnitVectors(to.clone().sub(from).normalize(), down);
const limb = sides.map(s => {
  const wrist = rest(`hand${s}`), along = rest(`handEnd${s}`).sub(wrist).normalize();
  // The palm looks at the floor in the modelled pose, and the thumb ahead. The right hand is the left one in a mirror.
  const palm = down.clone().addScaledVector(along, -down.dot(along)).normalize(), ahead = palm.clone().cross(along).multiplyScalar(s === 'L' ? 1 : -1);
  const inRoom = (p: Vector3): Vector3 => wrist.clone().addScaledVector(along, p.x * SCALE).addScaledVector(ahead, p.y * SCALE).addScaledVector(palm, p.z * SCALE);
  const elbow = rest(`lowerArm${s}`);
  return {
    elbow, upperArm: settle(rest(`upperArm${s}`), rest(`lowerArm${s}`)), lowerArm: settle(rest(`lowerArm${s}`), wrist), hand: settle(wrist, rest(`handEnd${s}`)),
    thigh: settle(rest(`thigh${s}`), rest(`shin${s}`)), shin: settle(rest(`shin${s}`), ankle(s)),
    wrist, along, ahead, palm,
    digits: chains.map(({points}, i) => {
      const joints = points.map(inRoom), steps = joints.slice(1).map((p, k) => p.clone().sub(joints[k]!)), ways = steps.map(p => p.clone().normalize()), [first, second, third] = ways as [Vector3, Vector3, Vector3];
      const inHand = (x: number, y: number, z: number): Vector3 => new Vector3().addScaledVector(along, x).addScaledVector(ahead, y).addScaledVector(palm, z), knuckle = joints[0]!.clone().sub(wrist);
      // A finger bends in the plane in which the sample was bent already. The right hand is a mirror, so its angles count the other way.
      const mirrored = s === 'L' ? 1 : -1, hinge = (i ? first.clone().cross(second) : second.clone().cross(inHand(THUMB.x, THUMB.y, THUMB.z))).normalize();
      const angle = (a: Vector3, b: Vector3): number => Math.atan2(a.clone().cross(b).dot(hinge), a.dot(b)) * 180 / Math.PI;
      const had = [i ? Math.asin(first.dot(palm)) * 180 / Math.PI : 0, angle(first, second), angle(second, third)] as const;
      const opened = ({way}: {way: readonly [number, number, number]}): {axis: Vector3; angle: number} => { const to = inHand(...way).normalize(); return {axis: first.clone().cross(to).normalize(), angle: first.angleTo(to) * 180 / Math.PI}; };
      return {steps, joints, knuckle, hinge, had, aside: palm.clone().multiplyScalar(mirrored), easy: opened(shapes.easy.thumb), cup: opened(shapes.cup.thumb), splay: i ? Math.atan2(first.dot(ahead), first.dot(along)) * 180 / Math.PI : 0};
    }),
  };
});
const pivots = BONES.map(name => {
  for (const [side, s] of sides.entries()) for (const [i, {name: of}] of digits.entries()) for (const [k, part] of PARTS.entries()) if (name === of + part + s) return limb[side]!.digits[i]!.joints[k]!;
  const base = name.replace('Half', '');
  // The collar bone turns about the shoulder joint, and nothing of the model is left below the hem.
  return rest(base.replace('shoulder', 'upperArm').replace(/foot|toe/, 'shin'));
});
const degrees = (axis: Vector3, angle: number): Quaternion => new Quaternion().setFromAxisAngle(axis, angle * Math.PI / 180);
const lean = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -9 * Math.PI / 180);

export class Rig {
  /** For every bone the place of its joint and its turn from the modelled pose. */
  readonly place = BONES.map(() => new Vector3());
  readonly turn = BONES.map(() => new Quaternion());
  /** The same as rows of a 3 × 4 matrix that moves a modelled point to where it is now. */
  readonly move = new Float64Array(BONES.length * 12);
  static readonly pivots: readonly Vector3[] = pivots;
  /** Where the hands were in the modelled pose, and which way they lay: along the fingers, towards the thumb and out of the palm. */
  static readonly hands = limb.map(({wrist, along, ahead, palm, elbow}) => ({wrist, along, ahead, palm, /** Turns the hand's own piece of forearm into the line of the modelled one. */ straight: new Quaternion().setFromUnitVectors(along, wrist.clone().sub(elbow).normalize())}));
  private readonly p = new Vector3();
  private readonly q = new Quaternion();

  private put(name: string, p: Vector3, q: Quaternion): Quaternion {
    const i = boneIndex.get(name)!; this.place[i]!.copy(p); return this.turn[i]!.copy(q);
  }
  private joint(walk: Walk, name: Joint, t: number): void { read(walk, name, t, this.p, this.q); }

  pose(walk: Walk, t: number): void {
    const {p, q} = this;
    this.joint(walk, 'pelvis', t); this.put('hips', p, q);
    this.joint(walk, 'waist', t); this.put('spine', p, q);
    this.joint(walk, 'chest', t); const chest = this.put('chest', p, q);
    this.joint(walk, 'neck', t); this.put('neck', p, q.multiply(lean));
    this.joint(walk, 'head', t); this.put('head', p, q);
    sides.forEach((s, side) => {
      const set = limb[side]!;
      this.joint(walk, `upperArm${s}`, t); const upper = this.put(`upperArm${s}`, p, q.multiply(set.upperArm));
      this.put(`shoulder${s}`, p, new Quaternion().slerpQuaternions(chest, upper, .35));
      this.joint(walk, `forearm${s}`, t); const lower = this.put(`lowerArm${s}`, p, q.multiply(set.lowerArm));
      this.put(`lowerArm${s}Half`, p, new Quaternion().slerpQuaternions(upper, lower, .5));
      this.joint(walk, `hand${s}`, t); const hand = this.put(`hand${s}`, p, q.multiply(set.hand));
      digits.forEach(({name, late}, i) => {
        const d = set.digits[i]!, then = Math.max(0, t - late), curl = Math.max(0, readExtra(walk, `curl${s}`, then)), cup = readExtra(walk, `cup${s}`, then), at = d.knuckle.clone().applyQuaternion(hand).add(p), turned = hand.clone();
        if (i) turned.multiply(degrees(d.aside, mix(shapes.easy.fingers[i - 1]!.side, shapes.cup.fingers[i - 1]!.side, cup) - d.splay));
        else { const close = readExtra(walk, `thumb${s}`, then); turned.multiply(degrees(d.easy.axis, d.easy.angle * close).slerp(degrees(d.cup.axis, d.cup.angle * close), cup)); }
        const easy = bends(shapes.easy, i), round = bends(shapes.cup, i);
        PARTS.forEach((part, k) => { if (i || k) turned.multiply(degrees(d.hinge, mix(easy[k]!, round[k]!, cup) * curl - d.had[k]!)); this.put(name + part + s, at, turned); at.add(d.steps[k]!.clone().applyQuaternion(turned)); });
      });
      this.joint(walk, `thigh${s}`, t); const thigh = this.put(`thigh${s}`, p, q.multiply(set.thigh));
      this.joint(walk, `shin${s}`, t); const shin = this.put(`shin${s}`, p, q.multiply(set.shin));
      this.put(`foot${s}`, p, shin); this.put(`toe${s}`, p, shin);
      this.put(`shin${s}Half`, p, new Quaternion().slerpQuaternions(thigh, shin, .5));
    });
    this.place.forEach((at, i) => {
      const {x, y, z, w} = this.turn[i]!, o = pivots[i]!, m = this.move, k = i * 12;
      m[k] = 1 - 2 * (y * y + z * z); m[k + 1] = 2 * (x * y - z * w); m[k + 2] = 2 * (x * z + y * w);
      m[k + 4] = 2 * (x * y + z * w); m[k + 5] = 1 - 2 * (x * x + z * z); m[k + 6] = 2 * (y * z - x * w);
      m[k + 8] = 2 * (x * z - y * w); m[k + 9] = 2 * (y * z + x * w); m[k + 10] = 1 - 2 * (x * x + y * y);
      for (const [row, start] of [at.x, at.y, at.z].entries()) { const r = k + row * 4; m[r + 3] = start - m[r]! * o.x - m[r + 1]! * o.y - m[r + 2]! * o.z; }
    });
  }

  /** Move a modelled point with one bone. */
  carry(bone: number, p: Vector3, to: {[i: number]: number}, at: number): void {
    const m = this.move, k = bone * 12;
    for (let r = 0; r < 3; r++) { const i = k + r * 4; to[at + r] = m[i]! * p.x + m[i + 1]! * p.y + m[i + 2]! * p.z + m[i + 3]!; }
  }
  /** Move a point, or with `turnOnly` a direction, that several bones share. */
  blend(p: Vector3, bones: readonly (readonly [number, number])[], to: {[i: number]: number}, at: number, turnOnly = false): void {
    let x = 0, y = 0, z = 0; const m = this.move, one = turnOnly ? 0 : 1;
    for (const [bone, w] of bones) {
      const k = bone * 12;
      x += w * (m[k]! * p.x + m[k + 1]! * p.y + m[k + 2]! * p.z + one * m[k + 3]!);
      y += w * (m[k + 4]! * p.x + m[k + 5]! * p.y + m[k + 6]! * p.z + one * m[k + 7]!);
      z += w * (m[k + 8]! * p.x + m[k + 9]! * p.y + m[k + 10]! * p.z + one * m[k + 11]!);
    }
    to[at] = x; to[at + 1] = y; to[at + 2] = z;
  }
}
