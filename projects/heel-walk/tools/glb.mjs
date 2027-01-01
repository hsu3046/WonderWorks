// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Reads a GLB with one skinned body, hands out its numbers and colours, and writes it again with some of them changed.
import {readFileSync, writeFileSync} from 'node:fs';
import {crc32, deflateSync, inflateSync} from 'node:zlib';
import {Matrix4, Quaternion, Vector3} from 'three';

const TYPES = {5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}, WIDTH = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16};
/** A picture with eight bits a channel and three or four of them, from a PNG without interlacing. */
export function readPng(png) {
  const wide = png.readUInt32BE(16), high = png.readUInt32BE(20), many = {2: 3, 6: 4}[png[25]], row = wide * many, parts = []; if (png[24] !== 8 || !many) throw new Error('A picture in RGB or RGBA is expected');
  for (let p = 8; p < png.length; p += 12 + png.readUInt32BE(p)) if (png.toString('latin1', p + 4, p + 8) === 'IDAT') parts.push(png.subarray(p + 8, p + 8 + png.readUInt32BE(p)));
  const raw = inflateSync(Buffer.concat(parts)), data = new Uint8Array(row * high);
  for (let y = 0; y < high; y++) for (let x = 0, kind = raw[y * (row + 1)]; x < row; x++) {
    const a = x < many ? 0 : data[y * row + x - many], b = y ? data[(y - 1) * row + x] : 0, c = x < many || !y ? 0 : data[(y - 1) * row + x - many], g = a + b - c, da = Math.abs(g - a), db = Math.abs(g - b), dc = Math.abs(g - c);
    data[y * row + x] = raw[y * (row + 1) + 1 + x] + (kind === 1 ? a : kind === 2 ? b : kind === 3 ? a + b >> 1 : kind === 4 ? da <= db && da <= dc ? a : db <= dc ? b : c : 0);
  }
  return {wide, high, row, data, at(u, v) { const i = (Math.min(high - 1, Math.floor(v * high)) * wide + Math.min(wide - 1, Math.floor(u * wide))) * many; return [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255]; }};
}
export function open(source) {
  const file = readFileSync(source), jsonLength = file.readUInt32LE(12), gltf = JSON.parse(file.subarray(20, 20 + jsonLength)), bin = file.subarray(28 + jsonLength, 28 + jsonLength + file.readUInt32LE(20 + jsonLength));
  const read = index => {
    const a = gltf.accessors[index], view = gltf.bufferViews[a.bufferView], Type = TYPES[a.componentType], n = a.count * WIDTH[a.type];
    if (view.byteStride && view.byteStride !== Type.BYTES_PER_ELEMENT * WIDTH[a.type]) throw new Error('Mixed buffers are not expected here');
    const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0); return new Type(bin.buffer.slice(bin.byteOffset + start, bin.byteOffset + start + n * Type.BYTES_PER_ELEMENT));
  };
  const added = []; let end = bin.length;
  /** Adds numbers and returns the index of their accessor. */
  const write = (data, like, type) => {
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength), pad = (4 - end % 4) % 4; added.push(Buffer.alloc(pad), bytes);
    gltf.bufferViews.push({buffer: 0, byteOffset: end + pad, byteLength: bytes.length}); end += pad + bytes.length;
    const list = {bufferView: gltf.bufferViews.length - 1, componentType: like, count: data.length / WIDTH[type], type};
    if (type === 'VEC3') for (const [name, pick] of [['min', Math.min], ['max', Math.max]]) list[name] = [0, 1, 2].map(e => { let v = data[e]; for (let i = e; i < data.length; i += 3) v = pick(v, data[i]); return v; });
    return gltf.accessors.push(list) - 1;
  };
  const skin = gltf.skins[0], node = gltf.nodes.find(n => n.skin === 0), primitives = gltf.meshes[node.mesh].primitives;
  if (gltf.skins.length !== 1 || primitives.length !== 1) throw new Error('One body with one skeleton is expected');
  const mesh = primitives[0], world = new Map(), place = (i, parent) => {
    const n = gltf.nodes[i], m = n.matrix ? new Matrix4().fromArray(n.matrix) : new Matrix4().compose(new Vector3(...(n.translation ?? [0, 0, 0])), new Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new Vector3(...(n.scale ?? [1, 1, 1])));
    world.set(i, m.premultiply(parent)); for (const c of n.children ?? []) place(c, world.get(i));
  };
  for (const i of gltf.scenes[gltf.scene ?? 0].nodes) place(i, new Matrix4());
  return {
    gltf, read, write, skin, mesh, width: WIDTH,
    /** From the numbers of the mesh to metres in the room. */
    toRoom: world.get(skin.joints[0]).clone().multiply(new Matrix4().fromArray(read(skin.inverseBindMatrices), 0)),
    /** A picture of the model with eight bits for each of four channels: `baseColor`, `normal` or `rough`. */
    picture(kind = 'baseColor') {
      const material = gltf.materials[mesh.material], at = {baseColor: material.pbrMetallicRoughness.baseColorTexture, rough: material.pbrMetallicRoughness.metallicRoughnessTexture, normal: material.normalTexture}[kind];
      const image = gltf.images[gltf.textures[at.index].source], view = gltf.bufferViews[image.bufferView], png = bin.subarray(view.byteOffset, view.byteOffset + view.byteLength);
      const {wide, high, row, data, at: see} = readPng(png);
      return {
        wide, high, data,
        at: see,
        /** Puts `data` back into the model. */
        keep() {
          const lines = Buffer.alloc((row + 1) * high); for (let y = 0; y < high; y++) Buffer.from(data.buffer, y * row, row).copy(lines, y * (row + 1) + 1);
          const chunk = (name, body) => { const c = Buffer.alloc(12 + body.length); c.writeUInt32BE(body.length); c.write(name, 4, 'latin1'); body.copy(c, 8); c.writeUInt32BE(crc32(c.subarray(4, 8 + body.length)), 8 + body.length); return c; };
          const file = Buffer.concat([png.subarray(0, 8), chunk('IHDR', png.subarray(16, 29)), chunk('IDAT', deflateSync(lines, {level: 6})), chunk('IEND', Buffer.alloc(0))]), pad = (4 - end % 4) % 4;
          added.push(Buffer.alloc(pad), file); gltf.bufferViews.push({buffer: 0, byteOffset: end + pad, byteLength: file.length}); end += pad + file.length; image.bufferView = gltf.bufferViews.length - 1;
        },
      };
    },
    save(target) {
      gltf.buffers[0].byteLength = end;
      const text = Buffer.from(JSON.stringify(gltf)), json = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]), data = Buffer.concat([bin, ...added]), full = Buffer.concat([data, Buffer.alloc((4 - data.length % 4) % 4)]);
      const head = Buffer.alloc(20), second = Buffer.alloc(8); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + full.length, 8); head.writeUInt32LE(json.length, 12); head.write('JSON', 16);
      second.writeUInt32LE(full.length); second.write('BIN\0', 4, 'latin1'); writeFileSync(target, Buffer.concat([head, json, second, full]));
    },
  };
}
