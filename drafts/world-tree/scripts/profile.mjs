// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {browser,monitor} from './camera.mjs';
import {setTimeout as wait} from 'node:timers/promises';
const base=process.argv[2]||'http://127.0.0.1:4209/';
const b=await browser();
try{
  const page=await b.newPage();
  const errors=monitor(page);
  await page.setViewport({width:1440,height:900,deviceScaleFactor:1});
  await page.evaluateOnNewDocument(()=>{
    const gl=WebGL2RenderingContext.prototype;
    const trace=window.trace={draws:0,frames:[],triangles:0,times:[],rendered:0};
    for (const [key,indexed,instanced] of [['drawArrays',false,false],['drawElements',true,false],['drawArraysInstanced',false,true],['drawElementsInstanced',true,true]]) {
      const f=gl[key];
      gl[key]=function(...args){
        trace.draws++;
        if(args[0]===4)trace.triangles+=args[indexed?1:2]*(instanced?args[indexed?4:3]:1)/3;
        return f.apply(this,args);
      }
    }
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>raf(now=>{
      const previous=trace.draws;
      const cpu=performance.now();
      fn(now);
      if(trace.draws>previous){
        trace.frames.push(now);
        trace.times.push(performance.now()-cpu);
        trace.rendered++;
      }
    });
  });
  const began=Date.now();
  await page.goto(base);
  await page.waitForFunction(()=>document.body.dataset.ready);
  console.log('ready after',Date.now()-began,'ms');
  await wait(1000);
  console.log(await page.evaluate(()=>{
    const gl=document.querySelector('canvas').getContext('webgl2');
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    return [gl.getParameter(info.UNMASKED_RENDERER_WEBGL),gl.drawingBufferWidth,gl.drawingBufferHeight,
      !!gl.getExtension('EXT_disjoint_timer_query_webgl2'),performance.memory?.usedJSHeapSize];
  }));
  async function record(stage,duration){
    await page.evaluate(()=>Object.assign(trace,{frames:[],times:[],draws:0,rendered:0,triangles:0}));
    await wait(duration);
    const res=await page.evaluate(()=>{
      const {frames,times,draws,triangles,rendered}=trace;
      const deltas=frames.slice(1).map((n,i)=>n-frames[i]).sort((a,b)=>a-b);
      const p=q=>deltas[Math.floor(q*deltas.length)];
      return rendered?{rendered,draws:Math.round(draws/rendered),triangles:Math.round(triangles/rendered),
        fps:Math.round(1000*(frames.length-1)/(frames.at(-1)-frames[0])),p50:p(.5),p95:p(.95),
        avgSubmitMs:times.reduce((a,b)=>a+b,0)/rendered,gl:document.querySelector('canvas').getContext('webgl2').getError()}:{rendered};
    });
    console.log(stage,res);
  }
  await record('woodland walk',3600);
  await page.keyboard.press('b');await wait(180);await record('wildlife',2100);
  await page.keyboard.press('End');await wait(180);await record('looking up',2200);
  await page.keyboard.press('1');await wait(270);await record('creek',2400);
  await page.keyboard.press('3');await record('approach',3700);
  await record('rowan',2900);
  await page.keyboard.press('Space');await wait(180);await record('paused',740);
  await page.keyboard.press('Space');await wait(270);await page.keyboard.press('?');await wait(130);
  await record('guide',630);
  await page.keyboard.press('Escape');await wait(100);
  await record('return',870);
  console.log('errors',errors);
}finally{await b.close()}
