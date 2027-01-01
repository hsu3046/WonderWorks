// SPDX-License-Identifier: GPL-3.0-only
// Offline processing only. Use meshoptimizer 1.2 or newer.
// Store just the index buffers. All levels reuse the original skin and UVs.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { MeshoptSimplifier as simplify } from 'meshoptimizer';
await simplify.ready;
const base = new URL('../public/models/', import.meta.url);
const packed = [];
for (const path of (await readdir(base)).filter((x) => x.endsWith('-life.glb')).sort()) {
  const bytes = await readFile(new URL(path, base));
  const end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString('utf8', 20, end));
  const read = (i, Type, size) => {
    const a = doc.accessors[i],
      v = doc.bufferViews[a.bufferView];
    return new Type(
      bytes.buffer,
      bytes.byteOffset + end + 8 + (v.byteOffset ?? 0) + (a.byteOffset ?? 0),
      a.count * size,
    );
  };
  const part = doc.meshes[0].primitives[0];
  const p = read(part.attributes.POSITION, Float32Array, 3);
  const uv = read(part.attributes.TEXCOORD_0, Float32Array, 2);
  const idx = new Uint32Array(read(part.indices, Uint16Array, 1));
  const id = path.split('-')[0];
  // Retain the full standing height and nose-to-tail span at every distance.
  // Include the last 4 cm so even the coarsest mesh retains a triangle at the tail tip.
  const lock = id === 'brachio' ? new Uint8Array(p.length / 3) : null;
  if (lock) {
    const { min, max } = doc.accessors[part.attributes.POSITION];
    for (let i = 0; i < lock.length; i++) {
      const y = p[3 * i + 1],
        z = p[3 * i + 2];
      if (y === min[1] || y === max[1] || z < min[2] + 0.04 || z === max[2]) lock[i] = 1;
    }
  }
  const levels = [0.225, 0.065, 0.019, 0.005].map((f, i) => {
    const count = Math.max([3900, 1650, 670, 290][i], Math.floor((f * idx.length) / 3));
    const [out] = simplify.simplifyWithAttributes(
      idx,
      p,
      3,
      uv,
      2,
      [0.38, 0.38],
      lock,
      count * 3,
      [0.008, 0.019, 0.038, 0.076][i],
      i < 2 ? [] : ['Permissive'],
    );
    return new Uint16Array(out);
  });
  console.log(
    id,
    idx.length / 3,
    levels.map((a) => a.length / 3),
  );
  const header = Buffer.alloc(32);
  header.write(id, 0, 14);
  levels.forEach((arr, i) => header.writeUInt32LE(arr.length, 16 + i * 4));
  packed.push(header, ...levels.map((a) => Buffer.from(a.buffer)));
}
await writeFile(new URL('detail.bin', base), Buffer.concat(packed));
