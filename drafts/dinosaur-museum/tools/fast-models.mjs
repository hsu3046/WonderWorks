// SPDX-License-Identifier: GPL-3.0-only
// Build compact copies from the fitted originals using sharp 0.35.
// Keep only vertices referenced by at least one distance level.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { decodeDetail } from '../src/detail.ts';
const source = new URL('../public/models/', import.meta.url);
const out = new URL('fast/', source);
await mkdir(out, { recursive: true });
const data = await readFile(new URL('detail.bin', source));
const levels = decodeDetail(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
const packed = [];
for (const [name, indices] of levels) {
  const bytes = await readFile(new URL(name + '-life.glb', source));
  const end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString('utf8', 20, end));
  const primitive = doc.meshes[0].primitives[0];
  const seen = new Map();
  const arrays = indices.map((list) =>
    list.map((i) => {
      if (!seen.has(i)) seen.set(i, seen.size);
      return seen.get(i);
    }),
  );
  const subset = Array.from(seen.keys());
  const chunks = [];
  const ranges = new Map(
    Object.entries(primitive.attributes).map(([name, i]) => [
      doc.accessors[i].bufferView,
      { key: name, accessor: doc.accessors[i] },
    ]),
  );
  const faces = doc.accessors[primitive.indices];
  const maps = doc.images.map((a) => a.bufferView);
  let offset = 0;
  for (const [i, v] of doc.bufferViews.entries()) {
    const start = end + 8 + v.byteOffset;
    let chunk = bytes.subarray(start, start + v.byteLength);
    const attr = ranges.get(i);
    if (attr) {
      const stride = v.byteLength / attr.accessor.count;
      const compact = Buffer.alloc(stride * subset.length);
      subset.forEach((old, k) => chunk.copy(compact, k * stride, old * stride, (old + 1) * stride));
      chunk = compact;
      attr.accessor.count = subset.length;
      if (attr.key === 'POSITION') {
        let xyz = new Float32Array(chunk.buffer, chunk.byteOffset, subset.length * 3);
        const min = [Infinity, Infinity, Infinity],
          max = min.map((v) => -v);
        xyz.forEach((n, k) => {
          min[k % 3] = Math.min(min[k % 3], n);
          max[k % 3] = Math.max(max[k % 3], n);
        });
        Object.assign(attr.accessor, { min, max });
      }
    } else if (i === faces.bufferView) {
      chunk = Buffer.from(arrays[0].buffer);
      faces.count = arrays[0].length;
    } else if (maps.includes(i)) {
      const channel = maps.indexOf(i);
      const width = [name === 'rex' ? 1536 : 1024, 192, 512][channel];
      chunk = await sharp(chunk)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: channel === 1 ? 64 : 84 })
        .toBuffer();
    }
    v.byteOffset = offset;
    v.byteLength = chunk.byteLength;
    const pad = Buffer.alloc((4 - (chunk.byteLength % 4)) % 4);
    chunks.push(chunk, pad);
    offset += chunk.byteLength + pad.byteLength;
  }
  doc.buffers[0].byteLength = offset;
  const raw = Buffer.from(JSON.stringify(doc));
  const json = Buffer.concat([raw, Buffer.alloc((4 - (raw.length % 4)) % 4, 32)]);
  const header = Buffer.from(bytes.subarray(0, 20)),
    binary = Buffer.from(bytes.subarray(end, end + 8));
  header.writeUInt32LE(28 + json.length + offset, 8);
  header.writeUInt32LE(json.length, 12);
  binary.writeUInt32LE(offset, 0);
  await writeFile(new URL(name + '-life.glb', out), Buffer.concat([header, json, binary, ...chunks]));
  const entry = Buffer.alloc(32);
  entry.write(name, 0, 14);
  arrays.forEach((a, i) => entry.writeUInt32LE(i === 0 ? 0 : a.length, 16 + i * 4));
  packed.push(entry, ...arrays.slice(1).map((a) => Buffer.from(a.buffer)));
  console.log(name, subset.length, offset);
}
await writeFile(new URL('detail.bin', out), Buffer.concat(packed));
