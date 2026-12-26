// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Optional authoring step, using the original Tripo Studio MCP GLB.
// The runtime uses the small, prepacked geometry without shipping a decoder.
import {winterCoat} from './winter-coat.mjs';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {BufferAttribute,BufferGeometry} from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const input=process.argv[2],out=resolve(import.meta.dirname,'../public/animals');
const raw=await readFile(input);
assert.equal(raw.toString('ascii',0,4),'glTF');
const end=20+raw.readUInt32LE(12),doc=JSON.parse(raw.toString('utf8',20,end)),bin=end+8;
assert.equal(doc.nodes.length,1);
await MeshoptDecoder.ready;
const read=(i,Type)=>{
  const a=doc.accessors[i],view=doc.bufferViews[a.bufferView];
  const {count,byteOffset,byteLength,byteStride,mode,filter}=view.extensions.EXT_meshopt_compression;
  const bytes=new Uint8Array(count*byteStride);
  MeshoptDecoder.decodeGltfBuffer(bytes,count,byteStride,raw.subarray(bin+byteOffset,bin+byteOffset+byteLength),mode,filter);
  return new Type(bytes.buffer);
};
const p=doc.meshes[0].primitives[0],a=p.attributes;
const pos=read(a.POSITION,Float32Array),normal=read(a.NORMAL,Int8Array),uv=read(a.TEXCOORD_0,Float32Array),idx=read(p.indices,Uint16Array);
const n=pos.length/3;
assert.ok(n<65536&&n===normal.length/4&&n===uv.length/2&&idx.every(v=>v<n));
const normals=normal.filter((v,i)=>i%4!==3);
winterCoat('stag',pos,normals,idx);
const g=new BufferGeometry();
g.setIndex(new BufferAttribute(idx,1));
g.setAttribute('position',new BufferAttribute(pos,3));
g.setAttribute('normal',new BufferAttribute(normals,3,true));
g.setAttribute('uv',new BufferAttribute(uv,2));
g.computeTangents();
const pack=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const tangent=Int8Array.from(g.attributes.tangent.array,v=>Math.round(Math.max(-1,Math.min(v,1))*127));
for(let i=1;i<pos.length;i+=3)pos[i]-=.5;
assert.ok(pos.every(v=>Math.abs(v)<=.5001)&&uv.every(v=>v>=0&&v<=1));
await writeFile(resolve(out,'stag.bin'),Buffer.concat([
  pack(new Uint32Array([0x31574146,n,idx.length])),
  pack(Int16Array.from(pos,v=>Math.round(65534*v))),
  pack(Uint16Array.from(uv,v=>Math.round(65535*v))),
  pack(idx),pack(normals),pack(tangent),
]));
const mat=doc.materials[p.material],temp=await mkdtemp(resolve(tmpdir(),'hart-'));
try{
  for(const [i,suffix,width] of [[mat.pbrMetallicRoughness.baseColorTexture.index,'',1536],[mat.normalTexture.index,'-n',1024]]){
    const image=doc.images[doc.textures[i].source],v=doc.bufferViews[image.bufferView];
    const file=resolve(temp,'layer.jpg'),start=bin+(v.byteOffset??0);
    await writeFile(file,raw.subarray(start,start+v.byteLength));
    execFileSync('cwebp',['-quiet','-resize',String(width),'0','-sharp_yuv','-q','91',file,'-o',resolve(out,'stag'+suffix+'.webp')]);
  }
}finally{await rm(temp,{recursive:true,force:true})}
console.log('Tripo Studio stag',n,'vertices,',idx.length/3,'triangles');
