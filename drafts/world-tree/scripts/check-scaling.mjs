// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Script the frame clock only. Render through the actual live WebGL path,
// including switching multisampling off and back on as the buffer shrinks.
import {browser,monitor} from './camera.mjs';
import assert from 'node:assert/strict';
const base=process.argv[2]||'http://127.0.0.1:4209/';
const url=new URL(base);
assert.ok(url.protocol==='file:'||['localhost','127.0.0.1'].includes(url.hostname));
const b=await browser();
try{
  const page=await b.newPage(),errors=monitor(page);
  if(url.protocol==='file:')await page.setOfflineMode(true);
  await page.setViewport({width:760,height:456,deviceScaleFactor:1});
  await page.evaluateOnNewDocument(()=>{
    const raf=requestAnimationFrame.bind(window);
    const state=window.budgetProbe={frame:0,changes:[],stage:'drop',time:0};
    let previous=-1;
    window.requestAnimationFrame=fn=>raf(now=>{
      if(document.body?.dataset.mode!=='live'||state.stage==='done')return fn(state.time||now);
      const first=previous!==now;
      if(first){
        previous=now;
        state.frame++;
        state.time=state.time?state.time+(state.stage==='recover'?16:72):now;
      }
      fn(state.time);
      const canvas=document.getElementById('world');
      if(!first||state.changes.at(-1)?.width===canvas.width)return;
      const gl=canvas.getContext('webgl2'),pixels=new Uint8Array(16*16*4);
      gl.readPixels(canvas.width>>1,canvas.height>>1,16,16,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      const peak=pixels.reduce((max,n,i)=>i%4===3?max:Math.max(max,n),0);
      const width=canvas.width,ratio=width/innerWidth;
      state.changes.push({width,height:canvas.height,peak,error:gl.getError(),frame:state.frame});
      if(state.stage==='drop'&&ratio<.82)state.stage='recover';
      else if(state.stage==='recover'&&ratio>.89)state.stage='stress';
      else if(state.stage==='stress'&&ratio<.55)state.stage='done';
    });
  });
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.budgetProbe.stage==='done'||document.body.dataset.mode==='recording',
    {polling:100,timeout:90000});
  const {changes,stage}=await page.evaluate(()=>window.budgetProbe);
  assert.equal(stage,'done');
  assert.deepEqual(errors,[]);
  assert.deepEqual(changes.map(c=>c.width),[1,.806,.902,.707,.54].map(x=>Math.floor(760*x)));
  assert.ok(changes[2].frame-changes[1].frame>=480);
  for(const {width,height,peak,error} of changes){
    assert.equal(error,0);assert.ok(peak>8,'Blank after resize');
    assert.ok(Math.abs(width/height-760/456)<.01,'Distorted canvas');
  }
  console.log('OK scripted frame intervals and live WebGL buffer transitions',changes);
}finally{await b.close()}
