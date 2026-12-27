// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {launch,audit,url,out} from './browser.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
const browser=await launch()
const mobile=process.argv.includes('--touch'),prefix=mobile?'touch-':'play-'
const p=await browser.newPage(),errors=audit(p)
const offline=url.startsWith('file:')
if(offline)await p.setOfflineMode(true)
p.on('request',r=>{if(offline&&/^https?:/.test(r.url()))errors.push(r.url().slice(0,90))})
await p.evaluateOnNewDocument(()=>{
  const bus=window.sfxStats={decoded:[],played:0,music:0,peak:0}
  const original=BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData=function(...args){
    const data=original.apply(this,args)
    data.then(buffer=>bus.decoded.push(buffer.duration))
    return data
  }
  const play=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
    if(this.buffer?.duration<1)bus.played++
    if(this.loop&&this.buffer?.duration>50&&this.loopEnd>this.loopStart)bus.music++
    return play.apply(this,args)
  }
  const compressor=BaseAudioContext.prototype.createDynamicsCompressor
  BaseAudioContext.prototype.createDynamicsCompressor=function(...args){
    const out=compressor.apply(this,args),probe=this.createAnalyser(),wave=new Float32Array(512)
    probe.fftSize=512;out.connect(probe)
    setInterval(()=>{probe.getFloatTimeDomainData(wave);bus.peak=Math.max(bus.peak,...wave)},15)
    return out
  }
})
p.setDefaultTimeout(14000)
const size=mobile?{width:390,height:844,hasTouch:true,isMobile:true,deviceScaleFactor:1}:{width:1440,height:900}
const click=async s=>{await p.waitForSelector(s,{visible:true}); if(mobile)await p.tap(s);else await p.click(s)}
const state=()=>p.evaluate(()=>[document.body.dataset.mode,document.body.dataset.current,document.body.dataset.kind,...['balance','hint','action','itemName'].map(k=>document.getElementById(k).textContent)])
// A loaded WebGL texture does not guarantee that CSS accepted its URL.
async function albumArtwork(selector,n,width,height){
 const sheet=await p.$$eval(selector,async nodes=>{
   const urls=new Set(nodes.map(node=>getComputedStyle(node).backgroundImage))
   const value=[...urls][0]
   if(urls.size!==1||!value?.startsWith('url("'))throw Error('Missing album artwork')
   const image=new Image()
   image.src=value.slice(5,-2)
   await image.decode()
   return [nodes.length,image.naturalWidth,image.naturalHeight]
 })
 assert.deepEqual(sheet,[n,width,height])
}
const shot=async name=>{await wait(210);console.log(name,await state());await p.screenshot({path:out+'/'+prefix+name+'.jpg',quality:95})}
const phase=v=>p.waitForFunction(v=>document.body.dataset.mode===v,{},v)
try{
 await p.setViewport(size)
 await p.goto(url,{waitUntil:'domcontentloaded'})
 await phase('walk');await shot('start')
 await click('#sound');await click('#book');await albumArtwork('.card .art',21,3920,1980);await shot('book')
 await click('[data-line="0"]');await albumArtwork('.variant .pic',6,3456,2592);await shot('line')
 await click('#shopHere');await phase('focus');await shot('focus')
 assert.equal(await p.$('#prev,#next'),null)
 for(let i=0;i<4;i++){
   assert(await p.$eval('#action',el=>el.hidden))
   await click('#insert');await wait(95);if(i===1)await shot('insert')
 }
 assert(await p.$eval('#action',el=>!el.hidden))
 await shot('paid')
 for(let i=0;i<6;i++){await click('#turn');if(i===2)await shot('ratchet');await wait(98)}
 await phase('focus')
 await p.waitForSelector('#take',{visible:true})
 await shot('drop')
 await click('#take');await phase('capsule');await shot('closed')
 await click('#action');await phase('prize');await shot('reveal')
 await click('#back');await phase('walk');await shot('leave')
 await click('#wallet');await click('#toChange');await phase('exchange');await shot('exchange')
 await click('#device');await p.waitForSelector('#back',{visible:true});await shot('paid-out')
 await click('#back');await phase('walk');await click('#wallet');await click('#toReturn');await phase('return');await shot('return')
 await click('#action');await wait(1620)
 await click('#back');await phase('walk')
 await click('#book');await click('[data-line="0"]');await shot('kept')
 await click('.variant:not(:disabled)');await phase('prize');await shot('inspect')
 const stats=await p.evaluate(()=>window.sfxStats);console.log('audio',stats)
 assert.equal(stats.decoded.filter(seconds=>seconds<1).length,4)
 assert.equal(stats.decoded.filter(seconds=>seconds>50).length,1)
 assert.equal(stats.music,1);assert(stats.played>=5);assert(stats.peak>.03&&stats.peak<1.01)
 assert.deepEqual(errors,[])
} catch(e){
 console.error('Failed',e,errors);await shot('error');process.exitCode=1
}finally{await browser.close()}
