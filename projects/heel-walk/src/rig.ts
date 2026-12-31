// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Puts the solved joints on the modelled body. Every bone is placed by itself: where its joint is now, and how far
// it has turned from the pose in which the body was modelled. The smallest such turn never twists a limb.
import {Quaternion, Vector3} from 'three';
import {read, readExtra, type Joint, type Walk} from './gait.ts';
import {ankle, rest} from './rest.ts';

const sides = ['L', 'R'] as const;
/**
 * A hand at rest, in degrees: how far each finger bends at the knuckle and at its middle joint, and how far it moves
 * sideways to its neighbours. The little finger bends most. `late` is by how many seconds it trails the hand.
 */
const digits = [
  {name: 'thumb', bend: 12, tip: 18, side: 27, late: 0}, {name: 'index', bend: 15, tip: 19, side: 5, late: .012}, {name: 'middle', bend: 18, tip: 22, side: 1.5, late: .03},
  {name: 'ring', bend: 21, tip: 25, side: 0, late: .046}, {name: 'little', bend: 24, tip: 28, side: -4.5, late: .062},
] as const;
const BONES = ['hips', 'spine', 'chest', 'neck', 'head', ...sides.flatMap(s =>
  ['shoulder', 'upperArm', 'lowerArm', 'hand', ...digits.flatMap(({name}) => [name, `${name}Tip`]), 'thigh', 'shin', 'foot', 'toe'].map(n => n + s).concat(`lowerArm${s}Half`, `shin${s}Half`))] as const;
export const boneIndex = new Map(BONES.map((name, i) => [name as string, i]));

const down = new Vector3(0, -1, 0), up = new Vector3(0, 1, 0);
/** Turns a limb from the direction it was modelled in to hanging straight down, where the solver starts. */
const settle = (from: Vector3, to: Vector3): Quaternion => new Quaternion().setFromUnitVectors(to.clone().sub(from).normalize(), down);
const limb = sides.map(s => {
  const wrist = rest(`hand${s}`), along = rest(`handEnd${s}`).sub(wrist).normalize();
  // The palm looks at the floor in the modelled pose. Fingers close towards it.
  const palm = down.clone().addScaledVector(along, -down.dot(along)).normalize();
  // Across the hand from the thumb to the little finger.
  const across = rest(`little${s}`).sub(rest(`index${s}`)); across.addScaledVector(along, -across.dot(along)).addScaledVector(palm, -across.dot(palm)).normalize();
  return {
    upperArm: settle(rest(`upperArm${s}`), rest(`lowerArm${s}`)), lowerArm: settle(rest(`lowerArm${s}`), wrist), hand: settle(wrist, rest(`handEnd${s}`)),
    thigh: settle(rest(`thigh${s}`), rest(`shin${s}`)), shin: settle(rest(`shin${s}`), ankle(s)),
    digits: digits.map(({name}, i) => {
      const knuckle = rest(name + s), middle = rest(`${name}Tip${s}`), end = rest(`${name}End${s}`), towards = middle.clone().sub(knuckle).normalize(), last = end.sub(middle).normalize();
      // The thumb moves across the palm, the fingers straight into it.
      const into = i ? palm : palm.clone().addScaledVector(across, .5).normalize();
      return {knuckle: knuckle.clone().sub(wrist), middle: middle.sub(knuckle), bend: towards.clone().cross(into).normalize(), tip: last.cross(into).normalize(), side: towards.cross(across).normalize()};
    }),
  };
});
const pivots = BONES.map(name => {
  const base = name.replace('Half', '');
  // The collar bone turns about the shoulder joint, and nothing of the model is left below the hem.
  return rest(base.replace('shoulder', 'upperArm').replace(/foot|toe/, 'shin'));
});
/** The hands of the model came out large for her arms. Everything beyond the wrist is drawn at this share of its size. */
const HAND = .74;
/** Metres by which the smaller hand sits deeper in its sleeve, so that the cuff still covers the wrist. */
const TUCK = .013;
const size = BONES.map(name => name.startsWith('hand') || digits.some(d => name.startsWith(d.name)) ? HAND : 1);
const degrees = (axis: Vector3, angle: number): Quaternion => new Quaternion().setFromAxisAngle(axis, angle * Math.PI / 180);
const lean = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -9 * Math.PI / 180);

export class Rig {
  /** For every bone the place of its joint and its turn from the modelled pose. */
  readonly place = BONES.map(() => new Vector3());
  readonly turn = BONES.map(() => new Quaternion());
  /** How large it is drawn. */
  static readonly size: readonly number[] = size;
  /** The same as rows of a 3 × 4 matrix that moves a modelled point to where it is now. */
  readonly move = new Float64Array(BONES.length * 12);
  static readonly pivots: readonly Vector3[] = pivots;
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
      this.joint(walk, `forearm${s}`, t); const tuck = up.clone().applyQuaternion(q).multiplyScalar(TUCK), lower = this.put(`lowerArm${s}`, p, q.multiply(set.lowerArm));
      this.put(`lowerArm${s}Half`, p, new Quaternion().slerpQuaternions(upper, lower, .5));
      this.joint(walk, `hand${s}`, t); p.add(tuck); const hand = this.put(`hand${s}`, p, q.multiply(set.hand));
      digits.forEach(({name, bend, tip, side: aside, late}, i) => {
        const d = set.digits[i]!, curl = readExtra(walk, `curl${s}`, Math.max(0, t - late));
        const knuckle = d.knuckle.clone().multiplyScalar(HAND).applyQuaternion(hand).add(p);
        const first = this.put(name + s, knuckle, hand.clone().multiply(degrees(d.side, aside * (.6 + .4 * curl))).multiply(degrees(d.bend, bend * curl)));
        this.put(`${name}Tip${s}`, d.middle.clone().multiplyScalar(HAND).applyQuaternion(first).add(knuckle), first.clone().multiply(degrees(d.tip, tip * curl)));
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
      if (size[i] !== 1) for (let n = 0; n < 11; n++) if (n % 4 < 3) m[k + n] = m[k + n]! * size[i]!;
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
