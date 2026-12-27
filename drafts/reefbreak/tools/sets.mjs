// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Same beach, real fixed-step input and lens on all three runs. The only
// difference is the seed. Keep each panel's actual crest gauge in shot.
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {resolve} from 'node:path'
import {browser,open,output} from './shot.mjs'
const duration=11.25,rate=60,start=8.5
const run=await browser()
const panels=[]
const plan=process.argv.includes('--plan')
const jump=plan?15:1
try{
 for(const [index,seed] of [2,1,35].entries()){
   const panel=resolve(output,(plan?'draft-':'')+'set-'+seed+'.mp4')
   panels.push(panel)
   const page=await open(run,'?manual&seed='+seed+'&spot=2',640,800)
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
   await page.click('#free')
   await page.click('#start')
   await page.keyboard.down('KeyS')
   await page.evaluate(({index,start})=>{
     for(let i=0;i<(start-1)*10;i++)sim.measure(12)
     sim.advance(1)
     const screen=document.querySelector('canvas')
     const art=document.createElement('canvas')
     art.width=screen.width;art.height=screen.height
     const ctx=art.getContext('2d',{alpha:false})
     const shade=ctx.createLinearGradient(0,0,0,135)
     shade.addColorStop(0,'rgba(2,22,39,.76)')
     shade.addColorStop(1,'rgba(2,29,42,0)')
     window.captureSet=ticks=>{
       for(let i=0;i<ticks;i++)sim.advance(1/60)
       ctx.drawImage(screen,0,0)
       ctx.fillStyle=shade;ctx.fillRect(0,0,640,135)
       ctx.fillStyle='#ffdf55'
       ctx.font='24px Racing, sans-serif'
       ctx.fillText('PIPELINE   /   0'+(index+1),31,55)
       ctx.textAlign='right';ctx.fillStyle='#fff'
       ctx.font='42px Racing, sans-serif'
       ctx.fillText(sim.b.wave.height.toFixed(1)+' m',605,63)
       ctx.textAlign='left'
       if(index!==0){ctx.fillStyle='#ffffffa6';ctx.fillRect(0,0,2,800)}
       return [art.toDataURL('image/jpeg',.973).split(',')[1],sim.b.wave.height,sim.b.time,sim.b.wipe]
     }
   },{index,start})
   const stream=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(rate/jump),'-c:v','mjpeg','-i','pipe:0',
     '-an','-c:v','libx264','-threads','4','-crf',plan?'20':'14','-pix_fmt','yuv420p','-preset','fast',panel],
     {stdio:['pipe','ignore','inherit']})
   const end=once(stream,'close')
   const heights=[]
   try{
     for(let i=0;i<duration*rate;i+=jump){
       const [image,height,t,wipe]=await page.evaluate(ticks=>captureSet(ticks),jump)
       assert.ok(Math.abs(t-start-(i+jump)/rate)<1e-6)
       assert.ok(height>0&&!wipe)
       if(!stream.stdin.write(Buffer.from(image,'base64')))await once(stream.stdin,'drain')
       heights.push(height)
     }
   }finally{stream.stdin.end()}
   assert.equal((await end)[0],0)
   await page.close()
   assert.deepEqual(errors,[])
   console.log(seed,heights.length,Math.min(...heights).toFixed(1),Math.max(...heights).toFixed(1))
 }
}finally{await run.close()}
const file=resolve(output,plan?'sets-plan.mp4':'Reefbreak-sets.mp4')
execFileSync('ffmpeg',['-v','error','-y',...panels.flatMap(p=>['-i',p]),'-ss','30.25','-t',String(duration),'-i','public/sounds/aloha.m4a',
  '-filter_complex','[0:v][1:v][2:v]hstack=inputs=3[v]','-map','[v]','-map','3:a',
  '-c:v','libx264','-threads','6','-preset','fast','-crf','18','-pix_fmt','yuv420p',
  '-c:a','aac','-b:a','192k','-af','afade=t=in:d=0.04,afade=t=out:st=10.43:d=0.82,volume=.64','-movflags','+faststart',file])
console.log(file)
