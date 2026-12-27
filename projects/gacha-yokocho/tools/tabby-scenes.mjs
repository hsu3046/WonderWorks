// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Split the two detail levels into separate scenes to avoid superimposed geometry
// in GLB viewers. The embedded texture and the Studio provenance stay shared.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
const [source,output]=process.argv.slice(2)
const f=readFileSync(source)
assert.equal(f.readUInt32LE(8),f.length)
const end=20+f.readUInt32LE(12),g=JSON.parse(f.toString('utf8',20,end))
assert.equal(g.nodes.length,2)
assert.equal(g.images.length,1)
g.scenes=['Tabby','Shelf'].map(name=>{
  const index=g.nodes.findIndex(n=>n.name===name)
  assert(index>=0)
  const n=g.nodes[index]
  const primitive=g.meshes[n.mesh].primitives[0]
  const triangles=g.accessors[primitive.indices].count/3
  assert(Math.abs(triangles-(name==='Tabby'?32000:8500))<=4)
  assert(n.extras.AIGC)
  return {name:name==='Tabby'?'Collectible':'Window',nodes:[index]}
})
g.scene=0
g.asset.extras={...g.asset.extras,AIGC:g.nodes[0].extras.AIGC}
g.asset.copyright='AIB Inc. (https://www.aib.vote) · GPT Image and Tripo Studio HD 3.1 · 2026-12-27'
const json=Buffer.from(JSON.stringify(g)),pad=Buffer.alloc((-json.length)&3,0x20)
const file=Buffer.concat([f.subarray(0,20),json,pad,f.subarray(end)])
file.writeUInt32LE(file.length,8);file.writeUInt32LE(json.length+pad.length,12)
writeFileSync(output,file,{flag:'wx'})
console.log('One 2K map, two detail levels,',file.length,'bytes')
