// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Optical calibration. Hold the water and pose steady at known depths.
import {browser,open,path} from './shot.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const run=await browser()
try{
 const page=await open(run,'?manual&spot=0',1080,720)
 const levels=[0,.048,.084,.16,.27,.52,.81,1.2]
 const result=await page.evaluate(levels=>{
   const {rider}=sim
   const {player,update}=rider
   const [deck]=player.children
   const canvas=document.querySelector('canvas')
   const gl=canvas.getContext('webgl2')
   const pixels=()=>{
     const buffer=new Uint8Array(canvas.width*canvas.height*4)
     gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
     return buffer
   }
   const difference=(data,base)=>{
     let n=0,contrast=0
     for(let i=0;i<data.length;i+=4){
       const error=Math.abs(data[i]-base[i])+Math.abs(data[i+1]-base[i+1])+Math.abs(data[i+2]-base[i+2])
       if(error>9)n++
       contrast+=error
     }
     return {n,contrast}
   }
   // Move only the model in this calibration, without moving the lens
   // or changing surface forces. Exclude the swimmer and strap.
   const pictures=[]
   for(const level of levels){
     rider.update=b=>{update(b,true);player.position.y-=level}
     deck.visible=true
     deck.traverse(o=>o.layers.enable(1))
     sim.draw()
     const complete=pixels(),image=canvas.toDataURL('image/png').split(',')[1]
     // Disabling just the refraction pass reproduces the flat cutoff.
     deck.traverse(o=>o.layers.disable(1))
     sim.draw()
     const dry=pixels(),plain=canvas.toDataURL('image/png').split(',')[1]
     deck.visible=false
     sim.draw()
     const background=pixels()
     pictures.push({image,plain,level,opaque:difference(dry,background),
       refracted:difference(complete,dry),total:difference(complete,background)})
   }
   deck.visible=true
   deck.traverse(o=>o.layers.enable(1))
   rider.update=update
   return pictures
 },levels)
 for(const [i,p] of result.entries()){
   writeFileSync(path('under'+i+'.png'),Buffer.from(p.image,'base64'))
   writeFileSync(path('plain'+i+'.png'),Buffer.from(p.plain,'base64'))
   console.log(p.level,p.opaque.n,p.refracted.n,p.total.contrast)
 }
 assert.ok(result[0].opaque.n>500)
 // A glancing ray that overshoots the deck leaves a dark hole at 16 cm
 // and makes the board reappear as it is lowered further.
 assert.ok(result[3].refracted.n>result[0].opaque.n*.73)
 for(let i=1;i<result.length;i++)
   assert.ok(result[i].total.contrast<result[i-1].total.contrast)
 // The entire deck is below the interface. It is visible only through
 // the water and gradually loses contrast with optical distance.
 assert.equal(result[4].opaque.n,0)
 assert.ok(result[4].refracted.n>500)
 assert.ok(result[7].total.contrast<.10*result[0].total.contrast)
}finally{await run.close()}
