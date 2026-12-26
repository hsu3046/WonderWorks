// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Two builds in the same Chrome GPU process. Alternate which one comes
// first. Measure a *complete*, forced frame including the reflection using
// one final pixel read per batch. This is throughput, not visible RAF fps.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {browser,monitor} from './camera.mjs';
const [a,b]=process.argv.slice(2);
if(!a||!b)throw Error('Usage: node scripts/compare.mjs BEFORE.html AFTER.html');
const browserInstance=await browser();
const samples=18,places={entrance:2240,clearing:1840,brook:960,root:130,
  owl:3000,fox:3001,squirrel:3002,hare:3003,star:4,carving:3,flight:5};
const data=[[],[]],measures=[[],[]];
const median=values=>{
  const sorted=values.slice().sort((x,y)=>x-y),mid=sorted.length>>1;
  return Number(((sorted[mid]+sorted[sorted.length-1-mid])/2).toFixed(3));
};
try{
  const pages=[];
  for(const path of [a,b]){
    const page=await browserInstance.newPage(),errors=monitor(page);
    await page.setOfflineMode(true);
    await page.setViewport({width:1920,height:1080});
    const timer=Date.now();
    await page.goto(pathToFileURL(resolve(path)).href+'?still',{waitUntil:'domcontentloaded',timeout:90000});
    await page.waitForFunction(()=>!!window.draw||!!document.body.dataset.mode,{timeout:90000});
    assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>!!window.draw));
    const ready=Date.now()-timer;
    const cdp=await page.createCDPSession();
    await cdp.send('HeapProfiler.collectGarbage');
    const heap=await cdp.send('Runtime.getHeapUsage');
    console.log('ready',pages.length,ready,'ms, JS and backing storage',heap.usedSize,heap.backingStorageSize);
    pages.push({page,errors});
  }
  for(let pass=0;pass<4;pass++){
    const groups=Object.entries(places);
    if(pass%2)groups.reverse();
    for(const [name,place] of groups){
      for(const slot of pass%2?[1,0]:[0,1]){
        const {page,errors}=pages[slot];
        await page.bringToFront();
        const result=await page.evaluate(async({place,samples})=>{
          const canvas=document.querySelector('#world'),gl=canvas.getContext('webgl2');
          const sync=()=>gl.readPixels(960,540,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
          await new Promise(requestAnimationFrame);
          for(let i=0;i<5;i++)window.draw(3+i/30,place);
          sync();
          const t=performance.now();
          let calls=0,triangles=0;
          for(let i=0;i<samples;i++){
            const frame=window.draw(3+(i+5)/30,place);
            calls+=frame.calls;triangles+=frame.triangles;
          }
          sync();
          return {ms:(performance.now()-t)/samples,triangles:triangles/samples,calls:calls/samples,error:gl.getError()};
        },{place,samples});
        assert.equal(result.error,0);assert.deepEqual(errors,[]);
        (data[slot][name]??=[]).push(result.ms);
        measures[slot][name]=result;
      }
    }
    console.log('round',pass+1,'of 4');
  }
  for(const name of Object.keys(places)){
    console.log(name,JSON.stringify([0,1].map(i=>({
      ms:median(data[i][name]),runs:data[i][name].map(t=>+t.toFixed(2)),
      triangles:Math.round(measures[i][name].triangles),calls:Math.round(measures[i][name].calls),
    }))));
  }
}finally{await browserInstance.close()}
