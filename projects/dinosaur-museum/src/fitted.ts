// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';
import { fitWings } from './flight.ts';
import { alignNeck, fitNeck } from './drink.ts';
import { alignPivots } from './living.ts';
import { plainsSkin } from './tripo.ts';

// Only list fitted, reviewed exports. Unavailable species keep their own
// living surfaces without probing the network for unfinished files.
export const fittedSpecies: ReadonlySet<string> = new Set([
  'rex',
  'trike',
  'brachio',
  'stego',
  'pteranodon',
  'raptor',
  'spino',
  'anky',
  'allo',
  'diplo',
  'pachy',
  'para',
  'carno',
  'galli',
  'dilo',
  'styra',
  'compy',
]);

// Reuse the same gait, contact solver and pose for both surfaces. The packed
// model also has its own rest skeleton so it works in a standalone GLB viewer.
export function fitAnimal(rig: T.Group, model: T.Group, id: string, hide?: T.Texture, tint?: T.Color) {
  const source = model.getObjectByProperty('isSkinnedMesh', true) as T.SkinnedMesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >;
  if (!source || !source.geometry.hasAttribute('skinWeight') || !source.material.isMeshStandardMaterial)
    throw new Error(id + ' needs one fitted PBR skin');
  if (id === 'pteranodon') fitWings(rig, model);
  const bones = source.skeleton.bones.map(({ name }) => {
    const joint = rig.getObjectByName(name);
    if (!joint) throw new Error(id + ' has unknown joint ' + name);
    return joint as T.Bone;
  });
  alignPivots(rig, id);
  alignNeck(rig, id);
  if (id === 'brachio') fitNeck(source.geometry);
  rig.updateMatrixWorld(true);
  const inverse = rig.matrixWorld.clone().invert();
  const rest = bones.map((joint) => inverse.clone().multiply(joint.matrixWorld).invert());
  let skin = plainsSkin(source.material, id, hide);
  if (tint) skin.color.multiply(tint);
  let natural = source.material;
  const coat = new T.SkinnedMesh(source.geometry, skin);
  coat.bind(new T.Skeleton(bones, rest), new T.Matrix4());
  coat.name = 'Tripo ' + id;
  // The terrain shadow map is intentionally cached between frames. Projecting
  // old poses back onto the moving face creates dark bands. Its local occlusion
  // instead travels with the vertices, under live direct and hemisphere light.
  coat.castShadow = true;
  coat.receiveShadow = false;
  source.geometry.computeBoundingSphere();
  coat.boundingSphere = source.geometry.boundingSphere!.clone();
  coat.boundingSphere.radius *= id === 'anky' ? 2.2 : 1.65;
  rig.add(coat);
  return {
    coat,
    // Both exports have the same bind pose and joint indices. Keep the live
    // skeleton, even in the middle of a planted step or a head turn.
    reskin(next: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>) {
      const corrected = coat.material === skin;
      skin.dispose();
      if (id === 'brachio') fitNeck(next.geometry);
      natural = next.material;
      skin = plainsSkin(natural, id, hide);
      if (tint) skin.color.multiply(tint);
      coat.material = corrected ? skin : natural;
      coat.geometry = next.geometry;
    },
    soften(active: boolean) {
      coat.material = active ? skin : natural;
    },
  };
}
