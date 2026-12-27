// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Identical rider inputs and time samples for inspecting the breaking curl.
import {browser,open,path} from './shot.mjs'
import {writeFileSync} from 'node:fs'
const run=await browser()
try{
 const name=process.argv[2]||'lip'
 const spot=Number(process.argv[3]||2),view=Number(process.argv[4]||0)
 const page=await open(run,'?manual&spot='+spot+'&camera='+view,1260,840)
 await page.keyboard.press('Space')
 await page.keyboard.down('KeyS')
 await page.evaluate(seconds=>{
   for(let i=0;i<10*seconds;i++)sim.measure(12)
 },spot===3?10:13)
 const advanced=spot===3?10:13
 let at=advanced
 const marks=spot===3?[11,12,12.7,13.2,13.6,14,14.5,15,15.5,16,16.5,17]:[13.5,14.1,14.8,15.2,15.8,16.4,16.9,17.5,18,18.7,19.8,21.2]
 for(const [i,t] of marks.entries()){
   const result=await page.evaluate(seconds=>{
      const n=Math.round(seconds*20)
      for(let i=0;i<n;i++)sim.measure(6)
      const {b}=sim
      return {pic:document.querySelector('canvas').toDataURL('image/png').split(',')[1],log:[b.time,b.y,b.u,b.wave.height,b.wave.curl,b.wipe].map(x=>+x.toFixed(2))}
   },t-at)
   console.log(i,...result.log)
   writeFileSync(path(name+i+'.png'),Buffer.from(result.pic,'base64'))
   at=t
 }
}finally{await run.close()}
