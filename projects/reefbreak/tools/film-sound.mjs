// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Re-run the game's actual mixer against the recorded state of every frame.
// Keep the WebGL fallback silent and include surf audio in the HD export.
import {browser,open,output as out} from './shot.mjs'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {stripTypeScriptTypes} from 'node:module'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {fever} from './lineup.mjs'
const prefix=name=>resolve(out,name)
const detail=process.argv.includes('--contact')
const hud=process.argv.includes('--fever')
const states=JSON.parse(readFileSync(prefix(hud?'take-fever.json':detail?'take-contact.json':'take.json'),'utf8'))
assert.equal(states.length,hud?fever.seconds*60:detail?1020:1800)
if(detail)for(const state of states)state.music=0
const expected=readdirSync('public/sounds').filter(file=>file.endsWith('.m4a')).length
const pcmFile=prefix(hud?'fever.pcm':detail?'contact.pcm':'waves.pcm')
const source=prefix(hud?'fever-silent.mp4':detail?'contact-silent.mp4':'surf-1080p.mp4')
const run=await browser()
try{
 const page=await open(run,'?manual',640,400)
 const module=stripTypeScriptTypes(readFileSync('runtime/sound.ts','utf8'))
 await page.addScriptTag({type:'module',content:module+'\nimport {compose} from "/src/sound.ts";window.soundExport={compose,createMixer}'})
 await page.waitForFunction(()=>window.soundExport)
 const encoded=await page.evaluate(async (states,expected)=>{
   const sampleRate=48000
   const duration=states.length/60
   const offline=new OfflineAudioContext(2,sampleRate*duration,sampleRate)
   let start=0,loaded=0
   const context=new Proxy(offline,{get(target,k){
     if(k==='currentTime')return start
     if(k==='decodeAudioData')return async data=>{const b=await offline.decodeAudioData(data);loaded++;return b}
     const value=Reflect.get(target,k,target)
     return typeof value==='function'?value.bind(target):value
   }})
   const master=offline.createGain()
   const limiter=offline.createDynamicsCompressor()
   limiter.threshold.value=-9;limiter.knee.value=6;limiter.ratio.value=14;limiter.attack.value=.003;limiter.release.value=.2
   master.connect(limiter).connect(offline.destination)
   master.gain.setValueAtTime(0,0)
   master.gain.linearRampToValueAtTime(.92,.18)
   master.gain.setValueAtTime(.92,duration-.75)
   master.gain.linearRampToValueAtTime(0,duration)
   const {compose,createMixer}=window.soundExport
   const desk=createMixer(context,master,0)
   const score=compose(desk.mixer)
   for(let i=0;i<800&&loaded<expected;i++)await new Promise(yes=>setTimeout(yes,12))
   if(loaded!==expected)throw Error('Sound library decoded '+loaded+' of '+expected)
   desk.layers(1,.12)
   for(let i=0;i<states.length;i++){
      start=i/60
      score(states[i],states[i-1]||states[i],1/60)
   }
   const samples=await offline.startRendering()
   const left=samples.getChannelData(0),right=samples.getChannelData(1)
   const pcm=new Int16Array(left.length*2)
   let peak=0
   for(let i=0;i<left.length;i++){
     peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]))
     pcm[i*2]=Math.round(left[i]*32767);pcm[i*2+1]=Math.round(right[i]*32767)
   }
   if(peak>.999||peak<.1)throw Error('Audio headroom '+peak)
   const u=new Uint8Array(pcm.buffer)
   let result=''
   for(let i=0;i<u.length;i+=32768)result+=String.fromCharCode(...u.subarray(i,i+32768))
   return {audio:btoa(result),peak}
 },states,expected)
 writeFileSync(pcmFile,Buffer.from(encoded.audio,'base64'))
 console.log('Mixed',states.length/60,'s of 48kHz stereo surf, peak',encoded.peak)
}finally{await run.close()}
if(process.argv.includes('--audio-only'))process.exit(0)
execFileSync('ffmpeg',['-loglevel','error','-y','-i',source,'-f','s16le','-ar','48000','-ac','2','-i',pcmFile,'-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',prefix(hud?'Reefbreak-fever.mp4':detail?'Reefbreak-contact.mp4':'Reefbreak.mp4')])
if(detail||hud)process.exit(0)
execFileSync('ffmpeg',['-loglevel','error','-y','-i',prefix('surf-1080p.mp4'),'-an','-vf','crop=1620:1080,scale=1200:800:flags=lanczos','-c:v','libx264','-preset','fast','-threads','6','-pix_fmt','yuv420p','-crf','22','-maxrate','2650k','-bufsize','4800k','-movflags','+faststart','public/ride.mp4'])
execFileSync('ffmpeg',['-loglevel','error','-y','-ss','0.5','-i',prefix('surf-1080p.mp4'),'-vf','crop=1620:1080,scale=1200:800:flags=lanczos','-frames:v','1','-q:v','2','public/poster.jpg'])
