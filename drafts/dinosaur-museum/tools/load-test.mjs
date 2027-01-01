// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const model = async (name) => {
  const raw = await readFile(new URL('../public/models/' + name + '.glb', import.meta.url));
  let bytes = raw;
  if (name.endsWith('-life')) {
    // Keep the binary chunk intact. Node can verify the geometry without a DOM.
    const offset = 20 + raw.readUInt32LE(12);
    const doc = JSON.parse(raw.toString('utf8', 20, offset));
    assert.equal(doc.images.length, 3);
    for (const image of doc.images) assert.equal(image.mimeType, 'image/webp');
    for (const key of ['images', 'textures', 'materials', 'extensionsUsed', 'extensionsRequired'])
      delete doc[key];
    delete doc.meshes[0].primitives[0].material;
    const json = Buffer.from(JSON.stringify(doc));
    const header = Buffer.alloc(20 + Math.ceil(json.length / 4) * 4, 32);
    raw.copy(header, 0, 0, 20);
    json.copy(header, 20);
    header.writeUInt32LE(header.length - 20, 12);
    bytes = Buffer.concat([header, raw.subarray(offset)]);
    bytes.writeUInt32LE(bytes.length, 8);
  }
  return (
    await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
  ).scene;
};
