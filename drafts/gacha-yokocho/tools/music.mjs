// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {launch,audit,url} from './browser.mjs'
import {setTimeout as wait} from 'node:timers/promises'

const browser=await launch()
try{
  const p=await browser.newPage(),errors=audit(p)
  if(url.startsWith('file:'))await p.setOfflineMode(true)
  await p.evaluateOnNewDocument(()=>{
    const data=window.monitor={starts:0}
    const play=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      // Ignore the separate OfflineAudioContext used to inspect the join below.
      if(this.context instanceof AudioContext&&this.buffer?.duration>10){
        data.starts++
        data.track=this
        data.at=args[0]??this.context.currentTime
      }
      return play.apply(this,args)
    }
    const compressor=BaseAudioContext.prototype.createDynamicsCompressor
    BaseAudioContext.prototype.createDynamicsCompressor=function(...args){
      const output=compressor.apply(this,args)
      data.master=this.createAnalyser()
      data.master.fftSize=16384
      output.connect(data.master)
      return output
    }
  })
  await p.goto(url,{waitUntil:'domcontentloaded'})
  await p.waitForSelector('#sound[aria-pressed="false"]',{visible:true})
  assert(await p.evaluate(()=>!window.monitor.master&&!performance.getEntriesByType('resource').some(r=>r.name.endsWith('.m4a'))))
  await p.click('#sound')
  await p.waitForFunction(()=>window.monitor.track?.context.state==='running')
  // Render the real browser-decoded buffer across the boundary, including AAC priming.
  const seam=await p.evaluate(async()=>{
    const {buffer,loop,loopStart,loopEnd}=window.monitor.track
    const rate=buffer.sampleRate,middle=rate/4
    const ctx=new OfflineAudioContext(2,2*middle,rate),voice=ctx.createBufferSource()
    Object.assign(voice,{buffer,loop,loopStart,loopEnd})
    voice.connect(ctx.destination)
    voice.start(0,loopEnd-.25)
    const rendered=await ctx.startRendering()
    const channels=[0,1].map(c=>{
      const x=rendered.getChannelData(c)
      const rms=data=>Math.sqrt(data.reduce((s,v)=>s+v*v,0)/data.length)
      const step=Math.max(...[-1,0,1].map(k=>Math.abs(x[middle+k]-x[middle+k-1])))
      return {step,before:rms(x.subarray(middle-960,middle)),after:rms(x.subarray(middle,middle+960))}
    })
    return {rate,loop,loopStart,loopEnd,duration:buffer.duration,channels}
  })
  console.log('Decoded loop',seam)
  assert(seam.loop&&seam.loopEnd<seam.duration&&Math.abs(seam.loopEnd-seam.loopStart-30)<.001)
  for(const c of seam.channels)assert(c.before>.004&&c.after>.004&&c.step<.04)
  const position=()=>p.evaluate(()=>window.monitor.track.context.currentTime-window.monitor.at)
  const state=value=>p.waitForFunction(v=>window.monitor.track.context.state===v,{polling:100,timeout:8000},value)
  async function freeze(label,off,on){
    await off()
    await state('suspended')
    const paused=await position()
    await wait(300)
    assert.equal(await position(),paused,label)
    await on()
    await state('running')
    await p.waitForFunction(t=>window.monitor.track.context.currentTime-window.monitor.at>t+.35,{},paused)
    assert.equal(await p.evaluate(()=>window.monitor.starts),1)
    console.log(label,paused,'→',await position())
  }
  await freeze('mute',()=>p.click('#sound'),()=>p.click('#sound'))
  await freeze('pause',()=>p.click('#pause'),()=>p.click('#resume'))
  await freeze('tab',async()=>{await (await browser.newPage()).bringToFront()},()=>p.bringToFront())
  const checks=process.argv.includes('--long')?[seam.loopEnd,seam.loopEnd*2-seam.loopStart]:[2]
  for(const join of checks){
    await p.waitForFunction(t=>window.monitor.track.context.currentTime-window.monitor.at>t+.14,{polling:20,timeout:68000},join)
    const peak=await p.evaluate(()=>{
      const {master}=window.monitor,wave=new Float32Array(master.fftSize)
      master.getFloatTimeDomainData(wave)
      return wave.reduce((peak,v)=>Math.max(peak,Math.abs(v)),0)
    })
    console.log('Output at',await position(),'seconds',peak)
    assert(peak>.02&&peak<1)
    assert.equal(await p.evaluate(()=>window.monitor.starts),1)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
