// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';
import { file } from './files.ts';

// Alternate triangle lists use the same joints, vertices, UVs and textures.
// Switching detail never duplicates the large images or changes the gait.
export function decodeDetail(buffer: ArrayBuffer) {
  const data = new DataView(buffer),
    names = new TextDecoder();
  const levels = new Map<string, Uint16Array[]>();
  let offset = 0;
  while (offset < buffer.byteLength) {
    const name = names.decode(new Uint8Array(buffer, offset, 16)).split('\0')[0];
    const sizes = Array.from({ length: 4 }, (_, i) => data.getUint32(offset + 16 + 4 * i, true));
    offset += 32;
    levels.set(
      name,
      sizes.map((n) => {
        const index = new Uint16Array(buffer, offset, n);
        offset += 2 * n;
        return index;
      }),
    );
  }
  return levels;
}
export async function loadDetail(folder: string) {
  try {
    const response = await fetch(file('models/' + folder + 'detail.bin'));
    if (!response.ok) throw new Error(String(response.status));
    return decodeDetail(await response.arrayBuffer());
  } catch (e) {
    console.warn('Using full animal geometry', e);
    return new Map<string, Uint16Array[]>();
  }
}
const shared = new WeakMap<T.BufferGeometry, T.BufferGeometry[]>();
function geometries(source: T.BufferGeometry, indices: Uint16Array[]) {
  const cached = shared.get(source);
  if (cached) return cached;
  const levels = [
    source,
    ...indices.map((list) => {
      if (!list.length) return source;
      const g = new T.BufferGeometry();
      for (const key of Object.keys(source.attributes)) g.setAttribute(key, source.attributes[key]);
      g.setIndex(new T.BufferAttribute(list, 1));
      g.boundingSphere = source.boundingSphere;
      g.boundingBox = source.boundingBox;
      return g;
    }),
  ];
  shared.set(source, levels);
  return levels;
}
// Retire unused GPU buffers when changing profiles. Shared source arrays
// remain intact so switching back does not require another GLB download.
export function releaseLevels(geometry: T.BufferGeometry) {
  for (const level of new Set(shared.get(geometry) ?? [geometry])) level.dispose();
}
export function progressive(coat: T.SkinnedMesh, indices: Uint16Array[], size: number) {
  const levels = geometries(coat.geometry, indices);
  let level = -1;
  const centre = new T.Vector3();
  const distance = [1.16, 2.75, 6.2, 13.6];
  return (camera: T.Camera, quality: number) => {
    const root = coat.parent!;
    centre
      .copy(levels[0].boundingSphere!.center)
      .multiplyScalar(root.scale.x)
      .applyQuaternion(root.quaternion)
      .add(root.position);
    const metres = centre.distanceTo(camera.position);
    const ratio = metres / (size * root.scale.x * quality);
    if (level === -1) level = 0;
    // Hysteresis prevents repeated swaps at a threshold while a head turns.
    while (level < 4 && ratio > distance[level] * 1.08) level++;
    while (level > 0 && ratio < distance[level - 1] * 0.92) level--;
    coat.geometry = levels[level];
    coat.castShadow = metres < 32 + size * 0.65;
  };
}
