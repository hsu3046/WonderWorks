// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The physical positions come from the same Trial and Drop used by the
// interactive piece. A time-locked 60 Hz clock avoids wall-clock judder.
import {mkdir,writeFile,rename} from 'node:fs/promises'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {launch} from './camera.mjs'
import {cuts,times,filmMix} from './film-track.mjs'

const [port,output,mode]=process.argv.slice(2)
assert.ok(Number(port)&&output,'node tools/film.mjs DEV_PORT OUTPUT_DIR [proof|draft]')
const dir=resolve(output)
await mkdir(dir,{recursive:true})
const browser=await launch(['--window-size=1200,800'])
const errors=[]
try{
  const page=await browser.newPage()
  page.setDefaultTimeout(90000)
  await page.setViewport({width:1200,height:800,deviceScaleFactor:1.5})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/INVALID_|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,480))})
  await page.goto('http://127.0.0.1:'+Number(port)+'/?studio',{waitUntil:'load'})
  await page.waitForFunction(()=>document.body.dataset.ready==='true'||document.body.dataset.state==='recording')
  assert.deepEqual(errors,[])
  await page.evaluate(async({cuts,times})=>{
    await document.fonts.ready
    const w=window.pisaStudio
    if(!w||!w.renderer.capabilities.isWebGL2)throw Error('A live WebGL 2 scene is required.')
    const {rig,trial,drop,flag,lights,renderer}=w
    const {objects,initial}=await import('/src/physics.ts')
    const camera=rig.lens,W=1200,H=800,dpr=1.5
    const paper=document.createElement('canvas')
    paper.width=W*dpr;paper.height=H*dpr
    const g=paper.getContext('2d',{alpha:false})
    g.scale(dpr,dpr)
    renderer.setDrawingBufferSize(W,H,dpr)
    renderer.getDrawingBufferSize(lights.fields.pixels.value)
    rig.resize(W,H)
    rig.frame={left:0,top:0,bottom:H}
    const mix=(a,b,t)=>a+(b-a)*t
    const ease=u=>u*u*(3-2*u)
    const font=(size,weight=560)=>weight+' '+size+'px "Avenir Next", "Apple SD Gothic Neo",sans-serif'
    const card=(view,scoped)=>{
      g.save()
      const x=36,y=H-123
      const upper=view===8?'대리석 공   ·   0.25배속':scoped?'지상 망원   ·   공기 중':view===3?'종루에서 아래로   ·   진공':view===4?'지상에서 위로   ·   진공':
        view===5?'첫 충돌   ·   0.1배속':trial.landed?'깃털 착지   ·   공기 중':'깃털   ·   공기 중'
      g.fillStyle='rgba(17,39,33,.85)'
      g.beginPath();g.roundRect(x,y,view===8?224:201,89,15);g.fill()
      g.fillStyle='#f7e0b6';g.font=font(16,650)
      g.fillText(upper,x+18,y+28)
      g.fillStyle='#fffef7';g.font=font(32,580)
      g.fillText(view===8?'2 m · 11.31 t':trial.measured.toFixed(3)+' s',x+17,y+67)
      g.restore()
    }
    // The morning orbit crosses the loop seam without easing to a stop.
    window.direct=function(frame){
      const i=cuts.findLastIndex(s=>s<=frame)
      const t=frame/60
      const a=(frame-cuts[i])/(cuts[i+1]-cuts[i])
      const u=.78*a+.22*ease(a)
      const morning=i===0||i===9
      const air=i===6||i===7
      const scoped=i===6&&frame>=1185
      if(morning!==Boolean(lights.fields.amber.value))document.getElementById('light').click()
      if(air!==trial.setup.air||(i===8)!==(trial.setup.bodies.length===1)){
        trial.configure({air,bodies:i===8?[objects[7]]:initial.bodies})
        drop.place(trial);w.reflection.assign(drop,lights)
      }
      // Replay first contact at one tenth speed. Follow the feather
      // through its first few turns and through its final glide at 1x.
      trial.seek(times[frame])
      drop.move(trial)
      flag.time.value=i===9?t-30:t
      rig.clean=i===0||i>=8
      rig.select('square',true)
      const shot=(x,y,z,d,yaw,angle,fov,shift=0,lift=0)=>{
        camera.position.setFromSphericalCoords(d,Math.PI/2-angle,yaw)
        camera.position.x+=x;camera.position.y+=y;camera.position.z+=z
        camera.lookAt(x,y,z)
        camera.near=Math.max(Math.min(.39,d*.31),Math.min(3.6,d*.013))
        camera.fov=fov
        camera.setViewOffset(W,H,-shift*W,lift*H,W,H)
        camera.updateMatrixWorld()
      }
      if(i===0||i===9){
        const k=i===0?t:t-30
        shot(0,29.7,2.2,96-k*2.65,1.466-k*.085,.077+k*.032+(.0114+(k<0?.004:0))*k*k,46.1-.31*k,.048)
      }else if(i===1){
        shot(1.41,mix(54.2,55.64,u),mix(11.6,14.24,u),mix(25.,20.25,u),
          mix(1.39,1.044,u),mix(.409,.325,u),46.5)
      }else if(i===2){
        rig.select('follow',true,0)
        const p=drop.bodies[0].position
        shot(p.x,p.y+.029,p.z,mix(1.73,1.24,u),mix(2.753,2.291,u),.21+.143*u,32)
      }else if(i===3||i===4){
        rig.select(i===3?'top':'ground',true)
        if(i===4){
          // Take four metres of the same paved walk available to the
          // viewer, sampled absolutely for deterministic out-of-order stills.
          rig.walk.slide(4*u,0)
          rig.walk.update(0,0,true)
        }
        rig.update(0)
      }else if(i===5){
        const a=drop.bodies[0].position,b=drop.bodies[1].position
        const y=(a.y+b.y)/2
        shot((a.x+b.x)*.5,Math.hypot(y*.83,.33),(a.z+b.z)*.5,3.14,2.29-.32*u,.83-.32*u,34)
      }else if(scoped){
        rig.select('ground',true,2)
        rig.update(0)
      }else if(i===6){
        rig.select('follow',true,2)
        const p=drop.bodies[2].position
        const progress=ease(Math.min(1,a*2))
        shot(mix(4.62,p.x,.76),p.y,mix(20.11,p.z,.76),mix(.91,.778,u),mix(.035,.134,u),.455+.515*progress,32.7)
      }else if(i===7){
        rig.select('follow',true,2)
        const p=drop.bodies[2].position
        shot(mix(4.62,p.x,.8),p.y+.025,mix(20.11,p.z,.8),mix(.91,.714,u),mix(1.96,2.36,u),mix(.963,.243,u),33.8)
      }else if(i===8){
        const p=drop.bodies[0].position
        const horizontal=mix(8.34,7.46,u)
        const y=mix(1.65,5.21,ease(Math.max(0,(a-.22)/.78)))
        const target=p.y-.28
        shot(p.x,target,p.z,Math.hypot(horizontal,y-target),.57-.53*u,
          Math.atan2(y-target,horizontal),36.6,-.022,.034)
      }
      w.render()
      g.drawImage(renderer.domElement,0,0,W,H)
      if(!w.markers.canvas.hidden)throw Error('The film must be free of guides')
      if(i>=3&&i<=8)card(i,scoped)
      if(!Number.isFinite(camera.fov)||renderer.domElement.width!==1800||document.body.dataset.ready!=='true')throw Error('Invalid frame')
      return paper.toDataURL('image/jpeg',.977).split(',')[1]
    }
    window.proof=cuts.slice(0,-1).flatMap((start,j)=>[start,Math.round((start+cuts[j+1])/2),cuts[j+1]-1]).concat([941,951,958,1085,1112,1245,1386,1458,1473,1480,1542,1568,1585,1598,1667])
    for(const frame of cuts.slice(0,-1))window.direct(frame)
  },{cuts,times})
  const render=async i=>Buffer.from(await page.evaluate(i=>window.direct(i),i),'base64')
  if(mode==='proof'){
    for(const i of await page.evaluate(()=>window.proof)){
      await writeFile(resolve(dir,'shot-'+String(i).padStart(4,'0')+'.jpg'),await render(i))
    }
  }else{
    const quick=mode==='draft'
    const tmp=resolve(dir,'capture.partial.mp4')
    const fps=quick?4:60
    // The aria and the sample cues follow the picture clock above.
    const ff=spawn('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-f','image2pipe','-vcodec','mjpeg','-i','pipe:0',
      ...filmMix(),
      '-vf','scale=1200:800:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-preset',quick?'veryfast':'medium',
      '-threads','4','-crf',quick?'23':'17','-maxrate','5600k','-bufsize','7300k','-movflags','+faststart',tmp],
      {stdio:['pipe','ignore','inherit']})
    const closed=once(ff,'close')
    ff.stdin.on('error',e=>errors.push(e.message))
    try{
      for(let i=0;i<1800;i+=60/fps){
        const buffer=await render(i)
        assert.equal(errors.length,0,errors[0])
        if(!ff.stdin.write(buffer))await once(ff.stdin,'drain')
        if(i%180===0)console.log('Rendered',i,'/ 1800')
      }
    }finally{ff.stdin.end()}
    assert.equal((await closed)[0],0)
    await rename(tmp,resolve(dir,quick?'draft.mp4':'pisa.mp4'))
    console.log('Complete · '+fps*30+' frames')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
