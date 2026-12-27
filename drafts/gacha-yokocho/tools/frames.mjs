// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {launch,url,audit,out} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const b=await launch(),label=process.argv[2]??'current'
try{
 const p=await b.newPage(),errors=audit(p)
 await p.setViewport({width:1280,height:800})
 await p.evaluateOnNewDocument(()=>{
   const gl=WebGL2RenderingContext.prototype,send=gl.bufferSubData
   window.sent=0
   gl.bufferSubData=function(target,offset,bytes,start=0,length){
     window.sent+=(length||bytes.length-start)*(bytes.BYTES_PER_ELEMENT||1)
     return send.apply(this,arguments)
   }
 })
 await p.goto(url+'tools/visit.html')
 await p.waitForFunction('!!window.draw',{timeout:45000})
 const samples=await p.evaluate(async()=>{
   const frame=()=>new Promise(requestAnimationFrame)
   const run=async (move)=>{
     const times=[],bytes=[],counts=[],triangles=[],calls=[]
     for(let i=0;i<=72;i++){
       const t=await frame(),a=move?i:0
       window.sent=0
       const [n,tri]=window.draw(-.09,1.34,1.88-a*.037,-.035-Math.sin(a*.049)*.313,-.094)
       if(i>0){times.push(t-counts.at(-1));bytes.push(window.sent);triangles.push(tri);calls.push(n)}
       counts.push(t)
     }
     const avg=a=>Math.round(a.reduce((sum,v)=>sum+v,0)/a.length)
     times.sort((a,b)=>a-b)
     return {frames:times.length,uploads:avg(bytes),triangles:avg(triangles),draws:avg(calls),p95ms:Math.round(times[Math.floor(.95*times.length)]*10)/10}
   }
   return {redraw:await run(false),walk:await run(true)}
 })
 console.log(samples)
 await writeFile(out+'/frames-'+label+'.json',JSON.stringify(samples,null,2))
 assert.deepEqual(errors,[])
}finally{await b.close()}
