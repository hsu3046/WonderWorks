// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {launch,audit,out,url} from './browser.mjs'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const b=await launch(['--disable-webgl'])
try{
 for(const mode of ['webgl-off','script-off','reduced']){
  const p=await b.newPage(),errors=audit(p),script=mode!=='script-off'
  p.on('request',r=>{if(url.startsWith('file:')&&/^https?:/.test(r.url()))errors.push(r.url().slice(0,48))})
  if(url.startsWith('file:'))await p.setOfflineMode(true)
  if(!script)await p.setJavaScriptEnabled(false)
  if(mode==='reduced')await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
  await p.setViewport(mode==='webgl-off'?{width:1280,height:818}:{width:390,height:844})
  await p.goto(url,{waitUntil:'load'})
  if(script)await p.waitForSelector('html[data-ww-mode=recording]')
  const v=await p.waitForSelector('#walk',{visible:true})
  if(mode==='reduced')assert(await v.evaluate(e=>e.paused))
  if(mode!=='webgl-off')await v.evaluate(e=>e.play())
  await p.waitForFunction(()=>document.getElementById('walk').readyState>=2&&document.getElementById('walk').currentTime>0)
  const stats=await v.evaluate(e=>[e.videoWidth,e.videoHeight,e.duration,e.muted])
  console.log(mode,stats)
  assert.deepEqual(stats,[1200,800,30,true])
  await v.evaluate((e,t)=>{e.currentTime=t},mode==='webgl-off'?11.42:mode==='script-off'?24:5)
  await wait(334)
  await p.screenshot({path:out+'/'+mode+'.jpg',quality:92})
  assert.deepEqual(errors,[])
  await p.close()
 }
}finally{await b.close()}
