// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Both hands on the solved joints: skin, and nails in the colour of the shoes. The right one is the left one in a mirror.
import {Bone, BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Skeleton, SkinnedMesh, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {names, SCALE} from './hand.ts';
import {boneIndex, Rig} from './rig.ts';

/** The left hand as it lay in the sample, put on the wrist of the modelled body. */
function lay(from: Mesh<BufferGeometry>, side: 0 | 1): BufferGeometry {
  const {wrist, along, ahead, palm} = Rig.hands[side]!, g = new BufferGeometry(), v = new Vector3(), turned = (p: Vector3): Vector3 => new Vector3().addScaledVector(along, p.x).addScaledVector(ahead, p.y).addScaledVector(palm, p.z);
  for (const name of ['position', 'normal'] as const) {
    const old = from.geometry.getAttribute(name), to = new Float32Array(old.count * 3);
    for (let i = 0; i < old.count; i++) { v.fromBufferAttribute(old, i); if (name === 'position') v.applyMatrix4(from.matrixWorld).multiplyScalar(SCALE); const p = turned(v); if (name === 'position') p.add(wrist); else p.normalize(); p.toArray(to, i * 3); }
    g.setAttribute(name, new BufferAttribute(to, 3));
  }
  for (const name of ['color', 'skinIndex', 'skinWeight']) { const a = from.geometry.getAttribute(name); if (a) g.setAttribute(name, a); }
  const index = [...from.geometry.index!.array]; if (side) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1]!, index[i]!]; g.setIndex(index); return g;
}

export class Hands extends Group {
  private readonly bones: {bone: Bone; of: number}[] = [];
  private readonly varnish: MeshPhysicalMaterial;
  private constructor(parts: Map<string, Mesh<BufferGeometry>>) {
    super();
    const skin = new MeshStandardMaterial({vertexColors: true, roughness: .5}), varnish = new MeshPhysicalMaterial({color: 0xa80e14, roughness: .42, specularIntensity: .4, clearcoat: .22, clearcoatRoughness: .2}); this.varnish = varnish;
    for (const side of [0, 1] as const) {
      const tag = side ? 'R' : 'L', own = ['lowerArm', 'hand', ...names.flatMap(name => [name, `${name}Mid`, `${name}Last`])].map(name => { const bone = new Bone(); bone.name = name + tag; return {bone, of: boneIndex.get(name + tag)!}; });
      const skeleton = new Skeleton(own.map(({bone}) => bone), own.map(({of}, i) => {
        const p = Rig.pivots[of]!, bind = new Matrix4().makeTranslation(-p.x, -p.y, -p.z); if (i) return bind;
        // The sample brings a piece of forearm in one line with the hand. Here the forearm came at another angle, and that would show as a bent wrist.
        const {wrist, straight} = Rig.hands[side]!; return bind.multiply(new Matrix4().makeTranslation(wrist)).multiply(new Matrix4().makeRotationFromQuaternion(straight)).multiply(new Matrix4().makeTranslation(wrist.clone().negate()));
      }));
      this.bones.push(...own); this.add(...own.map(({bone}) => bone));
      for (const [name, material] of [['skin', skin], ['nails', varnish]] as const) { const mesh = new SkinnedMesh(lay(parts.get(name)!, side), material); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.bind(skeleton, new Matrix4()); this.add(mesh); }
    }
  }
  static async load(url: string): Promise<Hands> {
    const {scene} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url), parts = new Map<string, Mesh<BufferGeometry>>();
    scene.updateMatrixWorld(true); scene.traverse(o => { if (o instanceof Mesh) parts.set(o.name, o); });
    if (!parts.has('skin') || !parts.has('nails')) throw new Error('The hand has no skin or no nails');
    return new Hands(parts);
  }
  paint(colour: number): void { this.varnish.color.set(colour); }
  show(rig: Rig): void { for (const {bone, of} of this.bones) { bone.position.copy(rig.place[of]!); bone.quaternion.copy(rig.turn[of]!); } }
}
