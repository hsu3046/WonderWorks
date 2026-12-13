// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Run separately from the release sweep to avoid contention with other tabs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu','--mute-audio']});
try{
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.setViewport({width:1352,height:695,deviceScaleFactor:2});
 await page.goto('http://127.0.0.1:'+Number(process.argv[2]||4175)+'/experiments/golden-temple/index.html');
 await page.waitForFunction(()=>window.__READY,{timeout:120000});
 console.log(await page.evaluate(()=>window.__info));
 for(const mode of ['steady','orbit','shot']){
   if(mode==='shot')await page.keyboard.press('2');
   const sample=await page.evaluate(async mode=>{
     const {renderer,camera}=window.__ctx;
     const canvas=renderer.domElement;
     const start=camera.position.clone();
     let x=650,travel=0,previous;
     const times=[];
     const send=type=>canvas.dispatchEvent(new PointerEvent(type,{
       pointerType:'mouse',clientX:x,clientY:365,button:0,buttons:type==='pointerup'?0:1,pointerId:1,bubbles:true
     }));
     if(mode==='orbit')send('pointerdown');
     for(let i=0;i<74;i++){
       const now=await new Promise(requestAnimationFrame);
       if(mode==='orbit'){x+=i<37?2:-2;send('pointermove')}
       travel=Math.max(travel,start.distanceTo(camera.position));
       if(i>=14)times.push(now-previous);
       previous=now;
     }
     if(mode==='orbit')send('pointerup');
     const mean=times.reduce((a,b)=>a+b,0)/times.length;
     return {fps:Math.round(10000/mean)/10,p95ms:Math.round(times.sort((a,b)=>a-b)[56]),travel,framesOver50ms:times.filter(d=>d>50).length};
   },mode);
   console.log(mode,sample);
   if(mode!=='steady')assert.ok(sample.travel>0,'Camera did not move');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
