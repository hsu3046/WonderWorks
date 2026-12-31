// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// node tools/guests.mjs : takes four people of ours from another work, in the version for far away, and puts them into one small file for the guests.
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const people = new URL('../../november/quarantine/people/', import.meta.url), target = new URL('../public/guests.glb', import.meta.url), folder = mkdtempSync(join(tmpdir(), 'guests-'));
const out = {
  asset: {version: '2.0', generator: 'Heel to Toe · guests', copyright: '© 2026 AIB Inc.'}, scene: 0, scenes: [{nodes: []}], nodes: [], meshes: [], materials: [], textures: [], images: [], samplers: [{magFilter: 9729, minFilter: 9987}],
  accessors: [], bufferViews: [], buffers: [], extensionsUsed: ['EXT_meshopt_compression', 'KHR_mesh_quantization', 'EXT_texture_webp'], extensionsRequired: ['EXT_meshopt_compression', 'KHR_mesh_quantization', 'EXT_texture_webp'],
};
const pieces = []; let end = 0, unpacked = 0; await MeshoptDecoder.ready;
const add = bytes => { const at = end; pieces.push(bytes, Buffer.alloc(-bytes.length & 3)); end += bytes.length + 3 & ~3; return at; };

/** Where the eyes and the mouth are, in metres from the joint of the head: how far an eye is from the middle, how high it is, and how high the mouth is. Read off a drawing of the four heads. */
const faces = {nurse: [.0365, .065, -.002], guard: [.038, .056, -.012], worker: [.033, .066, -.004], doctor: [.036, .117, .047]};
try {
  for (const [name, face] of Object.entries(faces)) {
    const file = readFileSync(new URL(name + '.glb', people)), long = file.readUInt32LE(12), gltf = JSON.parse(file.subarray(20, 20 + long)), bin = file.subarray(28 + long);
    const mesh = gltf.meshes[gltf.nodes.find(n => n.name === 'far').mesh].primitives[0], material = gltf.materials[mesh.material];
    const accessor = index => {
      const a = structuredClone(gltf.accessors[index]), view = structuredClone(gltf.bufferViews[a.bufferView]), packed = view.extensions.EXT_meshopt_compression;
      packed.byteOffset = add(bin.subarray(packed.byteOffset ?? 0, (packed.byteOffset ?? 0) + packed.byteLength)); packed.buffer = 0; view.buffer = 1; view.byteOffset = unpacked; unpacked += view.byteLength + 3 & ~3;
      a.bufferView = out.bufferViews.push(view) - 1; return out.accessors.push(a) - 1;
    };
    const picture = (which, wide, quality) => {
      const texture = gltf.textures[which.index], image = gltf.images[texture.extensions?.EXT_texture_webp?.source ?? texture.source], view = gltf.bufferViews[image.bufferView], [from, to] = ['from', 'to'].map(f => join(folder, f + '.webp'));
      writeFileSync(from, bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)); execFileSync('cwebp', ['-quiet', '-m', '6', '-q', String(quality), '-resize', String(wide), String(wide), from, '-o', to]);
      const bytes = readFileSync(to), source = out.images.push({mimeType: 'image/webp', bufferView: out.bufferViews.push({buffer: 0, byteOffset: add(bytes), byteLength: bytes.length}) - 1}) - 1;
      return out.textures.push({sampler: 0, extensions: {EXT_texture_webp: {source}}}) - 1;
    };
    const {POSITION, NORMAL, TEXCOORD_0, JOINTS_0, WEIGHTS_0} = mesh.attributes, {bones, head, tail, parent, scale} = gltf.scenes[0].extras, short = list => Object.fromEntries(Object.entries(list).map(([k, v]) => [k, v.map(n => +n.toFixed(4))]));
    // How light skin, hair and clothes are in this person's picture. The hall gives everybody new colours, and has to know what to compare with.
    const numbers = key => {
      const a = gltf.accessors[mesh.attributes[key]], {byteOffset = 0, byteLength, byteStride, count, mode, filter} = gltf.bufferViews[a.bufferView].extensions.EXT_meshopt_compression, bytes = new Uint8Array(byteStride * count), size = {5121: 1, 5123: 2, 5122: 2, 5126: 4}[a.componentType], wide = {VEC2: 2, VEC3: 3, VEC4: 4}[a.type];
      MeshoptDecoder.decodeGltfBuffer(bytes, count, byteStride, bin.subarray(byteOffset, byteOffset + byteLength), mode, filter); const view = new DataView(bytes.buffer), most = a.normalized ? {5121: 255, 5122: 32767, 5123: 65535}[a.componentType] : 1;
      return (i, e) => { const at = (a.byteOffset ?? 0) + i * byteStride + e * size; if (e >= wide) throw new Error('No such number'); return ({5121: () => view.getUint8(at), 5122: () => view.getInt16(at, true), 5123: () => view.getUint16(at, true), 5126: () => view.getFloat32(at, true)})[a.componentType]() / most; };
    };
    const place = numbers('POSITION'), uv = numbers('TEXCOORD_0'), joint = numbers('JOINTS_0'), weight = numbers('WEIGHTS_0'), colours = gltf.images[gltf.textures[material.pbrMetallicRoughness.baseColorTexture.index].extensions.EXT_texture_webp.source], view = gltf.bufferViews[colours.bufferView];
    writeFileSync(join(folder, 'whole.webp'), bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)); execFileSync('dwebp', ['-quiet', '-scale', '256', '256', '-ppm', join(folder, 'whole.webp'), '-o', join(folder, 'whole.ppm')]);
    const pixels = readFileSync(join(folder, 'whole.ppm')).subarray(-256 * 256 * 3), seen = {skin: [], hair: [], cloth: []};
    for (let i = 0; i < gltf.accessors[POSITION].count; i++) {
      const at = (Math.min(255, Math.floor(uv(i, 1) * 256)) * 256 + Math.min(255, Math.floor(uv(i, 0) * 256))) * 3, grey = Math.sqrt([.3, .55, .15].reduce((sum, k, e) => sum + k * (pixels[at + e] / 255) ** 2.2, 0)), bone = bones[joint(i, 0)], [x, y, z] = [0, 1, 2].map(e => place(i, e) * scale - head.head[e]);
      if (bone === 'head' || bone === 'jaw') { if (z > .06 && y > face[2] - .02 && y < face[1] + .04 && Math.abs(x) < .05) seen.skin.push(grey); else if (y > face[1] + .12 || (z < -.05 && y > face[1] + .01)) seen.hair.push(grey); } else if (weight(i, 0) > .8 && !bone.startsWith('hand') && !bone.startsWith('foot')) seen.cloth.push(grey);
    }
    const tones = Object.fromEntries(Object.entries(seen).map(([k, list]) => [k, +list.sort((a, b) => a - b)[list.length >> 1].toFixed(3)])); console.log(name, tones, Object.values(seen).map(l => l.length).join(' '));
    out.materials.push({pbrMetallicRoughness: {baseColorTexture: {index: picture(material.pbrMetallicRoughness.baseColorTexture, 256, 62)}}, normalTexture: {index: picture(material.normalTexture, 256, 60)}});
    out.meshes.push({primitives: [{attributes: Object.fromEntries(Object.entries({POSITION, NORMAL, TEXCOORD_0, JOINTS_0, WEIGHTS_0}).map(([k, i]) => [k, accessor(i)])), indices: accessor(mesh.indices), material: out.materials.length - 1}]});
    out.scenes[0].nodes.push(out.nodes.push({name, mesh: out.meshes.length - 1, extras: {bones, head: short(head), tail: short(tail), parent, scale, tones, face}}) - 1);
  }
} finally { rmSync(folder, {recursive: true}); }
out.buffers = [{byteLength: end}, {byteLength: unpacked, extensions: {EXT_meshopt_compression: {fallback: true}}}];
const text = Buffer.from(JSON.stringify(out)), json = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)]), data = Buffer.concat(pieces), head = Buffer.alloc(20), next = Buffer.alloc(8);
head.write('glTF', 0, 'latin1'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + data.length, 8); head.writeUInt32LE(json.length, 12); head.write('JSON', 16, 'latin1'); next.writeUInt32LE(data.length, 0); next.write('BIN\0', 4, 'latin1');
writeFileSync(target, Buffer.concat([head, json, next, data])); console.log(28 + json.length + data.length, 'bytes');
