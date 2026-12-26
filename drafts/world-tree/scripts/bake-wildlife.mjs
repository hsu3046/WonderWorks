// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
// Optional art preparation only. Releases already include the compact meshes and maps.
// node scripts/bake-wildlife.mjs <folder containing the original four Tripo GLBs>
import {rearFeet} from './hare-bind.mjs';
import {winterCoat} from './winter-coat.mjs';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
const src=process.argv[2],out=resolve(import.meta.dirname,'../public/animals');
assert.ok(src,'Pass a local folder of original GLBs');
await mkdir(out,{recursive:true});
for(const name of ['owl','fox','hare','squirrel']){
  const raw=await readFile(resolve(src,name+'.glb'));
  assert.equal(raw.toString('ascii',0,4),'glTF');
  const end=20+raw.readUInt32LE(12), doc=JSON.parse(raw.toString('utf8',20,end));
  const bin=end+8;
  assert.deepEqual(Object.keys(doc.nodes[0]).sort(),['mesh','name']);
  assert.equal(doc.nodes.length,1);
  const p=doc.meshes[0].primitives[0];
  assert.equal(p.mode,4);
  const read=(n,k,kind=Float32Array)=>{
    const a=doc.accessors[n],v=doc.bufferViews[a.bufferView];
    assert.equal(a.componentType,kind===Float32Array?5126:kind===Int8Array?5120:5125);
    assert.equal(v.byteStride??kind.BYTES_PER_ELEMENT*k,kind.BYTES_PER_ELEMENT*k);
    return new kind(raw.buffer,raw.byteOffset+bin+(v.byteOffset??0)+(a.byteOffset??0),a.count*k);
  };
  const pos=read(p.attributes.POSITION,3),normal=read(p.attributes.NORMAL,3);
  assert.equal(doc.accessors[p.attributes.TANGENT].normalized,true);
  const tangent=read(p.attributes.TANGENT,4,Int8Array),uv=read(p.attributes.TEXCOORD_0,2);
  const index=read(p.indices,1,Uint32Array);
  winterCoat(name,pos,normal,index);
  const count=pos.length/3;
  assert.ok(count<65536&&index.every(i=>i<count));
  // Signed normalized vertex directions, unorm UVs and an exact half-metre box.
  // Keep the GLTF tangent handedness, especially on the mirrored UV islands.
  const pack=(samples,type,scale,min=-1)=>{
    const data=type.from(samples,v=>{
      assert.ok(v>=min-.00001&&v<=1.00001);
      return Math.round(Math.max(min,Math.min(scale===65534?.5:1,v))*scale);
    });
    return Buffer.from(data.buffer);
  };
  const pads=name==='hare'?rearFeet(pos,index):Buffer.alloc(0);
  const mesh=Buffer.concat([
    Buffer.from(Uint32Array.of(pads.length?0x32574146:0x31574146,count,index.length).buffer),
    pack(pos,Int16Array,65534,-.5),pack(uv,Uint16Array,65535,0),
    Buffer.from(Uint16Array.from(index).buffer),pack(normal,Int8Array,127),Buffer.from(tangent),pads
  ]);
  await writeFile(resolve(out,name+'.bin'),mesh);
  const mat=doc.materials[p.material];
  for(const [id,suffix,width,quality] of [
    [mat.pbrMetallicRoughness.baseColorTexture.index,'',1024,93],[mat.normalTexture.index,'-n',768,88]
  ]){
    const image=doc.images[doc.textures[id].source],v=doc.bufferViews[image.bufferView];
    const head=bin+(v.byteOffset??0);
    const input=raw.subarray(head,head+v.byteLength);
    const tmp=await mkdtemp(resolve(tmpdir(),'world-tree-'));
    const imagePath=resolve(tmp,suffix?'normal.png':'fur.jpg');
    try{
      await writeFile(imagePath,input);
      execFileSync('cwebp',['-quiet','-resize',String(width),'0','-sharp_yuv','-m','6','-q',
        String(quality),imagePath,'-o',resolve(out,name+suffix+'.webp')]);
    }finally{await rm(tmp,{recursive:true})}
  }
  console.log(name,count,'vertices,',index.length/3,'triangles');
}
