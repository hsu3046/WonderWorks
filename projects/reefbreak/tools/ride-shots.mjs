// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {browser,open,path} from './shot.mjs'
const run=await browser()
try{
 const page=await open(run,'?manual',1412,824)
 const advance=dt=>page.evaluate(dt=>window.sim.advance(dt),dt)
 const shot=async name=>{
   console.log(name,await page.evaluate(()=>{
     const {b,camera}=window.sim
     return [b.time,b.u,b.speed,b.airtime,b.hop,b.roll,b.pitch,b.risk,b.wipe,camera.position.y].map(x=>+x.toFixed(3)).join(' ')+' '+b.event+' '+b.line+' '+document.body.dataset.phase
   }))
   await page.screenshot({path:path(name+'.png')})
 }
 const key=page.keyboard
 await key.press('Space');await advance(.5);await shot('ride1')
 await key.down('ArrowDown');await advance(.45);await shot('ride2')
 await key.up('ArrowDown');await key.down('ArrowRight');await advance(.48);await shot('ride3')
 await key.up('ArrowRight');await key.down('ArrowLeft');await advance(.41);await shot('ride4')
 await key.press('Space')
 await advance(.2);await shot('ride5')
 await advance(.24);await shot('ride6')
 await key.up('ArrowLeft');await key.down('ArrowDown')
 await advance(.25);await shot('ride7')
 await advance(.4);await shot('ride8')
 await key.up('ArrowDown')
 await key.press('KeyC');await advance(.45);await shot('ride9')
 await key.press('KeyC');await advance(.37);await shot('ride10')
 await key.press('KeyC');await key.down('ArrowLeft')
 await advance(1.22);await shot('ride11')
 await advance(.96);await shot('ride12')
 await key.up('ArrowLeft');await advance(1.33);await shot('ride13')
 await key.press('KeyP');await shot('paused')
 await page.click('#helpPaused');await shot('school')
 await page.click('#gotIt');await page.click('#resume')
 await page.setViewport({width:390,height:844,deviceScaleFactor:1})
 await advance(.7);await shot('phonelive')
 await key.press('Escape');await shot('phonepause')
 await page.close()
}finally{await run.close()}
