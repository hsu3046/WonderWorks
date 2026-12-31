// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Both hands on the solved joints: skin, and nails in the colour of the shoes.
import {Bone, BufferAttribute, BufferGeometry, Group, Matrix4, MeshPhysicalMaterial, MeshStandardMaterial, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3} from 'three';
import {makeNails, makeSkin, names, type Drawn} from './hand.ts';
import {boneIndex, Rig} from './rig.ts';

/** The drawn left hand as it lay in the modelled pose, or its picture in a mirror. */
function lay({geometry, joint, weight}: Drawn, side: 0 | 1): BufferGeometry {
  const {wrist, along, ahead, palm} = Rig.hands[side]!, g = new BufferGeometry(), v = new Vector3(), turned = (p: Vector3): Vector3 => new Vector3().addScaledVector(along, p.x).addScaledVector(ahead, p.y).addScaledVector(palm, p.z);
  for (const name of ['position', 'normal'] as const) {
    const from = geometry.getAttribute(name), to = new Float32Array(from.count * 3); for (let i = 0; i < from.count; i++) { const p = turned(v.fromBufferAttribute(from, i)); if (name === 'position') p.add(wrist); p.toArray(to, i * 3); }
    g.setAttribute(name, new BufferAttribute(to, 3));
  }
  g.setAttribute('color', geometry.getAttribute('color')); g.setAttribute('skinIndex', new Uint16BufferAttribute(joint, 4)); g.setAttribute('skinWeight', new BufferAttribute(weight, 4));
  const index = [...geometry.index!.array]; if (side) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1]!, index[i]!]; g.setIndex(index); return g;
}

export class Hands extends Group {
  private readonly bones: {bone: Bone; of: number}[] = [];
  constructor() {
    super();
    const skin = new MeshStandardMaterial({vertexColors: true, roughness: .52}), varnish = new MeshPhysicalMaterial({color: 0xa80e14, roughness: .3, clearcoat: 1, clearcoatRoughness: .08}), drawn = [[makeSkin(), skin], [makeNails(), varnish]] as const;
    for (const side of [0, 1] as const) {
      const tag = side ? 'R' : 'L', own = ['lowerArm', 'hand', ...names.flatMap(name => [name, `${name}Mid`, `${name}Last`])].map(name => { const bone = new Bone(); bone.name = name + tag; return {bone, of: boneIndex.get(name + tag)!}; });
      const skeleton = new Skeleton(own.map(({bone}) => bone), own.map(({of}) => { const p = Rig.pivots[of]!; return new Matrix4().makeTranslation(-p.x, -p.y, -p.z); }));
      this.bones.push(...own); this.add(...own.map(({bone}) => bone));
      for (const [what, material] of drawn) { const mesh = new SkinnedMesh(lay(what, side), material); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.bind(skeleton, new Matrix4()); this.add(mesh); }
    }
  }
  show(rig: Rig): void { for (const {bone, of} of this.bones) { bone.position.copy(rig.place[of]!); bone.quaternion.copy(rig.turn[of]!); } }
}
