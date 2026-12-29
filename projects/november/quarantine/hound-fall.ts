// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Group, Object3D, Vector3 } from 'three';
import { measure, ragdoll, type Anatomy, type Block, type Joint, type Wall } from './ragdoll.ts';

type Point = [number, number, number];
const bones: number[] = [], joints: Joint[] = [], skin: Vector3[][] = [];
// Rounded contact surfaces in the local frame of each joint. The jaw follows the skull.
function part(bone: number, on: number, mass: number, centre: Point, half: Point,
  pitch: number, range: Point, side = 0) {
  bones.push(bone);
  joints.push({ bone: String(bone), on, mass, middle: [pitch, 0, 0], range, side,
    hold: side ? 42 : 9, lasts: side ? 1 : 1.4 });
  const points: Vector3[] = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    if (!x && !y && !z) continue;
    points.push(new Vector3(x, y, z).normalize().multiply(new Vector3(...half)).add(new Vector3(...centre)));
  }
  skin.push(points);
}
// Trunk, head, tail. The neck can whip and the muzzle can hit the floor separately.
part(0, -1, 24, [0, 0, -0.065], [0.166, 0.222, 0.52], 0, [0, 0, 0]);
part(1, 0, 4.3, [0, 0.052, 0.154], [0.123, 0.152, 0.147], 0.16, [0.86, 0.74, 0.52]);
skin[1]!.push(new Vector3(0, -0.071, 0.346));
part(3, 0, 0.6, [0, -0.265, -0.109], [0.062, 0.283, 0.089], 0.31, [0.96, 0.68, 0.53]);
for (const [i, side] of [-1, 1].entries()) {
  const k = 4 + i * 3, parent = bones.length;
  part(k, 0, 2.4, [0, -0.14, 0], [0.072, 0.183, 0.095], 0.24, [1.2, 0.4, 0.51], side);
  part(k+1, parent, 1, [0, -0.17, 0], [0.048, 0.178, 0.052], -0.91, [1.04, 0.24, 0.23], side);
  part(k+2, parent+1, 0.42, [0, -0.024, 0.04], [0.057, 0.044, 0.08], 0.71, [1.22, 0.32, 0.3], side);
}
for (const [i, side] of [-1, 1].entries()) {
  const k = 10 + i * 3, parent = bones.length;
  part(k, 0, 3.4, [0, -0.12, 0], [0.086, 0.16, 0.122], -0.52, [1.16, 0.48, 0.54], side);
  part(k+1, parent, 1.4, [0, -0.152, 0], [0.055, 0.147, 0.065], 1.1, [1.12, 0.21, 0.24], side);
  part(16+i, parent+1, 0.58, [0, -0.087, 0.02], [0.04, 0.104, 0.044], -0.76, [0.97, 0.21, 0.24], side);
  part(k+2, parent+2, 0.38, [0, -0.024, 0.04], [0.055, 0.044, 0.082], 0.21, [0.94, 0.32, 0.3], side);
}
const anatomy: Anatomy = {
  joints, head: 1, chest: 0, heavy: [0, 1, 3, 6, 9, 13],
  strangers: [[4, 7], [5, 8], [10, 14], [11, 15], [12, 16], [5, 1], [8, 1], [5, 10], [8, 14]],
};
const shapes = measure(bones.map(() => new Vector3()), skin, joints);
const up = new Vector3(0, 1, 0);
export type Surroundings = (model: Group) => { walls: Wall[]; blocks: Block[] };

/** Start from the exact stride or leap. Limb nodes are siblings, while head and tail hang from the trunk. */
export function collapseHound(model: Group, pose: Object3D[], velocity: Vector3, at: Vector3, flight: Vector3,
  through: boolean, side: number, surroundings?: Surroundings) {
  const { walls, blocks } = surroundings?.(model) ?? { walls: [{ n: up, d: 0 }], blocks: [] };
  const nodes = bones.map(index => pose[index]!);
  const build = shapes.map((shape, i) => {
    if (i < 3) return { ...shape, anchor: nodes[i]!.position.clone() };
    const parent = nodes[joints[i]!.on]!;
    const anchor = nodes[i]!.position.clone().sub(parent.position).applyQuaternion(parent.quaternion.clone().invert());
    return { ...shape, anchor };
  });
  const turns = nodes.map((node, i) => i < 3 ? node.quaternion.clone()
    : nodes[joints[i]!.on]!.quaternion.clone().invert().multiply(node.quaternion));
  const push = flight.clone().applyAxisAngle(up, -model.rotation.y).multiplyScalar(through ? 5.5 : 24);
  const speed = velocity.clone().applyAxisAngle(up, -model.rotation.y);
  speed.z *= 0.55;
  const doll = ragdoll(build, nodes[0]!.position, turns, speed,
    { at: model.worldToLocal(at.clone()), way: push, head: through },
    walls, through ? 0.045 : 0.076, side * 0.82, blocks, anatomy);
  // Lose support on the struck side. The other legs still carry some load for the first instant.
  doll.parts[0]!.w.z += 2.65 * side;
  for (const [i, joint] of joints.entries()) {
    const limb = doll.parts[i]!;
    if (joint.side && nodes[i]!.position.y < 0.13) limb.v.multiplyScalar(0.16);
    if (joint.side === -side) limb.w.x += i < 9 ? 2.8 : -2.2;
  }
  return (dt: number) => {
    const thud = doll.step(dt);
    for (const [i, node] of nodes.entries()) {
      if (i === 1 || i === 2) {
        doll.turn(i, node.quaternion);
      } else {
        const { q, x, centre } = doll.parts[i]!;
        node.quaternion.copy(q);
        node.position.copy(centre).applyQuaternion(q).negate().add(x);
      }
    }
    pose[2]!.rotation.x += (0.13 - pose[2]!.rotation.x) * (1 - Math.exp(-dt * 8));
    return { thud, still: doll.still };
  };
}
