// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Trigger a real fall and run the natural recovery with a fixed clock.
import {browser,open,path} from './shot.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const run=await browser()
try{
 const spot=Number(process.argv[2]||0),mode=process.argv[3]||'bail'
 const page=await open(run,'?manual&spot='+spot,1180,752)
 await page.keyboard.press('Space')
 const bail=mode==='bail'
 if(bail)await page.keyboard.down('KeyD')
 else {await page.keyboard.down('KeyW');await page.evaluate(()=>sim.advance(.33));await page.keyboard.press('Space')}
 const start=await page.evaluate(bail=>{
   let n=0
   do {
     sim.measure(4);n++
   }while(n<200&&!(bail?sim.b.wipe:sim.b.landings>0))
   return n
 },bail)
 assert.ok(start<200)
 await page.keyboard.up(bail?'KeyD':'KeyW')
 for(let i=0;i<16;i++){
  const frame=await page.evaluate(ticks=>{
    if(ticks)sim.measure(ticks);else sim.draw()
    const b=sim.b
    return {values:[b.time,b.wipe,b.plunge,b.y,b.u,b.hop,b.wet,b.risk].map(n=>+n.toFixed(3)), image:document.querySelector('canvas').toDataURL('image/png').split(',')[1]}
  },i===0?0:bail?(i<=6?7:18):4)
  writeFileSync(path(mode+spot+'-'+i+'.png'),Buffer.from(frame.image,'base64'))
  console.log(i,...frame.values)
 }
}finally{await run.close()}
