// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {browser,open,path} from './shot.mjs'
import {writeFileSync} from 'node:fs'
const run=await browser()
try{
 const mode=process.argv[3]||'tuck'
 const course=+(process.argv[2]||2)
 const page=await open(run,'?manual&spot='+course+'&camera='+(process.argv[5]||0),980,594)
 const frames=+(process.argv[4]||20)
 if(mode!=='demo')await page.keyboard.press('Space')
 if(mode==='tuck')await page.keyboard.down('KeyS')
 if(mode==='carve')await page.keyboard.down('KeyW')
 let turn=0
 const key=value=>value<0?'KeyA':'KeyD'
 for(let i=0;i<frames;i++){
   if(mode==='carve'){
     const value=await page.evaluate(()=>{
       const b=sim.b
       return b.u>.62?-1:b.u<.09?1:0
     })
     if(value&&value!==turn){if(turn)await page.keyboard.up(key(turn));turn=value;await page.keyboard.down(key(turn))}
   }
   if(mode==='left'&&i===6)await page.keyboard.down('KeyA')
   if(mode==='left'&&i===11)await page.keyboard.up('KeyA')
   const result=await page.evaluate(delta=>{
     sim.advance(delta)
     const {b,camera}=sim
     const pic=document.querySelector('canvas').toDataURL('image/png').split(',')[1]
     return {pic,log:[b.time,b.wave.height,b.wave.curl,b.u,b.y,b.hop,b.wet,b.vy,b.yaw,b.pitch,b.roll,b.risk,b.wipe,camera.position.y].map(v=>+v.toFixed(2)).join(' ')}
   },i===0?.12:.5)
   console.log(i,result.log)
   writeFileSync(path('sw'+course+mode+i+'.png'),Buffer.from(result.pic,'base64'))
 }
}finally{await run.close()}
