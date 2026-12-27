// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {launch,audit,url,out} from './browser.mjs'
import {changer} from '../src/change.ts'
import {PerspectiveCamera,Vector3} from 'three'
const {filmClock}=await import(existsSync('tools/film-clock.mjs')?'./film-clock.mjs':'../../../scripts/film-clock.mjs')
const b=await launch()
try{
 for(const [width,height,name] of [[1350,950,'desk'],[390,844,'touch'],[844,390,'wide'],[320,568,'small'],[568,320,'short']]){
   const p=await b.newPage(),errors=audit(p),clock=await filmClock(p)
   const phone=name!=='desk'
   await p.setViewport({width,height,hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1.35})
   if(url.startsWith('file:')){
     await p.setOfflineMode(true)
     p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,70))})
   }
   const link=new URL(url);link.searchParams.set('view','exchange')
   await p.goto(link.href,{waitUntil:'domcontentloaded'})
   await p.waitForSelector('html[data-ready]',{timeout:30000})
   await p.waitForSelector('body[data-mode="exchange"]')
   await clock.hold()
   await clock.step(16)
   const shot=async n=>p.screenshot({path:out+'/change-'+name+'-'+n+'.jpg',quality:97})
   const read=()=>p.evaluate(()=>{
     const bounds=id=>{
       const el=document.getElementById(id),r=el.getBoundingClientRect()
       const x=r.x+r.width/2,y=r.y+r.height/2
       return {x,y,w:r.width,h:r.height,hit:!el.hidden&&el.contains(document.elementFromPoint(x,y))}
     }
     return {amount:Number(document.querySelector('#balance').textContent.replace(/\D/g,'')),mode:document.body.dataset.mode,
       paper:bounds('paper'),device:bounds('device'),action:bounds('action'),back:bounds('back'),
       error:document.getElementById('world').getContext('webgl2').getError()}
   })
   const tap=async({x,y})=>phone?p.touchscreen.tap(x,y):p.mouse.click(x,y)
   const first=await read()
   await shot('ready')
   assert(first.paper.hit&&first.device.hit&&first.action.hit&&first.back.hit,JSON.stringify(first))
   // Calculate the expected centre at the actual feed gap independently of the UI.
   const {rise,span,distance:d,width:w,inlet,held}=changer
   const size=Math.max(span,(w+.073)*height/width,Math.min(1.29,620/height)*span)
   const cam=new PerspectiveCamera(360/Math.PI*Math.atan(size/(2*d)),width/height,.012,24)
   cam.position.set(0,1.04+rise,d);cam.rotation.x=-Math.atan(rise/d);cam.updateMatrixWorld()
   for(const [anchor,pos] of [[inlet,first.device],[held,first.paper]]){
     const v=new Vector3(anchor.x||0,anchor.y,anchor.z).project(cam)
     assert(Math.hypot(pos.x-width*(1+v.x)/2,pos.y-height*(1-v.y)/2)<1.2)
   }
   await tap(first.paper)
   let last=0
   const advance=async t=>{
     for(;last<t;){const n=Math.min(48,t-last);await clock.step(n);last+=n}
   }
   for(const [t,stage] of [[385,'turn'],[712,'bend'],[940,'feed'],[1530,'fall'],[2410,'cup']]){
     await advance(t)
     if(!phone||stage==='cup'||stage==='feed')await shot(stage)
     const now=await read()
     assert.equal(now.error,0)
     assert.equal(now.amount,first.amount+10)
     if(t<2300)assert(!now.back.hit&&!now.device.hit&&!now.paper.hit)
     if(t===385)await p.keyboard.press('e')
   }
   const paid=await read()
   assert(paid.back.hit&&paid.device.hit&&!paid.paper.hit)
   await tap(paid.device);await advance(2450);await shot('reverse')
   await advance(4900)
   assert.equal((await read()).amount,first.amount+20)
   await tap(paid.back);await advance(5750)
   assert.equal((await read()).mode,'walk')
   await shot('leave')
   assert.deepEqual(errors,[])
   console.log(name,'PASS physical inlet, bill, payout, repeat, locked controls, return')
   await p.close()
 }
 const tab=await b.newPage(),errors=audit(tab)
 if(url.startsWith('file:'))await tab.setOfflineMode(true)
 const key='wonderworks.gacha-yokocho.draft.v1'
 const link=new URL(url);link.searchParams.set('view','exchange')
 await tab.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await tab.goto(link.href,{waitUntil:'domcontentloaded'})
 await tab.waitForSelector('html[data-ready]')
 async function restore(coins,pending){
   await tab.evaluate((key,coins,pending)=>{
     const wallet={coins,counts:{},empty:0,used:pending?{0:1}:{},pending}
     localStorage.setItem(key,JSON.stringify(wallet))
   },key,coins,pending)
   await tab.reload({waitUntil:'domcontentloaded'})
   await tab.waitForSelector('html[data-ready]')
 }
 await restore(989,null)
 await tab.click('#paper')
 await tab.waitForFunction(()=>document.querySelector('#balance').textContent==='× 999')
 assert(await tab.evaluate(()=>['paper','device'].every(id=>document.getElementById(id).hidden)))
 await tab.click('#action')
 await tab.waitForSelector('body[data-mode="walk"]')
 assert.equal(await tab.$eval('#balance',el=>el.textContent),'× 999')
 await restore(6,{machine:0,kind:2,shell:3})
 await tab.waitForSelector('#take',{visible:true})
 assert.equal(await tab.$eval('body',el=>el.dataset.mode),'focus')
 assert.equal(await tab.$eval('#balance',el=>el.textContent),'× 6')
 assert.deepEqual(errors,[])
 console.log('PASS full wallet, reduced motion and pending capsule precedence')
}finally{await b.close()}
