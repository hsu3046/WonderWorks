// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Audit the actual AAC data, including decoder delay and loop wrap, offline.
import {browser,open,output} from './shot.mjs'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const run=await browser()
try{
  const page=await open(run,'?manual',768,512)
  const packed=await page.evaluate(()=>!!document.querySelector('#assets'))
  if(packed)await page.setOfflineMode(true)
  for(const hz of [44100,48000]){
    const result=await page.evaluate(async hz=>{
      const assets=JSON.parse(document.querySelector('#assets')?.textContent||'{}')
      const rows=[]
      let clip=''
      for(const [name,from,seconds] of [
        ['aloha',.25,120],['reef',0,19],['rail',0,10],['hollow',0,13],['below',0,6.5],
        ['swash',0,15],['breaker',0,21]
      ]){
        const file='sounds/'+name+'.m4a'
        const ctx=new OfflineAudioContext(2,6*hz,hz)
        const response=await fetch(assets[file]||'./'+file)
        if(!response.ok)throw Error(file+' '+response.status)
        const buffer=await ctx.decodeAudioData(await response.arrayBuffer())
        const source=ctx.createBufferSource()
        source.buffer=buffer
        source.connect(ctx.destination)
        source.loopStart=from
        source.loopEnd=from+seconds
        source.loop=true
        source.start(0,from+seconds-3)
        const rendered=await ctx.startRendering()
        const samples=new Int16Array(12*hz)
        let join=0,nearby=0,peak=0
        const power=[0,0,0]
        for(let ch=0;ch<2;ch++){
          const data=rendered.getChannelData(ch)
          for(let i=0;i<data.length;i++){
            samples[2*i+ch]=Math.max(-32768,Math.min(32767,Math.round(data[i]*32767)))
            peak=Math.max(peak,Math.abs(data[i]))
            const d=i-hz*3
            if(Math.abs(d)<.015*hz){
              const delta=Math.abs(data[i]-data[i-1])
              if(d===0)join=Math.max(join,delta)
              else nearby=Math.max(nearby,delta)
            }
            const k=Math.round(d/(hz*.025))
            if(Math.abs(k)<2)power[1+k]+=data[i]**2
          }
        }
        const rms=power.map(v=>Math.sqrt(v/(hz*.05)))
        rows.push({name,hz,duration:buffer.duration,channels:buffer.numberOfChannels,expected:from+seconds,
          join,nearby,peak,rms,relative:rms[1]/(.5*(rms[0]+rms[2]))})
        if(name==='aloha'&&hz===48000){
          let text=''
          const bytes=new Uint8Array(samples.buffer)
          for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768))
          clip=btoa(text)
        }
      }
      return {rows,clip}
    },hz)
    for(const row of result.rows){
      const {name,hz,duration,channels,expected,peak,rms,join,nearby,relative}=row
      console.log(hz,name,duration.toFixed(4),'peak',peak.toFixed(3),'seam',join.toFixed(4),'near',nearby.toFixed(4),'rms',rms.map(x=>+x.toFixed(4)).join(' '))
      assert.ok(duration+.0001>=expected&&channels===2&&peak<1)
      assert.ok(relative>.42&&relative<2.6&&Math.min(...rms)>.0008)
      assert.ok(join<nearby*1.3+.0001)
    }
    if(result.clip)writeFileSync(resolve(output,'music-seam.pcm'),Buffer.from(result.clip,'base64'))
  }
  console.log('PASS · 7 loops, 2 sample rates, embedded',packed)
}finally{await run.close()}
