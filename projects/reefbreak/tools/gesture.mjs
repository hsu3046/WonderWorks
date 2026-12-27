// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Check the gesture gate at the audio graph, independently of the icon.
import {browser,open} from './shot.mjs'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'

const run=await browser()
try{
 for(const mode of ['beach','start','keys','touch','speaker','pause']){
  const touch=mode==='touch'
  const page=await open(run,mode==='start'?'?preview':'?preview&seed=2',touch?390:960,touch?844:660,touch)
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(['error','warn'].includes(m.type()))errors.push(m.text().slice(0,180))})
  const state=()=>page.$eval('#sound',e=>e.ariaPressed)
  assert.equal(await state(),'false')
  await page.evaluate(()=>{
    const start=AudioBufferSourceNode.prototype.start
    window.songs=0
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.duration>120&&this.loop){
        window.songs++
        window.bgm=this
        const meter=window.musicMeter=this.context.createAnalyser()
        meter.fftSize=8192
        this.connect(meter)
      }
      return start.apply(this,args)
    }
  })
  if(mode==='beach')await page.click('#prev')
  if(mode==='start')await page.click('#start')
  if(mode==='keys')await page.keyboard.press('Space')
  if(mode==='touch')await page.tap('#free')
  if(mode==='speaker')await page.click('#sound')
  if(mode==='pause'){
    await page.click('#pause')
    await wait(260)
    assert.equal(await state(),'true')
    await page.click('#pause')
  }
  assert.equal(await state(),'true',mode)
  await page.waitForFunction(()=>{
    if(!window.bgm||bgm.context.state!=='running')return false
    const data=new Float32Array(musicMeter.fftSize)
    musicMeter.getFloatTimeDomainData(data)
    return data.some(n=>Math.abs(n)>.05)
  },{timeout:8000})
  assert.deepEqual(await page.evaluate(()=>[songs,bgm.loopStart,bgm.loopEnd]),[1,.25,120.25])
  if(mode==='start'){
    // A normal file launch draws a fresh set on each restart. Check
    // the visible instrument while the same music source keeps playing.
    const openings=[]
    for(let i=0;i<12;i++){
      await page.keyboard.press('KeyR')
      openings.push(await page.$eval('#swell',e=>parseFloat(e.textContent)))
    }
    console.log('Sunset Beach openings (m)',openings.join(' '))
    assert.ok(openings.every(v=>Number.isFinite(v)&&v>0))
    assert.ok(new Set(openings).size>3)
    assert.equal(await page.evaluate(()=>songs),1)
  }
  await page.keyboard.press('KeyM')
  await wait(380)
  assert.equal(await state(),'false')
  await page.click('#view')
  await page.keyboard.press('KeyC')
  await wait(160)
  assert.equal(await state(),'false')
  assert.equal(await page.evaluate(()=>bgm.context.state),'suspended')
  await page.click('#sound')
  await page.waitForFunction(()=>bgm.context.state==='running')
  assert.equal(await page.evaluate(()=>songs),1)
  assert.deepEqual(errors,[])
  console.log('PASS',mode,'starts one active song · manual mute holds · no duplicate on resume')
  await page.close()
 }
}finally{await run.close()}
