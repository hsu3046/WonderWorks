// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Capture the private draft with Wonderworks' film clock, without gallery registration.
import {launch,audit,out,url} from './browser.mjs'
import {existsSync} from 'node:fs'
import {rename,rm,writeFile} from 'node:fs/promises'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
const {filmClock}=await import(existsSync('tools/film-clock.mjs')?'./film-clock.mjs':'../../../scripts/film-clock.mjs')
const draft=process.argv.includes('--draft')
const fps=draft?4:60,parts=draft?4:1
const file=out+'/Gacha-Yokocho'+(draft?'-proof':'')+'.mp4',tmp=file+'.partial.mp4'
const browser=await launch(['--window-size=1200,800'])
const viewport={width:1200,height:800,deviceScaleFactor:1.65}
let ff,finished
try{
 const p=await browser.newPage(),errors=audit(p),clock=await filmClock(p)
 const cdp=await p.createCDPSession()
 await p.setViewport(null)
 const [dx,dy]=await p.evaluate(()=>[outerWidth-innerWidth,outerHeight-innerHeight])
 const {windowId}=await cdp.send('Browser.getWindowForTarget')
 await cdp.send('Browser.setWindowBounds',{windowId,bounds:{width:1200+dx,height:800+dy}})
 await p.setViewport(viewport)
 await p.goto(url+'?preview',{waitUntil:'domcontentloaded'})
 await p.waitForSelector('html[data-ready]')
 await p.evaluate(()=>document.fonts.ready)
 await p.addStyleTag({content:'#controls,#controls *,#shade,#reticle,dialog{opacity:0!important;pointer-events:none!important}*{cursor:none!important}'})
 await p.bringToFront()
 assert(!await clock.hold())
 await clock.step(16.667)
 // Pan between the gate, shaft and hatch in the high-resolution backing
 // buffer. The camera never changes which machine the visitor is using.
 await p.evaluate(()=>{
   const ease=(a,b,t)=>{
     const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
     return u*u*(3-2*u)
   }
   let began=0,previous=false
   const adjust=now=>{
     began||=now
     const t=(now-began)/1000
     const close=document.body.dataset.mode==='focus'
     if(close||previous){
       const [start,spin,end]=t<12?[2.62,4.1,6.08]:[14.6,17.17,19.18]
       const u=close?ease(start,start+.82,t):0
       const crank=ease(spin-.42,spin+.49,t),drop=ease(end-.29,end+.57,t)
       const size=1+u*(.71+.222*crank-.073*drop)
       const x=(.058-.061*crank-.043*drop)*u
       const y=(.078+.061*crank+.054*drop)*u
       document.querySelector('canvas').style.transform='scale('+size+') translate('+(-x*100)+'%,'+(-y*100)+'%)'
     }
     previous=close;requestAnimationFrame(adjust)
   }
   requestAnimationFrame(adjust)
 })
 let frame=0
 const click=async(id,mode)=>p.evaluate((id,mode)=>{
   const el=document.getElementById(id)
   if((mode&&document.body.dataset.mode!==mode)||el.hidden||el.disabled)throw Error('Control '+id+' unavailable in '+document.body.dataset.mode)
   el.click()
 },id,mode)
 const pick=async i=>p.evaluate(i=>{
   document.getElementById('book').click()
   document.querySelector('[data-line="'+i+'"]').click()
   document.getElementById('shopHere').click()
 },i)
 const events=[]
 const at=(sec,fn)=>events.push([Math.round(sec*fps*parts),fn])
 // For this silent preview only, select two colourways as the gates release.
 // The live work samples a fresh outcome on every purchase.
 const color=v=>p.evaluate(v=>{
   window.filmRandom??=Math.random
   Math.random=v===null?window.filmRandom:()=>v
 },v)
 const deal=(price,paid,start,variant,take,open)=>{
   for(let i=0;i<price;i++)at(paid+i*.46,()=>click('insert','focus'))
   for(let i=0;i<6;i++)at(start+i*.30,()=>click('turn','focus'))
   at(start+1.62,()=>color(variant));at(start+2.27,()=>color(null))
   at(take,()=>click('take','focus'));at(open,()=>click('action','capsule'))
 }
 const drag=(start,end,x,y,dx,dy)=>{
   const steps=Math.round((end-start)*fps*parts)
   at(start,async()=>{await p.mouse.move(x,y);await p.mouse.down()})
   for(let n=1;n<=steps;n++){
     const t=n/steps,tween=t*t*(3-2*t)
     at(start+n/(fps*parts),async()=>{
       await p.mouse.move(x+dx*tween,y+dy*tween)
       if(n===steps)await p.mouse.up()
     })
   }
 }
 at(0,()=>p.keyboard.down('w'));at(1.875,()=>p.keyboard.up('w'))
 at(2.10,()=>pick(19))
 deal(2,3,4.1,.856,7.2,8.45)
 drag(7.68,8.39,633,360,-80,-15)
 at(10.17,()=>click('light','prize'))
 drag(10.29,11.59,547,353,78,9)
 at(11.66,()=>click('light','prize'))
 drag(11.78,12.91,525,382,-65,-12)
 at(13.11,()=>click('back','prize'))
 at(13.99,()=>pick(1))
 deal(3,15.14,17.17,.453,20.27,21.5)
 drag(20.66,21.29,605,350,65,0)
 at(22.92,()=>p.mouse.wheel({deltaY:-111}))
 drag(23.04,24.19,507,348,111,13)
 drag(24.23,25.53,618,361,-131,-16)
 at(25.8,()=>click('back','prize'))
 // Finish facing the two display cases and the bakery across the arcade.
 drag(26.37,27.79,825,320,-383.12,45.556)
 at(27.90,()=>p.keyboard.down('w'));at(29.59,()=>p.keyboard.up('w'))
 events.sort((a,b)=>a[0]-b[0])
 ff=spawn('ffmpeg',['-nostdin','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','png','-i','pipe:0',
   '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709',
   '-an','-c:v','libx264','-threads','4','-preset',draft?'fast':'slow','-crf','19','-maxrate','5M','-bufsize','8M','-pix_fmt','yuv420p',
   '-metadata','title=Gacha Yokocho','-metadata','copyright=© 2026 AIB Inc. https://www.aib.vote','-movflags','+faststart',tmp],
   {stdio:['pipe','ignore','inherit']})
 finished=once(ff,'close')
 ff.stdin.on('error',e=>errors.push(e.message))
 // Some macOS Chrome windows change their inner height once, several seconds
 // after opening. Reassert the emulated camera size without advancing film time.
 const correct=()=>p.evaluate(v=>innerWidth===v.width&&innerHeight===v.height&&Math.abs(devicePixelRatio-v.deviceScaleFactor)<.001,viewport)
 const restore=async()=>{
   await p.setViewport(viewport)
   await p.evaluate(()=>window.dispatchEvent(new Event('resize')))
   await clock.step(0)
   assert(await correct(),'Chrome did not restore the capture viewport')
 }
 async function photograph(){
   for(let attempt=0;attempt<3;attempt++){
     if(!await correct())await restore()
     const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true})
     const result=Buffer.from(data,'base64')
     if(result.readUInt32BE(16)===viewport.width&&result.readUInt32BE(20)===viewport.height&&await correct())return result
     await restore()
   }
   throw Error('Unstable capture dimensions')
 }
 let prev,longest=0,hold=0,held=0
 const start=Date.now()
 for(let n=0;n<30*fps;n++){
   for(let j=0;j<parts;j++){
     while(events.length&&events[0][0]<=frame)await events.shift()[1]()
     await clock.step(1000/(fps*parts));frame++
   }
   const image=await photograph()
   if(!n)await writeFile(out+(draft?'/proof.png':'/Gacha-Yokocho.png'),image)
   hold=prev?.equals(image)?hold+1:0
   if(hold)held++
   longest=Math.max(hold,longest);prev=image
   if(!ff.stdin.write(image))await once(ff.stdin,'drain')
   if(!(n%fps))console.log(n/fps,...await p.evaluate(()=>[document.body.dataset.mode,document.body.dataset.kind,document.body.dataset.current,document.getElementById('itemName').textContent]))
   assert.deepEqual(errors,[])
 }
 ff.stdin.end();const [status]=await finished
 assert.equal(status,0);assert.deepEqual(errors,[])
 await rename(tmp,file)
 console.log({fps,frames:30*fps,held,longest,elapsed:(Date.now()-start)/1000})
}finally{
 if(ff&&ff.exitCode===null){ff.kill('SIGKILL');await finished}
 await rm(tmp,{force:true})
 await browser.close()
}
