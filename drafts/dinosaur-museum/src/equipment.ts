// SPDX-License-Identifier: GPL-3.0-only
// Adapted NVIDIA SimReady models, CC BY 4.0. See SOURCE_NOTICE.md.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { file } from './files';

type Item =
  | 'crate'
  | 'flat'
  | 'hammer'
  | 'mallet'
  | 'brush'
  | 'palette'
  | 'square'
  | 'pliers'
  | 'gloves'
  | 'calipers'
  | 'drill'
  | 'case'
  | 'pail'
  | 'helmet'
  | 'flood';

export async function equipment(scene: T.Scene) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const library = (await loader.loadAsync(file('models/equipment.glb'))).scene;
  library.updateMatrixWorld(true);
  const batches = new Map<T.Mesh, T.Matrix4[]>();
  const v = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  function place(item: Item, x: number, y: number, z: number, yaw = 0, scale = 1) {
    const model = library.getObjectByName(item)!;
    const box = new T.Box3().setFromObject(model, true);
    const center = box.getCenter(v);
    const transform = new T.Matrix4().makeRotationAxis(up, yaw).scale(new T.Vector3(scale, scale, scale));
    center.y = box.min.y;
    center.applyMatrix4(transform);
    transform.setPosition(x - center.x, y - center.y, z - center.z);
    model.traverse((part) => {
      if (!(part instanceof T.Mesh)) return;
      if (!batches.has(part)) batches.set(part, []);
      batches.get(part)!.push(new T.Matrix4().multiplyMatrices(transform, part.matrixWorld));
    });
    return y + scale * (box.max.y - box.min.y);
  }
  function finish() {
    const seen = new Set<T.Material>();
    for (const [part, matrices] of batches) {
      const m = part.material as T.MeshStandardMaterial;
      if (!seen.has(m)) {
        seen.add(m);
        // Matte, dusty finishes in the dig. Retain the source base colour,
        // normal and packed roughness textures and soften bare-metal glare.
        m.metalness = Math.min(0.33, m.metalness);
        m.roughness = Math.max(0.59, m.roughness);
        if (m.map) m.map.anisotropy = 4;
        if (m.name.includes('emissive')) m.emissive.setHex(0xffe3ab);
      }
      const mesh = new T.InstancedMesh(part.geometry, m, matrices.length);
      matrices.forEach((a, i) => mesh.setMatrixAt(i, a));
      mesh.castShadow = !m.transparent;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }
  return { place, finish };
}
