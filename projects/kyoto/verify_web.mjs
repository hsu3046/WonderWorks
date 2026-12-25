// SPDX-License-Identifier: GPL-3.0-only
import {strict as assert} from 'node:assert'
import {readFileSync, readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {resolve} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
const root=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('./dist/',import.meta.url))
const {motion,shots,Flight,lap,duration}=await import(pathToFileURL(resolve(root,'flight.js')))
const asset=name=>readFileSync(resolve(root,'assets',name))
const binary=name=>gunzipSync(asset(name+'.binz'))
const meta=JSON.parse(asset('scene.json'))
const data=binary('track')
const flight=new Flight(new Float32Array(data.buffer,data.byteOffset,data.byteLength/4))
assert.equal(meta.sets.length,5)
assert.equal(meta.sets.reduce((n,set)=>n+set.far.flat().length,0),425)
assert(!readdirSync(resolve(root,'assets')).some(file=>file.endsWith('.mp4')))
assert(!readFileSync(resolve(root,'index.html'),'utf8').includes('<video'))
for(const [id,[,,n,rows]] of Object.entries(meta.textures)) {
  for(let j=0;j<n/rows;j++) assert.equal(asset(id+'-'+j+'.webp').toString('ascii',8,12),'WEBP')
}
function checkBounds(name,size) {
  const boxes=binary(name+'-bounds')
  assert.equal(boxes.length%32,0)
  let start=0
  for(let j=0;j<boxes.length;j+=32) {
    assert.equal(boxes.readFloatLE(j),start)
    const count=boxes.readFloatLE(j+4)
    assert(count>0 && count%3===0)
    start+=count
  }
  assert.equal(start,size)
}
checkBounds('districts',binary('districts').length/12)
for(const [i,set] of meta.sets.entries()) {
  assert.equal(binary('set'+i+'-shadow').length,set.shadows*480*320*2)
  assert.equal(binary('set'+i+'-lights').length%16,0)
  const size=binary('set'+i+'-mesh').length/28
  const index=binary('set'+i+'-indices')
  assert(Number.isInteger(size) && index.length%12===0)
  let id=0
  for(let k=0;k<index.length;k+=4) {
    id=(id+index.readUInt32LE(k))>>>0
    assert(id<size)
  }
  checkBounds('set'+i,index.length/4)
}
const {CameraControl}=await import(pathToFileURL(resolve(root,'camera.js')))
const view=new Float32Array(60)
const controls=new CameraControl(view)
const set=meta.sets[0]
const render=()=>flight.camera(view,motion(0,true),set,0,false,1536,controls.yaw,controls.pitch,0,0,controls.offset)
render()
const initial=view.slice()
controls.turn(800,900,true)
assert(Math.abs(controls.yaw)<.17 && Math.abs(controls.pitch)<.11)
controls.center()
controls.turn(Math.PI/.0046,0,false)
render()
assert(view[13]*initial[13]<-.99)
// The arrows turn like a drag, within the same limits in flight, and never move the camera.
for(const flying of [true,false]) {
  controls.center()
  controls.key('ArrowRight',true);controls.key('ArrowUp',true)
  for(let k=0;k<60;k++) controls.step(1000+k*20,false,flying)
  assert(controls.yaw>.1 && controls.pitch>.1)
  assert(!flying || controls.yaw<.17 && controls.pitch<.11)
  assert(!controls.offset.x && !controls.offset.y && !controls.offset.z)
}
// WASD moves at twice the pace it had, and faster still once Shift is on.
const travel=fast=>{
  controls.center();controls.key('KeyW',true)
  for(let k=0;k<=50;k++) controls.step(1000+k*20,fast,false)
  return Math.hypot(controls.offset.x,controls.offset.y,controls.offset.z)
}
assert(travel(true)>travel(false)*4)
controls.center()
controls.turn(Math.PI/.0046,0,false)
controls.key('KeyW',true)
controls.step(100,true,false)
controls.release()
controls.magnify(100)
render()
assert(view[1]<initial[1] && controls.offset.zoom===4.5)
controls.resume()
controls.step(performance.now()+600,false,true)
render()
assert.deepEqual(view,initial)
let last=-1,peak=0,held=0
const camera=new Float32Array(60)
for(let k=0;k<lap*1000;k++) {
  const t=k/1000,m=motion(t,true),{main,alt,blend}=shots(m)
  assert(m.route>=last-1e-9 && m.route<lap)
  assert.equal(motion(t,false).route,t)
  if(alt!==-1) assert.equal(m.route,t)
  for(const i of [main,alt]) if(i>=0) {
    const set=meta.sets[i]
    for(const mirror of (i===3?[false]:[false,true])) {
      flight.camera(camera,m,set,i,mirror,1152,0,0,blend,0)
      assert(camera.every(Number.isFinite))
      assert(camera[52]>=0 && camera[53]<set.far[+mirror].length)
    }
  }
  if(m.speed<1e-7) held++
  peak=Math.max(peak,m.speed)
  last=m.route
}
assert.deepEqual(motion(duration,true),motion(0,true))
assert(held>=565 && peak>2.18)
const audio=asset('kyoto.m4a')
assert.equal(audio.toString('ascii',4,8),'ftyp')
assert(audio.equals(readFileSync(new URL('./public/assets/kyoto.m4a',import.meta.url))))
const html=readFileSync(resolve(root,'index.html'),'utf8')
assert(html.includes('京都夜行') && html.includes('lang="en"'))
for(const name of readdirSync(root).filter(n=>/\.(html|js)$/.test(n))) {
  assert.doesNotMatch(readFileSync(resolve(root,name),'utf8'),/\p{Script=Hangul}/u)
}
console.log('Validated five sets, 425 depth plates, '+lap*1000+' flight positions and loop, peak '+peak.toFixed(3)+'x')
