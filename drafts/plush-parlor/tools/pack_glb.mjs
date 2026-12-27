#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Makes a GLB small for the web: drops what is not used, stores equal data once, WebP pictures, small number types, meshopt.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const HELP = `Pack a GLB for the web and report before and after.

  node pack_glb.mjs in.glb out.glb [options]

--texture N          longest side of colour pictures (default 2048; never enlarged)
--data-texture N     longest side of normal and roughness pictures (default: half of --texture)
--quality N          WebP quality of colour pictures (default 88)
--normal-quality N   of normal maps (default 88; below 80 smooth surfaces show blocks)
--data-quality N     of shade/roughness/metal pictures (default 80)
--normal-bits 8|16   precision of vertex normals (default 8; take 16 for car paint and other mirrors)
--keep-pictures      do not touch the pictures
--no-meshopt         small number types, but no meshopt (the page then needs no decoder)
--plain              the opposite job: undo meshopt and small number types, for programs that cannot read them
--report             only describe the input; write nothing

Needs the package "meshoptimizer" (unless --no-meshopt) and either the package "sharp" or the program "cwebp".
They are looked up from the current directory, so start it inside your web project. Nothing is installed for you.
Three.js: new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), from three/addons/libs/meshopt_decoder.module.js

example:  node pack_glb.mjs work/near.glb public/hero.glb --texture 2048 --data-texture 1024
Tested with Node 25, meshoptimizer 1.1.1, cwebp 1.x and Three.js r186.`;

const stop = text => { console.error('ERROR: ' + text); process.exit(1); };
let o, files;
try {
  const n = {type: 'string'}, b = {type: 'boolean', default: false};
  const p = parseArgs({allowPositionals: true, options: {help: {...b, short: 'h'}, texture: {...n, default: '2048'}, 'data-texture': n, quality: {...n, default: '88'}, 'normal-quality': {...n, default: '88'},
    'data-quality': {...n, default: '80'}, 'normal-bits': {...n, default: '8'}, 'keep-pictures': b, 'no-meshopt': b, plain: b, report: b}});
  o = p.values; files = p.positionals;
} catch (e) { stop(e.message + '. See --help.'); }
if (o.help) { console.log(HELP); process.exit(0); }
const [input, output] = files;
if (!input || (!output && !o.report)) stop('give an input and an output: node pack_glb.mjs in.glb out.glb. See --help.');
if (!existsSync(input)) stop(`no such file: ${input}`);
if (output && existsSync(output) && realpathSync(output) === realpathSync(input)) stop('the output is the input. Give another name.');
const colourSide = +o.texture, dataSide = +(o['data-texture'] ?? colourSide / 2);
if (!(colourSide >= 1 && dataSide >= 1)) stop('--texture and --data-texture are numbers of pixels.');

const project = createRequire(join(process.cwd(), 'package.json'));
const library = async name => { try { return await import(pathToFileURL(project.resolve(name)).href); } catch { return null; } };
const need = async (name, why) => (await library(name)) ?? stop(`${why} needs the package "${name}", which this directory does not have. Run "npm install --save-dev ${name}" in your web project and start this script from there.`);

// ---------------------------------------------------------------- reading
const TYPE = {5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array};
const CODE = new Map(Object.entries(TYPE).map(([k, v]) => [v, +k]));
const WIDTH = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16};
const TOP = {5120: 127, 5121: 255, 5122: 32767, 5123: 65535};
const MESHOPT = ['EXT_meshopt_compression', 'KHR_meshopt_compression'];

function open(file) {
  const b = readFileSync(file);
  if (b.length < 20 || b.readUInt32LE(0) !== 0x46546c67) stop(`${file} is not a GLB file (a download page saved as .glb starts with "<").`);
  const n = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + n).toString());
  return {json, bin: b.length > 28 + n ? b.subarray(28 + n, 28 + n + b.readUInt32LE(20 + n)) : Buffer.alloc(0), size: b.length};
}
const {json: g, bin, size: before} = open(input);
for (const e of g.extensionsRequired ?? []) if (e === 'KHR_draco_mesh_compression') stop('the file is packed with Draco. Import it into Blender and export it again without compression.');
if ((g.buffers ?? []).some(b => b.uri && !b.uri.startsWith('data:'))) stop('the file points to other files. Export it as one GLB.');
let decoder = null;
if (!o.report && (g.bufferViews ?? []).some(v => MESHOPT.some(e => v.extensions?.[e]))) { decoder = (await need('meshoptimizer', 'reading this file')).MeshoptDecoder; await decoder.ready; }

const views = new Map();
function view(i) {
  if (views.has(i)) return views.get(i);
  const v = g.bufferViews[i], m = MESHOPT.map(e => v.extensions?.[e]).find(Boolean);
  let d;
  if (m) {
    d = new Uint8Array(m.count * m.byteStride);
    decoder.decodeGltfBuffer(d, m.count, m.byteStride, new Uint8Array(bin.subarray(m.byteOffset ?? 0, (m.byteOffset ?? 0) + m.byteLength)), m.mode, m.filter);
  } else d = new Uint8Array(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
  views.set(i, d);
  return d;
}
function raw(i) {                       // tightly packed values as stored
  const a = g.accessors[i], T = TYPE[a.componentType], w = WIDTH[a.type], s = T.BYTES_PER_ELEMENT, out = new T(a.count * w);
  const lay = (viewIndex, offset, count, put, stride0) => {
    const d = view(viewIndex), stride = g.bufferViews[viewIndex].byteStride ?? stride0, dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
    const f = {5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32'};
    for (let k = 0; k < count; k++) put(k, (c, t = a.componentType) => dv[f[t]](offset + k * stride + c * TYPE[t].BYTES_PER_ELEMENT, true));
  };
  if (a.bufferView !== undefined) lay(a.bufferView, a.byteOffset ?? 0, a.count, (k, at) => { for (let c = 0; c < w; c++) out[k * w + c] = at(c); }, w * s);
  if (a.sparse) {
    const at = [], {indices: q, values: v} = a.sparse;
    lay(q.bufferView, q.byteOffset ?? 0, a.sparse.count, (k, get) => { at[k] = get(0, q.componentType); }, TYPE[q.componentType].BYTES_PER_ELEMENT);
    lay(v.bufferView, v.byteOffset ?? 0, a.sparse.count, (k, get) => { for (let c = 0; c < w; c++) out[at[k] * w + c] = get(c); }, w * s);
  }
  return {data: out, width: w, type: a.type, normalized: !!a.normalized, count: a.count};
}
const real = r => r.data instanceof Float32Array ? r.data : r.normalized ? Float32Array.from(r.data, x => Math.max(-1, x / TOP[CODE.get(r.data.constructor)])) : Float32Array.from(r.data);

// ---------------------------------------------------------------- what is used
const used = {nodes: new Set(), meshes: new Set(), materials: new Set(), textures: new Set(), skins: new Set()};
const visit = i => {
  if (used.nodes.has(i)) return;
  used.nodes.add(i);
  const n = g.nodes[i];
  if (n.mesh !== undefined) used.meshes.add(n.mesh);
  if (n.skin !== undefined && !used.skins.has(n.skin)) { used.skins.add(n.skin); g.skins[n.skin].joints.forEach(visit); }
  (n.children ?? []).forEach(visit);
};
(g.scenes?.[g.scene ?? 0]?.nodes ?? (g.nodes ?? []).map((_, i) => i)).forEach(visit);
for (const m of used.meshes) for (const p of g.meshes[m].primitives) { if (p.material !== undefined) used.materials.add(p.material); for (const x of p.extensions?.KHR_materials_variants?.mappings ?? []) used.materials.add(x.material); }
const slots = new Map();                // texture -> role
const roles = (m, name = '') => { if (!m || typeof m !== 'object') return; for (const [k, v] of Object.entries(m)) { if (/Texture$/.test(k) && v?.index !== undefined) { const r = /normal/i.test(k) ? 'normal' : /baseColor|emissive|diffuse|ColorTexture/i.test(k) ? 'colour' : 'data'; slots.set(v.index, slots.get(v.index) === 'colour' ? 'colour' : r); used.textures.add(v.index); } if (typeof v === 'object') roles(v, k); } };
for (const m of used.materials) roles(g.materials[m]);
const imageOf = t => t.extensions?.EXT_texture_webp?.source ?? t.extensions?.KHR_texture_basisu?.source ?? t.source;
const measure = d => {                  // width, height, kind of a picture
  if (d[0] === 0x89) return [d.readUInt32BE(16), d.readUInt32BE(20), 'png'];
  if (d.subarray(8, 12).toString() === 'WEBP') { const k = d.subarray(12, 16).toString(); return k === 'VP8X' ? [d.readUIntLE(24, 3) + 1, d.readUIntLE(27, 3) + 1, 'webp'] : k === 'VP8L' ? [(d.readUInt32LE(21) & 0x3fff) + 1, ((d.readUInt32LE(21) >> 14) & 0x3fff) + 1, 'webp'] : [d.readUInt16LE(26) & 0x3fff, d.readUInt16LE(28) & 0x3fff, 'webp']; }
  if (d[0] === 0xff) for (let i = 2; i < d.length;) { if (d[i] !== 0xff) { i++; continue; } const m = d[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [d.readUInt16BE(i + 7), d.readUInt16BE(i + 5), 'jpeg']; i += 2 + d.readUInt16BE(i + 2); }
  return [0, 0, 'unknown'];
};
const pictures = new Map();             // image index -> {data, role, name}
for (const t of used.textures) {
  const i = imageOf(g.textures[t]); if (i === undefined) continue;
  const im = g.images[i], role = slots.get(t);
  if (im.bufferView === undefined && !im.uri?.startsWith('data:')) stop('a picture lies outside the file. Export it as one GLB.');
  const data = im.bufferView !== undefined ? Buffer.from(view(im.bufferView)) : Buffer.from(im.uri.split(',')[1], 'base64');
  const old = pictures.get(i);
  pictures.set(i, {data, name: im.name ?? `picture ${i}`, mime: im.mimeType, role: old && old.role !== role ? 'colour' : role});
}
const kb = n => (n / 1024).toFixed(0).padStart(6) + ' KB', mb = n => (n / 1e6).toFixed(2) + ' MB';
const triangles = [...used.nodes].reduce((s, n) => s + (g.nodes[n].mesh === undefined ? 0 : g.meshes[g.nodes[n].mesh].primitives.reduce((q, p) => q + ((p.mode ?? 4) === 4 ? g.accessors[p.indices ?? p.attributes.POSITION].count / 3 : 0), 0)), 0);
const memory = list => list.reduce((s, p) => { const [w, h] = measure(p.data); return s + w * h * 4 * 4 / 3; }, 0);
console.log(`IN   ${input}: ${mb(before)}, ${triangles.toLocaleString('en')} triangles drawn, ${used.meshes.size} mesh(es), ${used.materials.size} material(s), ${used.skins.size} skin(s), ${g.animations?.length ?? 0} animation(s), pictures ${mb(memory([...pictures.values()]))} on the graphics card`);
for (const k of ['nodes', 'meshes', 'materials', 'textures', 'skins']) { const n = (g[k]?.length ?? 0) - used[k].size; if (n) console.log(`     ${n} unused ${k} dropped`); }
for (const p of pictures.values()) { const [w, h, kind] = measure(p.data); console.log(`     ${p.name}: ${w} x ${h} ${kind}, ${p.role},${kb(p.data.length)}`); }
if (o.report) process.exit(0);

// ---------------------------------------------------------------- pictures
let sharp = null, cwebp = false, saved = 0;
if (!o['keep-pictures'] && !o.plain && pictures.size) {
  sharp = (await library('sharp'))?.default ?? null;
  if (!sharp) try { execFileSync('cwebp', ['-version'], {stdio: 'ignore'}); cwebp = true; } catch { stop('pictures need the package "sharp" (npm install --save-dev sharp) or the program "cwebp" (package "webp" of your system). Or use --keep-pictures.'); }
  const tmp = mkdtempSync(join(tmpdir(), 'pack-'));
  for (const p of pictures.values()) {
    const [w, h, kind] = measure(p.data);
    if (kind === 'unknown') { console.log(`NOTE ${p.name}: unknown picture type, kept as it is`); continue; }
    const limit = p.role === 'colour' ? colourSide : dataSide, f = Math.min(1, limit / Math.max(w, h)), W = Math.max(1, Math.round(w * f)), H = Math.max(1, Math.round(h * f));
    const q = +(p.role === 'colour' ? o.quality : p.role === 'normal' ? o['normal-quality'] : o['data-quality']);
    let out;
    if (sharp) out = await sharp(p.data).resize(W, H).webp({quality: q, effort: 6, smartSubsample: true}).toBuffer();
    else {
      const a = join(tmp, 'in'), b = join(tmp, 'out.webp');
      writeFileSync(a, p.data);
      execFileSync('cwebp', ['-quiet', '-m', '6', '-q', String(q), '-sharp_yuv', '-metadata', 'none', ...(f < 1 ? ['-resize', String(W), String(H)] : []), a, '-o', b]);
      out = readFileSync(b);
    }
    if (f === 1 && kind === 'webp' && out.length >= p.data.length) continue;       // it was already smaller
    saved += p.data.length - out.length;
    p.data = out; p.mime = 'image/webp';
  }
  rmSync(tmp, {recursive: true});
}

// ---------------------------------------------------------------- meshes
let encoder = null;
if (!o['no-meshopt'] && !o.plain) { encoder = (await need('meshoptimizer', 'meshopt')).MeshoptEncoder; await encoder.ready; }
const r = {asset: {...g.asset, version: '2.0'}, scene: 0, scenes: [], nodes: [], bufferViews: [], accessors: [], buffers: []}, chunks = [], known = new Map();
let at = 0, fallback = 0;
const put = b => { const here = at; chunks.push(b); at += b.length; const pad = (4 - at % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); at += pad; } return here; };
const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
function store(data, stride, count, mode, target) {
  const key = createHash('sha1').update(bytes(data)).update(`${stride} ${mode} ${target}`).digest('hex');
  if (known.has(key)) return known.get(key);
  const v = {buffer: 0, byteOffset: 0, byteLength: count * stride, ...(mode === 'ATTRIBUTES' && target ? {byteStride: stride} : {}), ...(target ? {target} : {})};
  if (encoder && mode !== 'NONE' && stride % (mode === 'ATTRIBUTES' ? 4 : 1) === 0 && stride <= 256) {
    const e = encoder.encodeGltfBuffer(new Uint8Array(bytes(data)), count, stride, mode);
    v.extensions = {EXT_meshopt_compression: {buffer: 0, byteOffset: put(Buffer.from(e)), byteLength: e.length, byteStride: stride, count, mode}};
    v.buffer = 1; v.byteOffset = fallback; fallback += Math.ceil(count * stride / 4) * 4;
  } else v.byteOffset = put(bytes(data));
  r.bufferViews.push(v); known.set(key, r.bufferViews.length - 1);
  return r.bufferViews.length - 1;
}
const have = new Map();
function accessor(a) { const k = JSON.stringify(a); if (!have.has(k)) { have.set(k, r.accessors.length); r.accessors.push(a); } return have.get(k); }
// Every element starts on a multiple of four bytes: graphics cards want it and meshopt needs it.
function attribute(data, w, count, type, normalized, limits) {
  const T = data.constructor, s = T.BYTES_PER_ELEMENT, wide = Math.ceil(w * s / 4) * 4 / s;
  let d = data;
  if (wide !== w) { d = new T(count * wide); for (let i = 0; i < count; i++) for (let c = 0; c < w; c++) d[i * wide + c] = data[i * w + c]; }
  const a = {bufferView: store(d, wide * s, count, 'ATTRIBUTES', 34962), componentType: CODE.get(T), count, type, ...(normalized ? {normalized} : {})};
  if (limits) { a.min = Array(w).fill(Infinity); a.max = Array(w).fill(-Infinity); for (let i = 0; i < data.length; i++) { const c = i % w; a.min[c] = Math.min(a.min[c], data[i]); a.max[c] = Math.max(a.max[c], data[i]); } }
  return accessor(a);
}
const plain = i => { const a = raw(i); return accessor({bufferView: store(a.data, a.width * a.data.BYTES_PER_ELEMENT, a.count, 'ATTRIBUTES'), componentType: CODE.get(a.data.constructor), count: a.count, type: a.type, ...(a.normalized ? {normalized: true} : {}), ...(g.accessors[i].min ? {min: g.accessors[i].min, max: g.accessors[i].max} : {})}); };
const round = (T, x) => { const t = {Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535}[T.name]; return T.from(x, v => Math.round(Math.max(T.name[0] === 'U' ? 0 : -1, Math.min(1, v)) * t)); };

const small = !o.plain, meshNodes = [...used.nodes].filter(n => g.nodes[n].mesh !== undefined);
// One box for all meshes that share a skin, because the skin's matrices undo the scaling for all of them together.
const group = new Map([...used.meshes].map(m => [m, m])), find = m => group.get(m) === m ? m : find(group.get(m));
const skinMesh = new Map();
for (const n of meshNodes) { const {mesh, skin} = g.nodes[n]; if (skin === undefined) continue; if (skinMesh.has(skin)) group.set(find(mesh), find(skinMesh.get(skin))); else skinMesh.set(skin, mesh); }
const mixed = new Set(meshNodes.filter(n => g.nodes[n].skin === undefined).map(n => g.nodes[n].mesh).filter(m => meshNodes.some(n => g.nodes[n].mesh === m && g.nodes[n].skin !== undefined)).map(find));
const boxes = new Map();
for (const m of used.meshes) for (const p of g.meshes[m].primitives) {
  const q = real(raw(p.attributes.POSITION)), k = find(m), b = boxes.get(k) ?? {lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], move: 0};
  for (let i = 0; i < q.length; i++) { b.lo[i % 3] = Math.min(b.lo[i % 3], q[i]); b.hi[i % 3] = Math.max(b.hi[i % 3], q[i]); }
  for (const t of p.targets ?? []) if (t.POSITION !== undefined) for (const x of real(raw(t.POSITION))) b.move = Math.max(b.move, Math.abs(x));
  boxes.set(k, b);
}
for (const [k, b] of boxes) { b.mid = b.lo.map((v, c) => (v + b.hi[c]) / 2); b.s = Math.max(...b.hi.map((v, c) => (v - b.lo[c]) / 2), b.move, 1e-9); if (!small || mixed.has(k)) { b.mid = [0, 0, 0]; b.s = 0; } }
const coarse = Math.max(0, ...[...boxes.values()].map(b => b.s / 32767));

const meshes = new Map(), materials = new Map([...used.materials].sort((a, b) => a - b).map((m, i) => [m, i])), stats = {in: 0, out: 0};
function primitive(p, box) {
  const q = {...p, attributes: {}}; delete q.targets; delete q.indices;
  if (q.material !== undefined) q.material = materials.get(q.material);
  const names = Object.keys(p.attributes), src = names.map(n => raw(p.attributes[n])), targets = (p.targets ?? []).map(t => Object.entries(t).map(([n, i]) => [n, raw(i)])), n = src[0].count;
  let index = p.indices !== undefined ? Uint32Array.from(raw(p.indices).data) : Uint32Array.from({length: n}, (_, i) => i);
  if ((p.mode ?? 4) === 4) {                   // equal vertices become one; then an order that suits the vertex cache
    const all = [...src, ...targets.flatMap(t => t.map(x => x[1]))], seen = new Map(), first = new Uint32Array(n);
    const rows = all.map(a => ({b: bytes(a.data).toString('latin1'), s: a.width * a.data.BYTES_PER_ELEMENT}));
    for (let i = 0; i < n; i++) { let k = ''; for (const {b, s} of rows) k += b.slice(i * s, i * s + s); const f = seen.get(k); if (f === undefined) { seen.set(k, i); first[i] = i; } else first[i] = f; }
    index = index.map(i => first[i]);
  }
  let order, count;                            // order[new] = old
  if (encoder && (p.mode ?? 4) === 4) { const [map, c] = encoder.reorderMesh(index, true, true); count = c; order = new Uint32Array(c); map.forEach((to, from) => { if (to !== 0xffffffff) order[to] = from; }); }
  else { const map = new Map(); index = index.map(i => { if (!map.has(i)) map.set(i, map.size); return map.get(i); }); count = map.size; order = Uint32Array.from(map.keys()); }
  stats.in += n; stats.out += count;
  const pickOut = a => { const d = new a.data.constructor(count * a.width); for (let i = 0; i < count; i++) for (let c = 0; c < a.width; c++) d[i * a.width + c] = a.data[order[i] * a.width + c]; return {...a, data: d}; };
  const position = (a, shift) => { const x = real(a); return box.s ? attribute(round(Int16Array, x.map((v, i) => (v - (shift ? box.mid[i % 3] : 0)) / box.s)), 3, count, 'VEC3', true, true) : attribute(x, 3, count, 'VEC3', false, true); };
  names.forEach((name, i) => {
    const a = pickOut(src[i]), x = real(a), w = a.width;
    if (name === 'POSITION') q.attributes[name] = position(a, true);
    else if (!small) q.attributes[name] = name.startsWith('JOINTS') ? attribute(a.data, w, count, a.type, false) : attribute(x, w, count, a.type, false);
    else if (name === 'NORMAL' || name === 'TANGENT') q.attributes[name] = attribute(round(o['normal-bits'] === '16' ? Int16Array : Int8Array, x), w, count, a.type, true);
    else if (name.startsWith('TEXCOORD')) q.attributes[name] = x.every(v => v >= 0 && v <= 1) ? attribute(round(Uint16Array, x), w, count, a.type, true) : attribute(x, w, count, a.type, false);
    else if (name.startsWith('COLOR')) q.attributes[name] = attribute(round(Uint8Array, x), w, count, a.type, true);
    else if (name.startsWith('JOINTS')) q.attributes[name] = attribute(a.data.every(v => v < 256) ? Uint8Array.from(a.data) : a.data, w, count, a.type, false);
    else if (name === 'WEIGHTS_0' && !names.includes('WEIGHTS_1')) {
      const d = new Uint8Array(x.length);      // eight bits, and the sum stays exactly one
      for (let k = 0; k < count; k++) { const v = x.subarray(k * 4, k * 4 + 4), s = v[0] + v[1] + v[2] + v[3] || 1; let rest = 255, top = 0; for (let c = 0; c < 4; c++) { d[k * 4 + c] = Math.round(v[c] / s * 255); rest -= d[k * 4 + c]; if (v[c] > v[top]) top = c; } d[k * 4 + top] += rest; }
      q.attributes[name] = attribute(d, 4, count, 'VEC4', true);
    } else q.attributes[name] = attribute(a.data, w, count, a.type, a.normalized);
  });
  if (targets.length) q.targets = targets.map(t => Object.fromEntries(t.map(([name, a]) => { const b = pickOut(a); return [name, name === 'POSITION' ? position(b, false) : small && name === 'NORMAL' && real(b).every(v => Math.abs(v) <= 1) ? attribute(round(Int8Array, real(b)), b.width, count, b.type, true) : attribute(real(b), b.width, count, b.type, false)]; })));
  const T = count < 65535 ? Uint16Array : Uint32Array, ix = T.from(index), s = T.BYTES_PER_ELEMENT;
  q.indices = accessor({bufferView: store(ix, s, ix.length, (p.mode ?? 4) === 4 ? 'TRIANGLES' : 'NONE', 34963), componentType: CODE.get(T), count: ix.length, type: 'SCALAR'});
  return q;
}
for (const m of [...used.meshes].sort((a, b) => a - b)) { meshes.set(m, meshes.size); (r.meshes ??= []).push({...g.meshes[m], primitives: g.meshes[m].primitives.map(p => primitive(p, boxes.get(find(m))))}); }

// ---------------------------------------------------------------- the rest of the file
const nodeMap = new Map([...used.nodes].sort((a, b) => a - b).map((n, i) => [n, i])), skins = new Map([...used.skins].sort((a, b) => a - b).map((s, i) => [s, i]));
const moving = new Set((g.animations ?? []).flatMap(a => a.channels.map(c => c.target.node)));
for (const n of nodeMap.keys()) {
  const q = {...g.nodes[n]}; if (q.children) q.children = q.children.map(c => nodeMap.get(c));
  r.nodes.push(q);
}
for (const [n, i] of nodeMap) {
  const q = r.nodes[i]; if (q.mesh === undefined) continue;
  const b = boxes.get(find(q.mesh)), mesh = meshes.get(q.mesh); q.mesh = mesh;
  if (q.skin !== undefined) { q.skin = skins.get(q.skin); continue; }        // the skin's matrices carry the scaling
  if (!b.s) continue;
  if (q.children?.length || moving.has(n) || q.matrix) {                     // keep this node as it is and hang the mesh below it
    r.nodes.push({name: `${q.name ?? 'mesh'}_shape`, mesh, translation: b.mid, scale: [b.s, b.s, b.s], ...(q.weights ? {weights: q.weights} : {})});
    delete q.mesh; delete q.weights; q.children = [...(q.children ?? []), r.nodes.length - 1];
  } else {
    const [x, y, z, w] = q.rotation ?? [0, 0, 0, 1], s = q.scale ?? [1, 1, 1], v = b.mid.map((m, c) => m * s[c]);
    const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
    const turned = [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]];
    q.translation = (q.translation ?? [0, 0, 0]).map((k, c) => k + turned[c]); q.scale = s.map(k => k * b.s);
  }
}
r.scenes.push({...(g.scenes?.[g.scene ?? 0] ?? {}), nodes: (g.scenes?.[g.scene ?? 0]?.nodes ?? [...used.nodes]).map(n => nodeMap.get(n))});
if (skins.size) r.skins = [...skins.keys()].map(s => {
  const k = {...g.skins[s], joints: g.skins[s].joints.map(j => nodeMap.get(j))}; if (k.skeleton !== undefined) k.skeleton = nodeMap.get(k.skeleton);
  if (k.skeleton === undefined) delete k.skeleton;
  const b = skinMesh.has(s) ? boxes.get(find(skinMesh.get(s))) : {s: 0}, inv = k.inverseBindMatrices !== undefined ? real(raw(k.inverseBindMatrices)).slice() : Float32Array.from({length: 16 * k.joints.length}, (_, i) => i % 16 % 5 === 0 ? 1 : 0);
  if (b.s) for (let j = 0; j < inv.length; j += 16) { for (let c = 0; c < 4; c++) inv[j + 12 + c] += inv[j + c] * b.mid[0] + inv[j + 4 + c] * b.mid[1] + inv[j + 8 + c] * b.mid[2]; for (let c = 0; c < 12; c++) inv[j + c] *= b.s; }
  k.inverseBindMatrices = accessor({bufferView: store(inv, 64, k.joints.length, 'ATTRIBUTES'), componentType: 5126, count: k.joints.length, type: 'MAT4'});
  return k;
});
if (g.animations?.length) {
  r.animations = g.animations.map(a => { const c = a.channels.filter(x => x.target.node === undefined || nodeMap.has(x.target.node)); return {...a, samplers: a.samplers.map(s => ({...s, input: plain(s.input), output: plain(s.output)})), channels: c.map(x => ({...x, target: {...x.target, ...(x.target.node !== undefined ? {node: nodeMap.get(x.target.node)} : {})}}))}; }).filter(a => a.channels.length);
  if (!r.animations.length) delete r.animations;
}
const textures = new Map(), images = new Map(), byContent = new Map(), byTexture = new Map();
for (const t of [...used.textures].sort((a, b) => a - b)) {
  const src = g.textures[t], i = imageOf(src), p = pictures.get(i); if (!p) continue;
  if (!images.has(i)) {
    const h = createHash('sha1').update(p.data).digest('hex');
    if (!byContent.has(h)) { byContent.set(h, (r.images ??= []).length); r.bufferViews.push({buffer: 0, byteOffset: put(p.data), byteLength: p.data.length}); r.images.push({name: p.name, mimeType: p.mime ?? `image/${measure(p.data)[2]}`, bufferView: r.bufferViews.length - 1}); }
    images.set(i, byContent.get(h));
  }
  const q = p.mime === 'image/webp' ? {extensions: {EXT_texture_webp: {source: images.get(i)}}} : p.mime === 'image/ktx2' ? {extensions: {KHR_texture_basisu: {source: images.get(i)}}} : {source: images.get(i)};
  if (src.sampler !== undefined) { const s = JSON.stringify(g.samplers[src.sampler]); r.samplers ??= []; let k = r.samplers.findIndex(x => JSON.stringify(x) === s); if (k < 0) k = r.samplers.push(g.samplers[src.sampler]) - 1; q.sampler = k; }
  const key = JSON.stringify(q);
  if (!byTexture.has(key)) byTexture.set(key, (r.textures ??= []).push(q) - 1);
  textures.set(t, byTexture.get(key));
}
const swap = m => { if (Array.isArray(m)) return m.map(swap); if (!m || typeof m !== 'object') return m; return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, /Texture$/.test(k) && v?.index !== undefined ? {...swap(v), index: textures.get(v.index)} : swap(v)])); };
if (materials.size) r.materials = [...materials.keys()].map(m => swap(g.materials[m]));
for (const k of ['cameras', 'extras', 'extensions']) if (g[k]) r[k] = g[k];
const handled = ['KHR_mesh_quantization', 'EXT_texture_webp', 'KHR_texture_basisu', ...MESHOPT], text = JSON.stringify(r);
const now = [...(small ? ['KHR_mesh_quantization'] : []), ...(text.includes('"EXT_texture_webp"') ? ['EXT_texture_webp'] : []), ...(text.includes('"KHR_texture_basisu"') ? ['KHR_texture_basisu'] : []), ...(fallback ? ['EXT_meshopt_compression'] : [])];
r.extensionsUsed = [...new Set([...(g.extensionsUsed ?? []).filter(e => !handled.includes(e) && text.includes(`"${e}"`)), ...now])]; r.extensionsRequired = [...new Set([...(g.extensionsRequired ?? []).filter(e => !handled.includes(e) && text.includes(`"${e}"`)), ...now])];
for (const k of ['extensionsUsed', 'extensionsRequired']) if (!r[k].length) delete r[k];
r.buffers.push({byteLength: at}); if (fallback) r.buffers.push({byteLength: fallback, extensions: {EXT_meshopt_compression: {fallback: true}}});

let js = Buffer.from(JSON.stringify(r)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
const body = Buffer.concat(chunks), head = Buffer.alloc(20), mid = Buffer.alloc(8);
head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + body.length, 8); head.writeUInt32LE(js.length, 12); head.writeUInt32LE(0x4e4f534a, 16); mid.writeUInt32LE(body.length, 0); mid.writeUInt32LE(0x004e4942, 4);
writeFileSync(output, Buffer.concat([head, js, mid, body]));

const after = 28 + js.length + body.length, pics = [...pictures.values()], picBytes = (r.images ?? []).reduce((s, i) => s + r.bufferViews[i.bufferView].byteLength, 0);
console.log(`OUT  ${output}: ${mb(after)} (${(after / before * 100).toFixed(0)} % of the input) = pictures${kb(picBytes)}, geometry and animation${kb(body.length - picBytes)}, description${kb(js.length)}`);
console.log(`     vertices ${stats.in.toLocaleString('en')} -> ${stats.out.toLocaleString('en')}; pictures ${mb(memory(pics))} on the graphics card; written with ${encoder ? 'meshopt' : 'no meshopt'}${sharp ? ', sharp' : cwebp ? ', cwebp' : ''}`);
if (coarse) console.log(`     positions are exact to ${(coarse * 1000).toFixed(3)} mm in the mesh's own unit${coarse > .001 ? '. That is coarse: split the model or use --no-meshopt with float positions' : ''}`);
for (const p of pics) { const [w, h, kind] = measure(p.data); console.log(`     ${p.name}: ${w} x ${h} ${kind},${kb(p.data.length)}`); }
if (now.length) console.log(`     the viewer must support: ${now.join(', ')}`);
