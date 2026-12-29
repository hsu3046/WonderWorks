// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {browser,path,output} from './shot.mjs'
const url=pathToFileURL(resolve(process.argv[2]??resolve(output,'Reefbreak.html'))).href
const run=await browser()
try{
 const page=await run.newPage()
 await page.setViewport({width:1920,height:1080,deviceScaleFactor:1})
 const errors=[]
 const internet=[]
 page.on('console',m=>{if(['error','warn'].includes(m.type())){console.log(m.type(),m.text().slice(0,230));errors.push(m.text().slice(0,170))}})
 page.on('pageerror',e=>{console.log(String(e).slice(0,200));errors.push(String(e).slice(0,160))})
 page.on('request',r=>{if(/^https?:/.test(r.url()))internet.push(r.url())})
 await page.setOfflineMode(true)
 const key=page.keyboard
 const load=async query=>{
   await page.goto(url+'?'+query,{waitUntil:'domcontentloaded'})
   await page.waitForFunction(()=>document.documentElement.dataset.ready||!document.querySelector('#reload').hidden,{timeout:12000})
   assert.ok(await page.$('html[data-ready]'),await page.$eval('#loadText',e=>e.textContent))
 }
 const tick=s=>page.evaluate(s=>sim.advance(s),s)
 const log=()=>page.evaluate(()=>[sim.active,sim.paused,sim.playing,sim.b.index,sim.view,+sim.b.time.toFixed(2),sim.b.aerials,sim.b.falls])
 await load('manual')
 assert.equal((await log())[3],1)
 assert.equal(await page.$eval('#spotName',e=>e.textContent),'Sunset Beach')
 assert.equal(await page.evaluate(()=>document.fonts.check('70px Brush')&&document.fonts.check('30px Racing')),true)
 const rendered=await page.evaluate(()=>[...document.querySelectorAll('canvas')].some(c=>c.getContext('webgl2')&&c.width>1800))
 assert.ok(rendered)
 const marine=await page.evaluate(()=>{
   const scene=sim.rider.player.parent
   const loaded=['dolphin','humpback','orca','sailboat','yacht'].map(name=>
     scene.children.filter(o=>{
       if(o.name!==name)return false
       let ok=false
       o.traverse(m=>{
         const mat=m.material
         if(mat?.map?.image.width&&mat.normalMap?.image.width&&mat.roughnessMap?.image.width)ok=true
       })
       return ok
     }).length)
   const lengths=scene.children.filter(o=>['dolphin','humpback','orca'].includes(o.name))
     .map(o=>Math.round((o.geometry.boundingBox.max.x-o.geometry.boundingBox.min.x)*o.scale.x*100))
   const decks=[sim.rider.deck,scene.getObjectByName('board-21'),scene.getObjectByName('board-36')]
   let texturedRiders=0
   scene.traverse(o=>{
     if(o.isSkinnedMesh && o.geometry.attributes.uv?.count===o.geometry.attributes.position.count &&
       o.material.map?.image.width===2048 && o.material.normalMap?.image.width===2048)texturedRiders++
   })
   return {loaded,lengths,texturedRiders,designs:new Set(decks.map(o=>o.material.map)).size}
 })
 assert.deepEqual(marine,{loaded:[3,1,1,1,1],lengths:[300,280,240,1600,800],texturedRiders:3,designs:3})
 console.log('WebGL 2, local fonts loaded',await log())
 await page.screenshot({path:path('offline.png')})
 for(const spot of [0,1,2,3]){
   await page.click('#dots button:nth-child('+(spot+1)+')')
   await tick(spot===2?2.1:.37)
   assert.equal((await log())[3],spot)
   await page.screenshot({path:path('file'+spot+'.png')})
 }
 await key.press('ArrowLeft')
 await key.press('Space');await tick(.42)
 await key.down('ArrowDown');await tick(.64)
 const active=await page.evaluate(()=>[sim.b.inside,sim.b.barrel,sim.b.score])
 assert.ok(active[0]&&active[1]>.5&&active[2]>100)
 // The next lump closes over the board before the jump would reach
 // its apex. Verify the block, then launch as the shoulder opens up.
 await key.press('Space');await tick(.4)
 assert.deepEqual(await page.evaluate(()=>[sim.b.airtime,sim.b.aerials,sim.b.falls]),[0,0,0])
 await tick(.63)
 await key.down('ArrowRight');await key.press('Space');await tick(.45)
 assert.ok(await page.evaluate(()=>sim.b.hop>.72&&sim.b.spinSign===1))
 await page.screenshot({path:path('file-air.png')})
 await key.up('ArrowRight');await tick(1.3)
 assert.equal((await log())[6],1)
 await key.up('ArrowDown')
 await key.press('KeyP')
 const frozen=await log()
 await page.click('#helpPaused');await key.press('Escape')
 await tick(1)
 assert.deepEqual(await log(),frozen)
 await page.click('#resume')
 await key.press('KeyC');await key.press('KeyC')
 assert.equal((await log())[4],2)
 await tick(.35)
 await key.press('KeyC')
 // The high side is now rideable. Deliberately lose the wave on the
 // shoreward side to test a fall without depending on the peel phase.
 await key.down('KeyD');await tick(3.32);await key.up('KeyD')
 assert.ok((await log())[7]>0)
 await tick(1.8)
 await key.press('KeyR')
 assert.equal((await log())[5],0)
 const rig=await page.evaluate(()=>{
   const {bones}=sim.surfer
   const v=[...Object.keys(bones)]
   let max=0,min=10,n=0
   const b=sim.b
   for(let i=0;i<750;i++){
     const ride={...b,time:i/60,roll:-.5+.62*Math.sin(i*.026),lean:Math.cos(i*.041),crouch:Math.max(0,Math.sin(i*.016)),hop:Math.max(0,2.5*Math.sin(i*.032)),pump:Math.abs(Math.cos(i*.036)),stroke:i*.15}
     sim.surfer.pose(ride)
     const l=bones.foot_l.position,r=bones.foot_r.position
     max=Math.max(max,Math.hypot(l.x-.075,l.y-.127,l.z-.446),Math.hypot(r.x-.063,r.y-.12,r.z+.284))
     min=Math.min(min,bones.pelvis.position.y)
     if(v.some(k=>!Number.isFinite(bones[k].position.lengthSq()+bones[k].quaternion.lengthSq())))n++
   }
   sim.surfer.pose(b)
   return {maxError:max,minPelvisHeight:min,invalid:n}
 })
 console.log('750 poses',rig)
 assert.ok(rig.maxError<.0001&&rig.minPelvisHeight>.32&&!rig.invalid)
 await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await load('manual')
 assert.equal((await log())[0],false)
 await key.press('KeyP');await tick(.42)
 assert.equal((await log())[0],true)
 await key.press('Space');await tick(.52)
 assert.equal((await log())[2],true)
 console.log('reduced motion, explicit start',await log())
 await page.evaluateOnNewDocument(()=>{
   const fn=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(name,...args){return name==='webgl2'?null:fn.call(this,name,...args)}
 })
 await load('')
 await page.waitForSelector('#cinema:not([hidden])')
 await page.evaluate(async()=>{const video=document.querySelector('video');video.muted=true;await video.play()})
 await page.waitForFunction(()=>document.querySelector('video').currentTime>.26)
 const dims=await page.evaluate(()=>{
   const v=document.querySelector('video');v.pause()
   return [v.videoWidth,v.videoHeight,v.duration,document.querySelector('#cinema p').textContent]
 })
 console.log('unsupported device',dims)
 assert.deepEqual(dims.slice(0,3),[1200,800,30])
 assert.ok(dims[3].includes('WebGL 2'))
 await page.screenshot({path:path('fallback.png')})
 await page.setJavaScriptEnabled(false)
 await page.setViewport({width:390,height:844,deviceScaleFactor:1,hasTouch:true,isMobile:true})
 await page.goto(url,{waitUntil:'load'})
 await page.waitForSelector('#cinema',{visible:true,timeout:3000})
 assert.equal(await page.$eval('#loading',e=>getComputedStyle(e).display),'none')
 await page.screenshot({path:path('no-scripts.png')})
 assert.deepEqual(errors,[])
 assert.deepEqual(internet,[])
 console.log('PASS · local file, network disabled, no outbound requests, no console errors.')
}finally{await run.close()}
