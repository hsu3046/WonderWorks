// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Keep the original vertices and surface channels. Only triangle connectivity
// changes in the distant view. The editable GLBs always use the source indices.
import {MeshoptSimplifier as simplifier, MeshoptEncoder as encoder} from 'meshoptimizer'
import {writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {workflow} from './assemble.mjs'
import assert from 'node:assert/strict'
globalThis.matchMedia=()=>({matches:false})
await Promise.all([simplifier.ready,encoder.ready])
const api=await workflow(),chunks=[]
const manifest={version:1,bytes:0,sha256:'',models:{}}
let complete=0,overview=0
const array=s=>s.array instanceof Float32Array&&!s.isInterleavedBufferAttribute?s.array:
  Float32Array.from({length:3*s.count},(_,i)=>s.getComponent(Math.floor(i/3),i%3))
try{
  for(const meta of api.atlas){
    const {model}=await api.assemble(meta)
    const entries=[]
    for(const [part,mesh] of model.group.children.entries()){
      const geo=mesh.geometry,{position:p,normal:n}=geo.attributes
      const count=geo.index?.count??p.count
      complete+=count;overview+=count
      // Textured scans keep their seams and UV islands. Thin freestanding
      // aerials and tiny groups cost less to render than to switch between.
      if(!geo.index||count<4500*3||mesh.name==='photo')continue
      const v=array(p),normals=array(n),index=new Uint32Array(geo.index.array)
      const maxY=geo.boundingBox.max.y,minY=geo.boundingBox.min.y
      const locks=Uint8Array.from({length:p.count},(_,k)=>+(v[3*k+1]>=maxY-.012||v[3*k+1]<=minY+.002))
      const truss=meta.id==='eiffel'||meta.id==='skytree'||meta.id==='tokyo'
      const trim=meta.id==='burj'&&mesh.name==='trim'
      const tolerance=truss?.15:trim?.49:.32
      const fraction=truss?.22:.115
      const [indices,error]=simplifier.simplifyWithAttributes(index,v,3,normals,3,[.105,.105,.105],locks,
        Math.floor(count*fraction/3)*3,tolerance,['ErrorAbsolute','Permissive','Prune'])
      if(indices.length===0||indices.length>count*.82)continue
      let low=Infinity,high=-Infinity
      for(const i of indices){
        assert(i<p.count)
        const y=v[i*3+1]
        low=Math.min(low,y);high=Math.max(high,y)
      }
      // Keep the exact visible bottom and tip of every selected component.
      if(Math.max(Math.abs(low-minY),Math.abs(high-maxY))>.0005)continue
      const encoded=encoder.encodeGltfBuffer(new Uint8Array(indices.buffer,indices.byteOffset,indices.byteLength),indices.length,4,'TRIANGLES')
      entries.push({part,material:mesh.name,vertices:p.count,full:count,far:indices.length,
        start:manifest.bytes,length:encoded.length,errorMetres:+error.toFixed(5)})
      manifest.bytes+=encoded.length
      chunks.push(encoded)
      overview+=indices.length-count
    }
    manifest.models[meta.id]=entries
    model.dispose()
  }
  const bytes=Buffer.concat(chunks)
  assert.equal(bytes.length,manifest.bytes)
  manifest.sha256=createHash('sha256').update(bytes).digest('hex')
  writeFileSync('public/distance.bin',bytes)
  writeFileSync('tools/distance.json',JSON.stringify(manifest,null,2)+'\n')
  console.log('Full and distant triangles',complete/3,overview/3,'bytes',bytes.length)
}finally{await api.close()}
