// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {launch} from './camera.mjs'
const browser=await launch()
try{
  const page=await browser.newPage()
  const [w,h]=process.argv.slice(2).map(Number)
  await page.setViewport({width:w||1440,height:h||900,deviceScaleFactor:1,hasTouch:w<700})
  await page.goto('http://127.0.0.1:'+Number(process.argv[4]||4238)+'/')
  page.on('pageerror',err=>console.error(err))
  page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
  await page.waitForFunction(()=>document.body.dataset.ready||document.body.dataset.state)
  if(!await page.evaluate(()=>document.body.dataset.ready))throw new Error('Renderer did not start')
  const info=await page.evaluate(async()=>{
    const {renderer,scene,trial,rig,desk}=window.pisaStudio
    const gl=renderer.getContext()
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    const gpu=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'unknown'
    const report={gpu,ready:performance.now().toFixed(),memory:renderer.info.memory,pixels:gl.drawingBufferWidth*gl.drawingBufferHeight,
      faces:scene.children.map(o=>o.geometry?.index?.count/3||0).filter(n=>n),views:[]}
    trial.speed=.1
    const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const {objects}=await import('/src/physics.ts')
    for(const v of ['square','follow','top','ground','sky','walking','tracking','impact']){
      if(v==='tracking'){desk.change({air:true});trial.seek(11.1)}
      if(v==='impact'){
        desk.change({air:false,bodies:[objects[0],objects[1],objects[7]]})
        trial.seek(trial.run.first+.067)
      }
      rig.select(v==='impact'?'follow':['walking','tracking'].includes(v)?'ground':v,true,v==='tracking'||v==='impact'?2:-1)
      if(v==='walking'||v==='tracking'){rig.update(0);rig.drive(1,0)}
      if(!trial.playing)desk.command('Space')
      for(let i=0;i<6;i++)await next()
      const stamps=[]
      for(let i=0;i<=55;i++)stamps.push(await next())
      const ms=stamps.slice(1).map((n,i)=>n-stamps[i]).sort((a,b)=>a-b)
      // The lens composites different passes. Count all of them in one animation frame.
      renderer.info.autoReset=false
      renderer.info.reset()
      await next()
      renderer.info.autoReset=true
      rig.cancelInput()
      report.views.push({v,calls:renderer.info.render.calls,n:renderer.info.render.triangles,fps:Math.round(55000/(stamps[55]-stamps[0])),p90:Math.round(ms[49])})
    }
    return report
  })
  console.log(JSON.stringify(info))
}finally{await browser.close()}
