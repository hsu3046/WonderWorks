// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Follow the paper over the crossing. Moving only the near plane changes
// depth precision, never the projection of a distant piece of paving.
import {launch} from './camera.mjs'
import assert from 'node:assert/strict'

const browser=await launch()
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))})
  await page.setViewport({width:1324,height:690,deviceScaleFactor:1})
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
  await page.goto('http://127.0.0.1:'+Number(process.argv[2]||4238)+'/?studio')
  await page.waitForFunction(()=>document.body.dataset.ready==='true')
  const result=await page.evaluate(async()=>{
    const {rig,trial,drop,resize,renderer,scene}=window.pisaStudio
    const {objects}=await import('/src/physics.ts')
    const {perspective}=await import('/src/perspective.ts')
    trial.configure({bodies:objects.filter(b=>b.id==='paper'),air:true})
    drop.place(trial);resize()
    rig.clean=true;rig.select('top',true,0);rig.magnify(1.65)
    const lens=rig.lens,gl=renderer.getContext()
    // Isolate the stationary street behind the falling object.
    drop.root.visible=false
    const x=410,w=innerWidth-x,h=innerHeight
    const frame=()=>{
      renderer.render(scene,lens)
      const bytes=new Uint8Array(w*h*4)
      gl.readPixels(x,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
      return bytes
    }
    const counts=[]
    for(const light of ['noon','morning']){
      if(light==='morning')document.getElementById('light').click()
      for(const t of [29,30,31,32,33,33.25,33.5,33.75,34,34.25,34.5,35,36]){
        trial.seek(t);drop.move(trial);rig.update(.016)
        const real=frame(),near=lens.near
        lens.near=1.88
        perspective(lens,innerWidth,innerHeight,rig.current.tilt,lens.fov,0,0)
        const reference=frame()
        let changed=0
        for(let i=0;i<real.length;i+=4){
          const delta=Math.max(Math.abs(real[i]-reference[i]),Math.abs(real[i+1]-reference[i+1]),
            Math.abs(real[i+2]-reference[i+2]))
          if(delta>10)changed++
        }
        counts.push({light,t,near,changed})
      }
    }
    return {area:w*h,counts}
  })
  assert.deepEqual(errors,[])
  const sum=result.counts.reduce((n,row)=>n+row.changed,0)
  const peak=Math.max(...result.counts.map(row=>row.changed))
  console.log(JSON.stringify({...result,sum,peak}))
  if(!process.argv.includes('--baseline'))assert.ok(peak<result.area*.0005,'Unstable pavement')
}finally{await browser.close()}
