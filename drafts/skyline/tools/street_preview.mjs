// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {renameSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {run} from './session.mjs'

await run(async({page,errors,open,idle,file})=>{
  await page.setViewport({width:1280,height:720,deviceScaleFactor:1.5})
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}])
  await open('?view=street&focus=lotte')
  await idle()
  const fps=30,frames=450
  // Each shot uses the live camera and the actual street controls. The
  // vertical position is always computed from the ground, including on a dune.
  await page.evaluate(()=>{
    const w=window.testScene,d=w.desert,r=w.rig,s=r.street
    w.freeze=true
    const shots=[['lotte',1,0],['eiffel',2,162],['skytree',2,288]]
    const ease=t=>{const f=Math.min(1,Math.max(0,t));return f*f*(3-2*f)}
    let previous=-1
    window.frameAt=(i,still=false)=>{
      const [id,phase,first]=shots.findLast(a=>i>=a[2])
      const b=w.visible.find(m=>m.meta.id===id)
      if(!b||!s.active)throw Error('Street camera missing')
      if(previous<first||previous>=i){
        if(i===first&&previous===first-1&&first>0)w.dissolve.changeView(w.renderer,d,r.current,0,w.phaseIndex)
        else w.dissolve.finish(d,phase)
        d.climate(phase);w.phaseIndex=phase
        s.start(w.visible,b)
        previous=first-1
      }
      // Use the same walking, drag and gaze inputs as a visitor at 30 Hz.
      // Positions come from the live controls, including the footfall cycle.
      for(let frame=previous+1;frame<=i;frame++){
        const n=frame-first
        if(n===2)s.key('KeyW',true)
        if(n===(id==='eiffel'?92:118))s.key('KeyW',false)
        const pan=(from,duration)=>ease((n-from)/duration)-ease((n-from-1)/duration)
        if(id==='eiffel'){
          const right=pan(9,51),left=pan(62,58)
          if(right||left)s.look(215*(left-right),-37*right+122*left,false)
        }else{
          const down=pan(3,31),up=pan(58,50)
          if(down||up)s.look(21*(up-down),-83*down+266*up,false)
          if(n===108)s.aim()
        }
        s.advance(1/30,false)
      }
      previous=i
      const p=s.camera.position
      if(Math.abs(p.y-d.surfaceAt(p.x,p.z)-1.65)>.0271)throw Error('Ground clearance')
      w.dissolve.draw(w.renderer,d,r.current,0,phase,1/30)
      if(w.failedShader||w.canvas.width!==1920||w.canvas.height!==1080)throw Error('Renderer not ready')
      return w.canvas.toDataURL(still?'image/png':'image/jpeg',.986).split(',')[1]
    }
  })
  const render=async(i,still=false)=>Buffer.from(await page.evaluate((i,still)=>window.frameAt(i,still),i,still),'base64')
  if(process.argv.includes('proof')){
    for(const i of [0,42,80,161,180,222,287,308,369,449])writeFileSync(file('shot-'+i+'.jpg'),await render(i))
  }else{
    const tmp=file('Eye-Level.partial.mp4')
    const ff=spawn('ffmpeg',['-v','error','-n','-framerate',String(fps),'-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-an',
      '-vf','scale=1920:1080:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-preset','medium','-threads','4','-crf','18','-movflags','+faststart',tmp],{stdio:['pipe','ignore','inherit']})
    const closed=once(ff,'close')
    ff.stdin.on('error',e=>errors.push(e.message))
    try{
      for(let i=0;i<frames;i++){
        const frame=await render(i)
        assert.equal(errors.length,0,errors[0])
        if(!ff.stdin.write(frame))await once(ff.stdin,'drain')
        if(i%60===0)console.log('Rendered',i,'/',frames)
      }
    }finally{ff.stdin.end()}
    assert.equal((await closed)[0],0)
    renameSync(tmp,file('Eye-Level.mp4'))
    for(const [id,i] of [['Lotte',0],['Paris',193],['Skytree',449]])writeFileSync(file('Eye-'+id+'.png'),await render(i,true))
  }
  assert.deepEqual(errors,[])
})
