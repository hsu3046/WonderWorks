// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {createServer} from 'vite'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
globalThis.matchMedia=()=>({matches:false})
const server=await createServer({server:{middlewareMode:true,hmr:false,watch:null},configFile:false,optimizeDeps:{noDiscovery:true,include:[]}})
try{
  const {Street}=await server.ssrLoadModule('/src/street.ts')
  const model={origin:{value:0},size:{x:120,z:120},meta:{id:'lotte',height:555.7},tip:{x:0,z:0}}
  const results=[]
  for(const hz of [30,60,120]){
    const s=new Street()
    s.resize(1280,800);s.start([model],model)
    const tick=()=>s.advance(1/hz,false)
    const p=s.camera.position,base=p.clone(),yaw=s.yaw
    s.key('KeyW',true)
    let peak=0,roll=0,at1=0
    for(let i=1;i<=3*hz;i++){
      if(i===hz*2)s.aim()
      tick()
      if(i===hz)at1=p.distanceTo(base)
      peak=Math.max(peak,Math.abs(p.y-base.y))
      roll=Math.max(roll,Math.abs(s.camera.rotation.z))
    }
    const at3=p.distanceTo(base)
    s.key('KeyW',false)
    for(let i=0;i<2*hz;i++)tick()
    assert.ok(!s.moving)
    assert.equal(p.y,base.y)
    s.reset()
    s.look(120,0,false);tick()
    const first=(s.yaw-yaw)*180/Math.PI
    for(let i=0;i<hz;i++)tick()
    const total=(s.yaw-yaw)*180/Math.PI
    assert.ok(Math.abs(total-120*.00269*180/Math.PI)<.00001)
    s.reset()
    s.x=0;s.yaw=0
    s.key('KeyW',true)
    for(let i=0;i<9*hz;i++)tick()
    const blocked=Math.abs(p.y-base.y)
    assert.ok(blocked===0&&p.z===62.25)
    assert.ok(peak>.02&&peak<=.0271&&roll<.002)
    assert.ok(at1>8&&at3>31)
    s.reset();s.aim()
    for(let i=0;i<hz/3;i++)tick()
    const pitch=s.pitch
    s.aim();tick()
    assert.ok(Math.abs(s.pitch-pitch)<.055)
    for(let i=0;i<hz*2;i++)tick()
    assert.ok(!s.moving)
    s.reset();s.reduced={matches:true}
    s.key('KeyW',true)
    for(let i=0;i<hz;i++){tick();assert.equal(p.y,base.y);assert.equal(Math.abs(s.camera.rotation.z),0)}
    results.push({hz,at1,at3,peak,roll,first,total,blocked})
    console.log(hz,JSON.stringify(results.at(-1)))
  }
  for(const key of ['at1','at3']){
    const values=results.map(r=>r[key])
    assert.ok(Math.max(...values)-Math.min(...values)<.01)
  }
  writeFileSync(process.argv[2],JSON.stringify(results,null,2)+'\n')
}finally{await server.close()}
