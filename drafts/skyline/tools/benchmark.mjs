// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {run} from './session.mjs'

await run(async({page,browser,errors,open,file})=>{
  const width=1280,height=800
  await page.setViewport({width,height,deviceScaleFactor:1})
  await page.evaluateOnNewDocument(()=>{
    const stats=window.loadStats={ready:0,resizes:0}
    for(const key of ['width','height']){
      const proto=HTMLCanvasElement.prototype,desc=Object.getOwnPropertyDescriptor(proto,key)
      Object.defineProperty(proto,key,{...desc,set(value){if(this.id==='viewport')stats.resizes++;desc.set.call(this,value)}})
    }
    const observer=new MutationObserver(()=>{
      if(!stats.ready&&document.body?.dataset.state==='ready'){
        stats.ready=performance.now()
        observer.disconnect()
      }
    })
    observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-state']})
  })
  await open()
  const report=await page.evaluate(async()=>{
    const w=window.testScene,r=w.renderer,d=w.desert,rig=w.rig,gl=r.getContext()
    const tick=()=>new Promise(ok=>requestAnimationFrame(ok))
    await tick(); await tick()
    const dbg=gl.getExtension('WEBGL_debug_renderer_info')
    const out={load:window.loadStats.ready,css:[innerWidth,innerHeight],buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],dpr:devicePixelRatio,
      device:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'unavailable',antialias:gl.getContextAttributes().antialias,
      programs:r.info.programs.length,resources:{...r.info.memory},models:[],views:{}}
    for(const model of w.visible){
      let triangles=0,bytes=0
      const parts=model.group.children.map(({name,geometry:g})=>{
        const n=Math.min(g.drawRange.count,g.index?.count||g.attributes.position.count)/3
        triangles+=n
        const buffers=new Set([...Object.values(g.attributes),g.index].filter(Boolean).map(a=>a.array.buffer))
        for(const b of buffers)bytes+=b.byteLength
        return [name,n]
      }).sort((a,b)=>b[1]-a[1])
      out.models.push({id:model.meta.id,x:model.origin.value,size:model.size.toArray(),triangles,bytes,parts})
    }
    w.freeze=true
    const info=r.info,auto=info.autoReset
    info.autoReset=false
    const cost=(name,fn)=>{
      info.reset()
      const t=performance.now()
      fn()
      const {triangles,calls,points,lines}=info.render
      out.views[name]={triangles,calls,points,lines,cpu:performance.now()-t}
    }
    const render=()=>d.draw(rig.current,0)
    const pose=()=>{rig.advance(1,false);rig.advance(1,false)}
    try{
      rig.reset(true);pose()
      cost('all',render)
      cost('relight',()=>{d.climate(2);render()})
      cost('night',render)
      d.climate(1);render()
      for(const id of ['lotte','skytree','giza','eiffel']){
        w.inspect(id);pose();render()
        cost(id,render)
        w.home(0);pose();render()
        cost(id+'-plaza',render)
        w.inspect(null);pose()
      }
      rig.reset(true);pose();render()
      if(w.toggleStreet){
        w.toggleStreet()
        pose();render()
        cost('street',render)
        w.gaze();pose();render()
        cost('street-up',render)
        w.toggleStreet();pose();render()
      }
    }finally{
      info.autoReset=auto
      w.freeze=false
    }
    return out
  })
  // Profile a constant-size rendered drag without intermediate readbacks or canvas resizes.
  report.orbit=await page.evaluate(async()=>{
    const w=window.testScene,d=w.desert,rig=w.rig,r=w.renderer
    const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const out=[]
    w.freeze=true
    for(const phase of [1,2]){
      w.light(phase);rig.reset(true);rig.advance(0,false)
      const step=()=>{rig.drag(2.2,0,false);rig.advance(1/60,false);d.draw(rig.current,0)}
      for(let i=0;i<10;i++){await raf();step()}
      const times=[],cpu=[],triangles=[],draws=[]
      let last=await raf()
      const resizes=window.loadStats.resizes
      for(let i=0;i<60;i++){
        const start=performance.now()
        step()
        cpu.push(performance.now()-start)
        triangles.push(r.info.render.triangles);draws.push(r.info.render.calls)
        const now=await raf()
        times.push(now-last);last=now
      }
      const mean=arr=>arr.reduce((a,b)=>a+b,0)/arr.length
      const quantile=(arr,q)=>arr.slice().sort((a,b)=>a-b)[Math.floor(q*(arr.length-1))]
      out.push({phase,frames:times.length,avgMs:mean(times),medianMs:quantile(times,.5),p95Ms:quantile(times,.95),over50:times.filter(t=>t>50).length,
        avgCpu:mean(cpu),triangles:Math.round(mean(triangles)),calls:Math.round(mean(draws)),resizes:window.loadStats.resizes-resizes})
    }
    w.light(1);rig.reset(true);rig.advance(0,false);d.draw(rig.current,0)
    w.freeze=false;w.wake()
    return out
  })
  report.idle=await page.evaluate(async()=>{
    const w=window.testScene,wait=ms=>new Promise(r=>setTimeout(r,ms))
    await wait(300)
    const start=w.renderer.info.render.frame
    await wait(400)
    return {frames:w.renderer.info.render.frame-start,pending:w.pending,canvasChanges:window.loadStats.resizes}
  })
  await page.screenshot({path:file('all.png')})
  report.browser=await browser.version()
  report.errors=errors
  writeFileSync(file('benchmark.json'),JSON.stringify(report,null,2)+'\n')
  assert.deepEqual(errors,[])
  assert.equal(report.idle.frames+report.idle.pending,0)
  assert.ok(report.orbit.every(m=>m.resizes===0))
  console.log(JSON.stringify({load:report.load,device:report.device,buffer:report.buffer,all:report.views.all,orbit:report.orbit,idle:report.idle}))
})
