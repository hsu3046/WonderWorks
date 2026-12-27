// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Use the gallery clock cadence on a private, unlisted project.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {mkdirSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {browser,open,output as out} from './shot.mjs'
import {events,surf,contact,fever} from './lineup.mjs'
import {course} from '../src/coach.ts'
const draft=process.argv.includes('--plan')
const fps=draft?4:60
const detail=process.argv.includes('--contact')
const hud=process.argv.includes('--fever')
const clips=hud?[fever]:detail?contact:surf
mkdirSync(out,{recursive:true})
const file=resolve(out,hud?(draft?'check-fever.mp4':'fever-silent.mp4'):detail?(draft?'check-contact.mp4':'contact-silent.mp4'):(draft?'outline.mp4':'surf-1080p.mp4'))
const movie=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','fast','-threads','6','-pix_fmt','yuv420p','-crf',draft?'20':'17','-movflags','+faststart',file],{stdio:['pipe','ignore','inherit']})
const end=once(movie,'close')
const run=await browser()
try{
 const [width,height]=hud?[1440,900]:draft?[800,450]:detail?[1440,960]:[1920,1080]
 const sounds=[]
 let frames=0,previous,repeats=0
 for(const shot of clips){
   const page=await open(run,'?manual&spot='+shot.spot+'&camera='+shot.cam+'&seed='+(shot.seed??0),width,height)
   const errors=[]
   page.on('pageerror',e=>errors.push(String(e)))
   if(!hud)await page.click('#free')
   await page.click('#start')
   await page.evaluate((keys,lead,code)=>{
     window.inputKeys=keys
     if(!lead)return
     window.dispatchEvent(new KeyboardEvent('keydown',{code}))
     // Settle the camera and remember the full wake ahead of the in-point.
     for(let i=0;i<Math.round((lead-1)*10);i++)sim.measure(12)
     sim.advance(1)
     window.dispatchEvent(new KeyboardEvent('keyup',{code}))
   },events(shot),shot.lead,shot.fall?'KeyD':'KeyS')
   for(let i=0;i<shot.seconds*fps;i++){
     const {picture,state}=await page.evaluate(({at,count,quality,width,height,allowFall,slow,hud})=>{
       const c=document.querySelector('canvas')
       if(c.width!==width||c.height!==height||!sim.active||!sim.playing)throw Error('Capture clock or frame size changed')
       for(let n=at;n<at+count;n++){
         for(const [tick,code,pressed] of window.inputKeys)if(n===tick)
           window.dispatchEvent(new KeyboardEvent(pressed?'keydown':'keyup',{code,key:code}))
         if(hud)sim.realtime(1/60)
         else if(slow)sim.measure(1)
         else sim.advance(1/60)
       }
       const b=sim.b
       if(b.wipe&&!allowFall)throw Error('unexpected fall at '+b.time)
       return {picture:hud?'':c.toDataURL('image/jpeg',quality).split(',')[1],state:sim.hear()}
     },{at:i*60/fps,count:60/fps,quality:draft?.90:.954,width,height,allowFall:shot.fall,slow:shot.slow,hud})
     const image=hud?await page.screenshot({type:'jpeg',quality:96,encoding:'base64'}):picture
     if(hud&&i%fps===0)console.log('clock',i/fps,'s',state.boosts,'boosts')
     // At the slowest reading pace a single physics step can span up
     // to three capture frames. Full-speed footage must always advance.
     repeats=image===previous?repeats+1:0
     assert.ok(repeats<=(hud?2:0)&&image.length>9000)
     previous=image
     sounds.push(state)
     if(!movie.stdin.write(Buffer.from(image,'base64')))await once(movie.stdin,'drain')
     frames++
   }
   console.log(shot.name,frames,await page.evaluate(()=>[sim.b.s,sim.b.aerials,sim.b.tube,sim.b.time].map(x=>+x.toFixed(2))))
   if(shot.fall)assert.equal(await page.evaluate(()=>sim.b.falls),1)
   if(hud)assert.deepEqual(await page.evaluate(()=>[sim.b.fever.count,sim.b.aerials,
     document.getElementById('lessonCount').textContent,...sim.b.styles]),
     [3,9,'9 / 9','배럴','스핏 아웃',...course.map(g=>g.name)])
   assert.deepEqual(errors,[])
   await page.close()
 }
 assert.equal(frames,(hud?fever.seconds:detail?17:30)*fps)
 movie.stdin.end()
 assert.equal((await end)[0],0)
 if(!draft)writeFileSync(resolve(out,hud?'take-fever.json':detail?'take-contact.json':'take.json'),JSON.stringify(sounds))
 console.log(file,frames,'frames at',fps)
}finally{
 if(!movie.stdin.writableEnded)movie.stdin.end()
 await run.close()
}
