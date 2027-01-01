// SPDX-License-Identifier: GPL-3.0-only
// Rebuild after changing ferns.glb. Keep the original texture coordinates
// and all individual leaf clusters, including those at the tips of each fern.
import { readFile, writeFile } from 'node:fs/promises';
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;
const bytes = await readFile(new URL('../public/models/ferns.glb', import.meta.url));
const end = 20 + bytes.readUInt32LE(12);
const doc = JSON.parse(bytes.toString('utf8', 20, end));
function attr(index, Type, size) {
  const a = doc.accessors[index],
    v = doc.bufferViews[a.bufferView];
  return new Type(
    bytes.buffer,
    bytes.byteOffset + end + 8 + (v.byteOffset ?? 0) + (a.byteOffset ?? 0),
    a.count * size,
  );
}
const tables = doc.meshes.map(({ primitives: [mesh] }) => {
  const p = attr(mesh.attributes.POSITION, Float32Array, 3);
  const uv = attr(mesh.attributes.TEXCOORD_0, Float32Array, 2);
  const indices = new Uint32Array(attr(mesh.indices, Uint16Array, 1));
  const levels = [0.19, 0.078].map((ratio, l) => {
    const [out, error] = MeshoptSimplifier.simplifyWithAttributes(
      indices,
      p,
      3,
      uv,
      2,
      [0.17, 0.17],
      null,
      3 * Math.ceil((indices.length * ratio) / 3),
      l ? 0.056 : 0.017,
    );
    console.log(indices.length / 3, out.length / 3, error);
    return Array.from(out);
  });
  return levels;
});
await writeFile(new URL('../src/fern-indices.json', import.meta.url), JSON.stringify(tables) + '\n');
