// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFile,writeFile}from'node:fs/promises'
import {launch,url,out,audit} from './browser.mjs'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
// Independently read the Blender export rather than trusting the guide code.
const data=await readFile('public/cabinet.glb')
const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
scene.updateMatrixWorld(true)
function center(name,accept=()=>true){
 const obj=scene.getObjectByName('Near'+name),p=new T.Vector3(),box=new T.Box3()
 const points=obj.geometry.getAttribute('position')
 for(let i=0;i<points.count;i++){
   p.fromBufferAttribute(points,i).applyMatrix4(obj.matrixWorld)
   if(accept(p))box.expandByPoint(p)
 }
 assert(!box.isEmpty())
 return box.getCenter(new T.Vector3())
}
const pivot=center('Dial'),ring=center('Ink',p=>p.z<=.00121&&p.y>.12&&p.y<.27&&p.x>-.08&&p.x<.07)
const coin=center('Ink',p=>p.z>.008),release=center('Plunger')
const opening=center('Liner',p=>p.z<-.045&&p.y<.13&&p.x<0)
assert(Math.hypot(ring.x-pivot.x,ring.y-pivot.y)<.00001)
const anchors={insert:[coin.x,coin.y,coin.z],turn:[pivot.x,pivot.y,.0012],push:[release.x,release.y,.0135],take:[opening.x,opening.y,-.0025]}
console.log('Extracted anchors in metres',anchors)
const b=await launch(),p=await b.newPage(),errors=audit(p),reports=[]
const phase=v=>p.waitForFunction(v=>document.body.dataset.mode===v,{},v)
const sizes=[[320,568],[360,740],[390,844],[430,932],[568,320],[667,375],[844,390],[768,1024],[1024,768],[1180,550],[1620,1000],[1200,800]]
const test=async (keys,active)=>{
 for(const [w,h] of sizes){
   const dpr=w===390||h===390?2:1
   await p.setViewport({width:w,height:h,deviceScaleFactor:dpr});await wait(76)
   const values=await p.evaluate(keys=>keys.map(k=>{
     const b=document.getElementById(k),r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
     return {k,x,y,hit:document.elementFromPoint(x,y)?.closest('button')?.id,active:b.classList.contains('active')}
   }),keys)
   for(const item of values){
     const {k,x,y,hit}=item
     const [u,v,z]=anchors[k]
     const span=Math.max(.82,.391*h/w,Math.min(1.29,620/h)*.82)
     const scale=h/span*.63/(.63-z)
     const error=Math.hypot(x-(w/2+u*scale),y-(h/2+(.299-v)*scale))
     reports.push({w,h,dpr,key:k,active,hit,error})
     if(hit!==k||error>.1){
       await p.screenshot({path:out+'/align-'+k+'-'+w+'x'+h+'.jpg'})
       console.error({w,h,k,x,y,hit,error})
     }
     assert.equal(item.active,k===active)
   }
   if(w===390||w===568||w===1200)await p.screenshot({path:out+'/guide-'+active+'-'+w+'.jpg',quality:95})
 }
}
try{
 if(url.startsWith('file:'))await p.setOfflineMode(true)
 await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await p.goto(url,{waitUntil:'domcontentloaded'});await phase('walk')
 await p.click('#book');await p.click('[data-line="13"]');await p.click('#shopHere');await phase('focus')
 await p.click('#insert')
 await test(['insert','turn','push'],'insert')
 for(let i=0;i<4;i++)await p.click('#insert')
 await test(['turn','push'],'turn')
 for(let i=0;i<6;i++)await p.click('#turn')
 await p.waitForSelector('#take',{visible:true})
 await test(['take'],'take')
 await writeFile(out+'/alignment.json',JSON.stringify(reports,null,2))
 const failures=reports.filter(r=>r.hit!==r.key||r.error>.1)
 console.log('Guide checks',reports.length,'largest projected error (CSS px)',Math.max(...reports.map(r=>r.error)),failures.length,'failures')
 assert.equal(failures.length,0)
 assert.deepEqual(errors,[])
}finally{await b.close()}
