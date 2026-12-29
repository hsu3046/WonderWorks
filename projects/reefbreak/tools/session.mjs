// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {browser,open,path} from './shot.mjs'
const run=await browser()
try{
 const page=await open(run,'?spot=2&seed=0',1260,812)
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',e=>{if(e.type()==='error'||e.type()==='warn') errors.push(e.text().substring(0,200))})
 const key=page.keyboard
 const prop=(id,attr)=>page.$eval('#'+id,(e,a)=>e.getAttribute(a),attr)
 const label=id=>page.$eval('#'+id,e=>e.innerText)
 const frozen=()=>page.evaluate(()=>[document.querySelector('#score').innerText,document.querySelector('#remaining').innerText])
 const meter=()=>page.evaluate(()=>{
   const a=window.tapMeter
   if(!a)return {state:'missing'}
   const data=new Float32Array(a.fftSize)
   a.getFloatTimeDomainData(data)
   return {state:a.context.state,peak:data.reduce((m,x)=>Math.max(m,Math.abs(x)),0),rms:Math.sqrt(data.reduce((s,x)=>s+x*x,0)/data.length),decoded:window.decoded}
 })
 await page.evaluate(()=>{
   const connect=AudioNode.prototype.connect, decode=BaseAudioContext.prototype.decodeAudioData
   window.decoded=[]
   AudioNode.prototype.connect=function(...args){
     if(args[0] instanceof AudioDestinationNode&&!window.tapMeter){
       const meter=window.tapMeter=this.context.createAnalyser()
       meter.fftSize=8192;connect.call(this,meter)
     }
     return connect.apply(this,args)
   }
   BaseAudioContext.prototype.decodeAudioData=async function(...args){
     const data=await decode.apply(this,args)
     window.decoded.push([+data.duration.toFixed(3),data.numberOfChannels])
     return data
   }
 })
 assert.equal(await prop('sound','aria-pressed'),'false')
 await key.press('KeyM')
 await page.waitForFunction(()=>window.decoded.length===17)
 await delay(770)
 const sample=await meter()
 console.log('audio',sample)
 assert.equal(sample.state,'running');assert.ok(sample.rms>.001&&sample.peak<.999)
 assert.equal(sample.decoded.filter(([seconds,n])=>seconds>=120.48&&n===2).length,1)
 await key.press('KeyP');await delay(410)
 assert.equal((await meter()).state,'suspended')
 await key.press('KeyH');await key.press('Escape');await delay(300)
 assert.equal((await meter()).state,'suspended')
 await key.press('KeyP');await delay(620)
 assert.ok((await meter()).rms>.002)
 await key.press('ArrowRight');assert.equal(await label('spotName'),'Waimea Bay')
 await key.press('KeyA');assert.equal(await label('spotName'),'Pipeline')
 await key.press('Space');await delay(750)
 await key.press('Escape')
 assert.ok(await page.$('#pauseSheet[open]'))
 const stop=await frozen()
 const level=async (id,action,value)=>{
   await page.focus('#'+id+'Level')
   await key.press(action)
   assert.equal(await page.$eval('#'+id+'Level',e=>e.nextElementSibling.value),value)
 }
 await level('music','End','100%')
 await level('music','Home','0%')
 await level('effects','End','100%')
 await level('effects','ArrowLeft','99%')
 await level('music','End','100%')
 await page.click('#mixToggle')
 assert.equal(await prop('sound','aria-pressed'),'false')
 await page.click('#mixToggle')
 assert.equal(await prop('sound','aria-pressed'),'true')
 await key.press('KeyH')
 assert.ok(await page.$('#guideSheet[open]'))
 await key.press('Escape');await delay(360)
 assert.ok(await page.$('#pauseSheet[open]'))
 assert.deepEqual(await frozen(),stop)
 await key.press('Escape')
 await page.waitForFunction(()=>!document.querySelector('dialog[open]'))
 await delay(370)
 await key.press('KeyR')
 await key.down('ArrowDown')
 await delay(1230)
 await key.down('ArrowRight')
 await delay(350)
 await key.press('Space')
 await delay(180)
 await key.up('ArrowRight')
 await delay(1240)
 console.log('landed',await label('move'),await frozen(),await meter())
 await key.press('KeyC');await key.press('KeyC');await delay(180)
 await key.press('KeyC')
 await key.press('KeyM');await delay(330)
 assert.equal((await meter()).state,'suspended')
 assert.equal(await prop('sound','aria-pressed'),'false')
 if(!process.env.QUICK){
   await key.up('ArrowDown')
   await key.down('ArrowRight')
   await page.waitForSelector('#results[open]',{timeout:74000})
   await key.up('ArrowRight')
   await page.screenshot({path:path('heat-final.png')})
   const high=Number((await label('finalScore')).replaceAll(',',''))
   const stats=await label('stats')
   assert.match(stats,/피버/)
   assert.match(stats,/성공한 기술/)
   assert.match(stats,/최고 기술 점수/)
   const saved=await page.evaluate(()=>localStorage.getItem('wonderworks.reefbreak.heat.2'))
   console.log('results',high,stats.replaceAll('\n',' '),'local',saved)
   assert.ok(high>0);assert.equal(high,Number(saved))
   assert.equal(await prop('lives','data-left'),'0')
   await page.click('#beaches')
   assert.ok((await label('objective')).includes(high.toLocaleString('en-US')))
   await page.reload()
   await page.waitForFunction(()=>document.documentElement.dataset.ready)
   assert.ok((await label('objective')).includes(high.toLocaleString('en-US')))
   await page.click('#start');await delay(300)
   assert.equal((await label('score')).length<3,true)
 }
 assert.deepEqual(errors,[])
 console.log('PASS · audio, keyboard commands, dialogs, input and '+(process.env.QUICK?'restart':'three wipeouts, persistent best, reload'))
}finally{await run.close()}
