// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Decode the Studio export offline for Blender, preserving the original JPEG and attribution.
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const [source,target]=process.argv.slice(2)
if(!source||!target)throw Error('Specify the original GLB and a fresh output path')
const f=readFileSync(source)
assert.equal(f.toString('ascii',0,4),'glTF');assert.equal(f.readUInt32LE(8),f.length)
const length=f.readUInt32LE(12),document=JSON.parse(f.toString('utf8',20,20+length))
const data=f.subarray(28+length)
const key='EXT_meshopt_compression'
assert(document.extensionsRequired.includes(key))
await MeshoptDecoder.ready
let offset=0
const bytes=[]
for(const view of document.bufferViews){
  const code=view.extensions?.[key]
  const desc=code??view
  assert.equal(desc.buffer,0)
  const start=desc.byteOffset??0,src=data.subarray(start,start+desc.byteLength)
  let chunk=src
  if(code){
    assert.equal(view.byteLength,code.count*code.byteStride)
    chunk=Buffer.alloc(view.byteLength)
    MeshoptDecoder.decodeGltfBuffer(chunk,code.count,code.byteStride,src,code.mode,code.filter??'NONE')
    delete view.extensions[key]
    if(!Object.keys(view.extensions).length)delete view.extensions
  }
  assert.equal(chunk.length,view.byteLength)
  view.buffer=0;view.byteOffset=offset
  const pad=Buffer.alloc((-chunk.length)&3)
  bytes.push(chunk,pad);offset+=chunk.length+pad.length
}
document.buffers=[{byteLength:offset}]
for(const name of ['extensionsRequired','extensionsUsed']){
  document[name]=document[name].filter(x=>x!==key)
  if(!document[name].length)delete document[name]
}
const raw=Buffer.from(JSON.stringify(document))
const json=Buffer.concat([raw,Buffer.alloc((-raw.length)&3,32)])
const words=(...numbers)=>{const b=Buffer.alloc(numbers.length*4);numbers.forEach((x,i)=>b.writeUInt32LE(x,i*4));return b}
const total=28+json.length+offset
const out=Buffer.concat([words(0x46546c67,2,total,json.length,0x4e4f534a),json,words(offset,0x004e4942),...bytes])
assert.equal(total,out.length)
writeFileSync(target,out,{flag:'wx'})
console.log('Decoded',out.length,'bytes')
