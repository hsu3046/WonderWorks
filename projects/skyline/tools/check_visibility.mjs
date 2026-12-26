// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {run} from './session.mjs'

await run(async({page,browser,errors,open,idle,file})=>{
  await page.setViewport({width:1024,height:660})
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
  await open()
  await idle()
  const result=await page.evaluate(()=>{
    const w=window.testScene,r=w.renderer,d=w.desert,rig=w.rig,s=rig.street,gl=r.getContext()
    w.freeze=true
    const blit=[d.heavens.sky,d.heavens.lines,d.heavens.nodes,d.heavens.stars]
    const terrain=d.terrain,clip=terrain.project,dist=d.distances,project=dist.project
    const width=w.canvas.width,height=w.canvas.height,pixels=width*height
    const before=new Uint8Array(pixels*4),after=new Uint8Array(pixels*4)
    const log=[]
    const render=buf=>{
      d.draw(rig.current,0)
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buf)
      const {triangles,calls}=r.info.render
      return {triangles,calls}
    }
    // Hold LOD, exposure and camera fixed. Render a reference without spatial
    // rejection, with an unmasked sky behind all surfaces, then compare pixels.
    const mode=optimized=>{
      for(const [i,mesh] of blit.entries()){
        mesh.material.depthTest=optimized
        mesh.renderOrder=optimized?20+i:-100+i
      }
      terrain.project=optimized?clip:()=>{}
      dist.project=optimized?project:function(...args){
        const frustum=project.apply(this,args)
        for(const b of w.visible){
          b.group.visible=true
          for(const part of b.group.children)part.visible=true
        }
        return frustum
      }
    }
    const compare=name=>{
      rig.advance(1,false)
      d.draw(rig.current,0)
      mode(false)
      const ref=render(before)
      mode(true)
      const live=render(after)
      let max=0,total=0,above4=0
      for(let k=0;k<before.length;k+=4){
        const delta=Math.max(Math.abs(before[k]-after[k]),Math.abs(before[k+1]-after[k+1]),Math.abs(before[k+2]-after[k+2]))
        if(delta>4)above4++
        max=Math.max(max,delta);total+=delta
      }
      log.push({name,ref,live,max,maxChannelMAE:total/pixels,above4})
    }
    try{
      compare('sunset')
      w.light(2);w.chart();compare('night and constellations')
      w.compare();compare('orthographic')
      w.compare()
      w.toggleStreet()
      for(const [id,light] of [['lotte',1],['skytree',2],['eiffel',2],['giza',0],['burj',0]]){
        s.start(w.visible,w.visible.find(b=>b.meta.id===id));w.light(light)
        compare(id+' front')
        s.aim();compare(id+' top')
        s.reset();s.look(-680,-150,false);compare(id+' side')
      }
      for(const [yaw,pitch] of [[-2.7,.02],[3.1,.59],[.38,1.55],[1,-.48],[-.6,-1.15]]){
        s.yaw=yaw;s.pitch=pitch
        compare('horizon '+yaw+' '+pitch)
      }
    }finally{mode(true);w.freeze=false}
    return {width,height,log}
  })
  writeFileSync(file('visibility.json'),JSON.stringify({browser:await browser.version(),...result,errors},null,2)+'\n')
  const stats=result.log
  console.log(stats.length,'paired frames, max error',Math.max(...stats.map(b=>b.max)), 'pixels above four codes',stats.reduce((n,b)=>n+b.above4,0))
  console.log('highest',stats.sort((a,b)=>b.maxChannelMAE-a.maxChannelMAE).slice(0,2))
  assert.deepEqual(errors,[])
  assert.ok(stats.every(b=>b.maxChannelMAE<.03&&b.above4<.00004*result.width*result.height))
})
