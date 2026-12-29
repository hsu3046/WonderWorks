// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Offline authoring only. The bundled GLBs do not need a network, Blender, or a Basis worker.
import { readFileSync, writeFileSync, copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const source = process.argv[2];
if (!source) throw Error('From the work directory, run node tools/prepare.mjs PATH_TO_TEVY_GLB_FILES');

function unpack(buffer) {
  if (buffer.toString('ascii',0,4) !== 'glTF' || buffer.readUInt32LE(8) !== buffer.length) throw Error('Invalid GLB');
  const end = 20 + buffer.readUInt32LE(12);
  return { doc: JSON.parse(buffer.toString('utf8',20,end)), bin: buffer.subarray(end+8) };
}
function write(path, doc, bytes) {
  const padded = x => (x+3)&~3;
  doc.buffers[0].byteLength = bytes.length;
  const json = Buffer.from(JSON.stringify(doc)), size = padded(json.length);
  const glb = Buffer.alloc(28 + size + padded(bytes.length));
  glb.write('glTF'); glb.writeUInt32LE(2,4); glb.writeUInt32LE(glb.length,8);
  glb.writeUInt32LE(size,12); glb.write('JSON',16); glb.fill(32,20,20+size); json.copy(glb,20);
  glb.writeUInt32LE(padded(bytes.length),20+size); glb.write('BIN',24+size); bytes.copy(glb,28+size);
  writeFileSync(path,glb);
  console.log(path,glb.length);
}

// Keep the animation tracks, compressed mesh and bind poses unchanged. Repack the single
// base colour map as WebP. The tank supplies its own specular and caustic lighting.
function tevy(name, hash, basis) {
  const input = readFileSync(resolve(source,name+'.glb'));
  if (createHash('sha256').update(input).digest('hex') !== hash) throw Error('Unexpected tevy v1 file '+name);
  const {doc,bin} = unpack(input);
  const albedo = doc.images[doc.textures[0].extensions.KHR_texture_basisu.source];
  const v = doc.bufferViews[albedo.bufferView];
  const ktx = new basis.KTX2File(new Uint8Array(bin.subarray(v.byteOffset,v.byteOffset+v.byteLength)));
  const rgba = Buffer.alloc(ktx.getImageTranscodedSizeInBytes(0,0,0,13));
  const size = ktx.getWidth()+'x'+ktx.getHeight();
  if (!ktx.startTranscoding() || !ktx.transcodeImage(rgba,0,0,0,13,0,-1,-1)) throw Error('Cannot unpack '+name);
  ktx.close(); ktx.delete();
  const png = execFileSync('ffmpeg',['-loglevel','error','-f','rawvideo','-pixel_format','rgba','-video_size',size,
    '-i','pipe:0','-frames:v','1','-c:v','png','-f','image2pipe','pipe:1'],{input:rgba,maxBuffer:32e6});
  const pic = execFileSync('cwebp',['-quiet','-q','93','-o','-','--','-'],{input:png,maxBuffer:8e6});
  const first = doc.bufferViews[3].extensions.EXT_meshopt_compression.byteOffset;
  const off = (pic.length+3)&~3;
  doc.bufferViews = [{buffer:0,byteOffset:0,byteLength:pic.length},...doc.bufferViews.slice(3)];
  for (const view of doc.bufferViews.slice(1)) {
    const a = view.extensions?.EXT_meshopt_compression ?? view;
    if (a.buffer !== 0 || a.byteOffset < first) throw Error('Unexpected mesh layout');
    a.byteOffset += off-first;
  }
  for (const a of doc.accessors) a.bufferView -= 2;
  doc.images = [{bufferView:0,mimeType:'image/webp'}];
  doc.textures = [{sampler:0,extensions:{EXT_texture_webp:{source:0}}}];
  doc.materials = [{name,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0}}];
  for (const key of ['extensionsRequired','extensionsUsed'])
    doc[key]=doc[key].filter(x=>x!=='KHR_materials_specular').map(x=>x==='KHR_texture_basisu'?'EXT_texture_webp':x);
  write('public/fish/'+name+'.glb',doc,Buffer.concat([pic,Buffer.alloc(off-pic.length),bin.subarray(first)]));
}

// Retain just the small clothing silhouettes and bone weights. No face or colour textures.
function figure(name,index) {
  const {doc,bin} = unpack(readFileSync('../../projects/november/quarantine/people/'+name+'.glb'));
  const p = doc.meshes[1].primitives[0];
  const accessors = [p.attributes.POSITION,p.attributes.NORMAL,p.attributes.JOINTS_0,p.attributes.WEIGHTS_0,p.indices].map(i=>doc.accessors[i]);
  const pieces = [], bufferViews = [];
  let offset = 0, virtual = 0;
  for (const a of accessors) {
    const v = doc.bufferViews[a.bufferView];
    const m = v.extensions.EXT_meshopt_compression;
    pieces.push(bin.subarray(m.byteOffset,m.byteOffset+m.byteLength), Buffer.alloc((-m.byteLength)&3));
    m.byteOffset=offset; offset+=(m.byteLength+3)&~3;
    virtual = Math.max(virtual,v.byteLength);
    a.bufferView=bufferViews.length; bufferViews.push(v);
  }
  const ext=['EXT_meshopt_compression','KHR_mesh_quantization'];
  const {bones,head,tail,parent,scale}=doc.scenes[0].extras;
  write('public/people/visitor-'+index+'.glb',{
    asset:{version:'2.0',generator:'Kuroshio · visitor silhouettes',copyright:doc.asset.copyright},
    extensionsRequired:ext,extensionsUsed:ext,accessors,bufferViews,
    buffers:[{byteLength:offset},{...doc.buffers[1],byteLength:virtual}],
    meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,_JOINTS:2,_WEIGHTS:3},indices:4}]}],
    nodes:[{mesh:0}],scenes:[{nodes:[0],extras:{bones,head,tail,parent,scale}}],scene:0
  },Buffer.concat(pieces));
}

const dir = mkdtempSync(join(tmpdir(),'kuroshio-basis-'));
try {
  const path = join(dir,'basis.cjs');
  copyFileSync(require.resolve('three/addons/libs/basis/basis_transcoder.js'),path);
  const basis = await require(path)({wasmBinary:readFileSync(require.resolve('three/addons/libs/basis/basis_transcoder.wasm'))});
  basis.initializeBasis();
  tevy('manta','ba1f60c897ed04f2aa90461cbfab4bf88c5f3f23bf9cad33dd1fa088c3f2dad4',basis);
  tevy('reef','3546a8d9437bc4c9bdc8ca2c8ad2c3a3767534e9dd7d4ed3cfae07ec19034a24',basis);
} finally { rmSync(dir,{recursive:true}); }
['worker','nurse','guard','patient'].forEach(figure);
for (const id of ['aji','shimaaji','kihada','kanpachi','tsubameuo','kue','isaki','saba','katsuo','buri'])
  copyFileSync('../../projects/aquarium/public/fish/'+id+'_lo.glb','public/fish/'+id+'.glb');
