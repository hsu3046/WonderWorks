// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Source files from Olaf Frohn's d3-celestial, BSD 3-Clause (docs/THIRD_PARTY.txt).
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const [stars,lines]=process.argv.slice(2)
const digest=b=>createHash('sha256').update(b).digest('hex')
const records=file=>JSON.parse(readFileSync(file,'utf8')).features
const points=records(stars),paths=records(lines),segments=[]
const ids=new Set(paths.map(f=>f.id))
for(const shape of paths)for(const path of shape.geometry.coordinates)
  for(let j=1;j<path.length;j++)segments.push([path[j-1],path[j]])
assert.deepEqual([points.length,segments.length,ids.size],[5044,743,88])
const pack=Buffer.alloc(16+points.length*12+segments.length*16)
pack.write('SKY3');pack.writeUInt32LE(points.length,4)
pack.writeUInt32LE(segments.length,8);pack.writeUInt32LE(ids.size,12)
let off=16
function direction([ra,dec]){
  assert.ok(Math.abs(ra)<=180&&Math.abs(dec)<=90)
  pack.writeInt32LE(Math.round(ra*10000),off)
  pack.writeInt32LE(Math.round(dec*10000),off+4);off+=8
}
for(const {geometry,properties:{mag,bv}} of points){
  direction(geometry.coordinates)
  pack.writeInt16LE(Math.round(mag*100),off)
  pack.writeInt16LE(Math.round((bv===''||bv==null?.42:Number(bv))*1000),off+2)
  off+=4
}
for(const [a,b] of segments){direction(a);direction(b)}
assert.equal(off,pack.length)
mkdirSync('public/night',{recursive:true})
writeFileSync('public/night/catalogue.bin',pack)
const manifest={credit:'Olaf Frohn, d3-celestial, BSD-3-Clause. XHIP by Anderson & Francis. Line figures based on the IAU charts.',
  source:'https://github.com/ofrohn/d3-celestial/tree/master/data',
  starsSha256:digest(readFileSync(stars)),linesSha256:digest(readFileSync(lines)),
  stars:points.length,segments:segments.length,figures:[...ids].sort(),
  data:{'catalogue.bin':digest(pack),'moon.webp':digest(readFileSync('public/night/moon.webp')),'sky.webp':digest(readFileSync('public/night/sky.webp'))}}
const lighting=JSON.parse(readFileSync('tools/lighting.json','utf8'))
for(const entry of Object.values(lighting))manifest.data[entry.file]=digest(readFileSync('public/night/'+entry.file))
writeFileSync('tools/night.json',JSON.stringify(manifest,null,2)+'\n')
console.log(points.length,segments.length,ids.size,pack.length)
