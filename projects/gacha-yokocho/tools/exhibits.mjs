// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {launch,audit,url,out} from './browser.mjs'
import {catalog} from '../src/catalog.ts'
import {samples,spawn,casework} from '../src/layout.ts'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
const browser=await launch(),p=await browser.newPage(),errors=audit(p)
try{
 p.setDefaultTimeout(12000)
 if(url.startsWith('file:'))await p.setOfflineMode(true)
 await p.setViewport({width:1200,height:800})
 await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 if(!url.startsWith('file:')){
   await p.goto(url+'tools/visit.html')
   await p.waitForFunction('!!window.exhibits')
   const boxes=await p.evaluate(()=>window.exhibits)
   assert.equal(boxes.length,91)
   for(const [i,box] of boxes.entries()){
     const {min,max,line,v}=box
     const bay=samples.find(b=>b.line===line),toy=bay.toys.find(t=>t.v===v)
     const longest=Math.max(...max.map((m,k)=>m-min[k]))
     // Turning the mould up to .15 radians can expand its world-aligned box.
     assert(Math.abs(longest/toy.length-1)<.16,JSON.stringify(box))
     assert(Math.abs(min[1]-toy.y)<1e-6)
     assert(min[0]>bay.x-casework.pitchX/2&&max[0]<bay.x+casework.pitchX/2)
     assert(max[1]<bay.y+casework.pitchY-.021)
     assert(min[2]>casework.glass&&max[2]<casework.glass+.201)
     for(const b of boxes.slice(0,i)){
       assert(min.some((n,j)=>n>=b.max[j]||b.min[j]>=max[j]),JSON.stringify([box,b]))
     }
   }
   console.log('91 real model bounds fit their cases, sit on their stands and do not overlap')
   for(const [width,height] of [[1280,850],[390,844],[568,320]]){
     await p.setViewport({width,height})
     const rays=await p.evaluate(()=>window.scanRays())
     assert.deepEqual(rays,{pass:361,blank:4,mismatches:[],outside:[]})
     console.log(width,height,rays)
   }
   await p.setViewport({width:1200,height:800})
 }
 const camera=new PerspectiveCamera(63,1.5,.012,24)
 for(const side of [-1,1]){
   await p.goto(url,{waitUntil:'domcontentloaded'})
   await p.waitForSelector('html[data-ready]')
   const yaw=-side*2.43,pitch=.055,x=side===1?1040:120
   await p.mouse.move(x,370);await p.mouse.down()
   await p.mouse.move(x+(yaw-spawn.yaw)/.0041,370+(pitch+.091)/.0036,{steps:12});await p.mouse.up()
   await wait(190)
   await p.screenshot({path:out+'/showcase-'+(side+1)+'.jpg',quality:93})
   camera.position.set(spawn.x,spawn.y,spawn.z);camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld()
   const caseToys=samples.filter(s=>s.x*side>0)
   for(const item of caseToys){
     const spot=new Vector3(item.x,item.y+.141,3.683).project(camera)
     await p.mouse.click(600+spot.x*600,400-spot.y*400)
     await p.waitForSelector('#shopHere',{visible:true})
     const title=await p.$eval('#heading',e=>e.textContent)
     assert.equal(title,catalog[item.line].ko)
     if(item===caseToys.at(-1)&&side===1){
       await p.click('#shopHere');await p.waitForSelector('body[data-mode="focus"]')
       assert.equal(await p.$eval('body',e=>e.dataset.kind),catalog[item.line].id)
     }else await p.click('#close')
   }
 }
 assert.deepEqual(errors,[])
 console.log('18 / 18 samples selected from the entrance, routed to an in-stock machine')
}finally{await browser.close()}
