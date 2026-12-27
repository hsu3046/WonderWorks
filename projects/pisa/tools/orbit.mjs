// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {launch} from './camera.mjs'
import assert from 'node:assert/strict'
const b=await launch()
try{
  const p=await b.newPage()
  await p.setViewport({width:1300,height:870})
  await p.goto('http://127.0.0.1:'+Number(process.argv[2]||4238)+'/?studio')
  await p.waitForFunction(()=>document.body.dataset.ready==='true')
  const results=await p.evaluate(()=>{
    const {rig}=window.pisaStudio
    const report={}
    for(const v of ['square','ground','sky','top','follow']){
      const measure=report[v]={samples:0,overlap:0,longest:0,step:0,where:[]}
      for(const z of [-1.8,-.86,0,.58]){
        for(const tilt of [-1.1,-.54,0,.42,.85,1.27]){
          let previous
          for(let i=0;i<=180;i++){
            rig.select(v,true)
            if(v==='top'||v==='ground'){rig.update(.1);rig.manualLook()}
            rig.yaw=i/180*Math.PI*2-Math.PI;rig.scale=z;rig.pitch=tilt;rig.update(.1)
            const pos=rig.lens.position
            const r=Math.hypot(pos.x,pos.z-.069*pos.y)
            if(pos.y<57&&r<(pos.y>49?6.29:8.34))measure.overlap++
            if(previous){
              const distance=pos.distanceTo(previous)
              if(distance>measure.step){measure.step=Number(distance.toFixed(2));measure.where=[z,tilt,i]}
            }
            measure.longest=Math.max(measure.longest,Math.floor(pos.length()))
            measure.samples++
            previous=pos.clone()
          }
        }
      }
    }
    return report
  })
  console.log(JSON.stringify(results))
  for(const result of Object.values(results)){
    assert.equal(result.overlap,0)
    assert.ok(result.step<result.longest*.265)
  }
}finally{await b.close()}
