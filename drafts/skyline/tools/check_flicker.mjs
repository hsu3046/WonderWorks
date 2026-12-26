// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {run} from './session.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
await run(async({page,errors,open,idle,file})=>{
  await page.setViewport({width:960,height:620})
  await open('?view=street&focus=makkah')
  await idle()
  const result=await page.evaluate(()=>{
    const w=window.testScene,s=w.rig.street,d=w.desert,gl=w.renderer.getContext(),c=s.camera
    const {width,height}=w.canvas
    w.freeze=true
    const ox=s.stop.origin.value
    const read=()=>{
      d.draw(c,0)
      const data=new Uint8Array(width*height*4)
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data)
      return data
    }
    const compare=(a,b)=>{
      let sum=0,strong=0,peak=0
      for(let i=0;i<a.length;i+=4){
        const x=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
        sum+=x
        if(x>=38)strong++
        peak=Math.max(peak,x)
      }
      return {mean:+(sum/(width*height)).toFixed(4),strong,peak}
    }
    const place=(x,z,tx,y,tz)=>{
      s.x=ox+x;s.z=z;s.yaw=Math.atan2(x-tx,z-tz);s.pitch=Math.atan2(y-1.6,Math.hypot(x-tx,z-tz))
      s.apply()
    }
    const rotations=[],crossings=[],refresh=[]
    for(const phase of [1,0,2]){
      d.climate(phase)
      // Less than 0.02 px of image motion. A coherent band of high contrast
      // changes under the cornice is a material conflict, not a reflection.
      for(const [x,z,tx,y,tz] of [[-71,67,-38,29,36],[-75,67,-37,38,38],[-77,-66,-36,30,-28],[-59,77,-42,35,31],[-55,66,-42,35,31],[12,75,0,35,36],[-34,81,-20,85,31]]){
        place(x,z,tx,y,tz)
        const a=read()
        s.yaw+=.00001;s.apply()
        rotations.push({phase,x,z,...compare(a,read())})
      }
      if(phase!==2){
        // Reuse a nearby cached shadow, then rebuild at the same view.
        // The 16 m offset stays inside the stationary cache footprint.
        for(const sign of [-1,1]){
          place(-77,sign*67,-42,32,sign*31)
          d.detailSize=0
          const p=c.userData.pivot
          p.x+=16
          read()
          p.x-=16
          const a=read()
          d.detailSize=0
          refresh.push({phase,sign,...compare(a,read())})
        }
      }
      // Straddle the old map transition with two points 0.02 mm apart.
      for(const [x,z,tx,tz] of [[-77,1,-42,10],[-70,-1,-42,-28],[15,1,0,36],[-4,-1,0,-36]]){
        const boundary=Math.sqrt(85*85-x*x)
        place(x,z*(boundary+.00001),tx,28,tz)
        const a=read()
        place(x,z*(boundary-.00001),tx,28,tz)
        crossings.push({phase,x,z,...compare(a,read())})
      }
    }
    return {width,height,rotations,crossings,refresh,failed:w.failedShader}
  })
  writeFileSync(file('flicker.json'),JSON.stringify({...result,errors},null,2)+'\n')
  for(const key of ['rotations','crossings','refresh']){
    const stats=result[key]
    console.log(key,stats.map(r=>r.strong).join(','),'max',Math.max(...stats.map(r=>r.mean)))
  }
  assert.deepEqual(errors,[])
  assert.ok(!result.failed)
  const pixels=result.width*result.height
  // Allow isolated high-contrast MSAA edges, but no long flashing ribbons.
  assert.ok(result.rotations.every(r=>r.strong/pixels<.001))
  assert.ok(result.crossings.every(r=>r.mean<.12))
  assert.ok(result.refresh.every(r=>r.mean<.02&&r.strong/pixels<.00005))
})
