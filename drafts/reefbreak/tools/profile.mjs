// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Count frames the scene actually drew, along with RAF timing from Chrome.
import {browser,open} from './shot.mjs'
const run=await browser()
try{
 const page=await open(run,'?preview'+(process.argv.includes('--fever')?'&seed=13':''),+(process.argv[2]||1440),+(process.argv[3]||900))
 await page.click('#start')
 const stats=await page.evaluate(async()=>{
  const wait=()=>new Promise(requestAnimationFrame)
  const data=[];let start=performance.now(),last=start,drawn=0,work=0,tri=0,boosted=0
  const proto=WebGL2RenderingContext.prototype, original=proto.drawElements
  proto.drawElements=function(...args){work++;tri+=args[1]/3;return original.apply(this,args)}
  while(performance.now()-start<6300){
    const now =await wait()
    if(now-start>900){
      data.push(now-last)
      if(work>0)drawn++
      if(document.querySelector('.boosting'))boosted++
    }
    else tri=0
    work=0;last=now
  }
  const mean=data.reduce((s,x)=>s+x,0)/data.length;data.sort((a,b)=>a-b)
  const canvas=document.querySelector('canvas')
  return {mean,fps:1000/mean,p50:data[Math.floor(data.length*.5)],p95:data[Math.floor(data.length*.95)],max:data.at(-1),size:[canvas.width,canvas.height],drawn,boosted,frames:data.length,triangles:Math.round(tri/drawn),clock:document.querySelector('#remaining').textContent,score:document.querySelector('#score').textContent}
 })
 console.log(stats)
}finally{await run.close()}
