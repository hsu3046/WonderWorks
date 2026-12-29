// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { launch, base, out } from './look.mjs';
import { writeFile } from 'node:fs/promises';
const {browser,page,errors}=await launch();
const results=[];
try {
  for (const [width,height,deviceScaleFactor] of [[1440,850,1],[390,844,3]]){
    await page.setViewport({width,height,deviceScaleFactor,isMobile:width<600,hasTouch:width<600});
    const start=Date.now();
    await page.goto(base+'?test');
    await page.waitForSelector('#scene canvas',{timeout:30000});
    const loadMs=Date.now()-start;
    const data=await page.evaluate(async()=>{
      const c=document.querySelector('canvas');
      const gl=c.getContext('webgl2');
      const recorder=gl.getExtension('WEBGL_debug_renderer_info');
      const gpu=recorder?gl.getParameter(recorder.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
      const now=()=>JSON.parse(c.dataset.pose);
      const from=performance.now(),history=[];
      do{
        await new Promise(resolve=>requestAnimationFrame(resolve));
        history.push({stamp:performance.now(),f:now().frame,scale:now().scale});
      }while(performance.now()-from<6400);
      const series=history.filter(x=>x.stamp-from>=1600);
      const first=series.at(0), last=series.at(-1);
      const gaps=series.slice(1).map((entry,i)=>entry.stamp-series[i].stamp).sort((a,b)=>a-b);
      const stats=JSON.parse(c.dataset.stats);
      window.dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space'}));
      await new Promise(resolve=>setTimeout(resolve,340));
      const stopped=now();
      await new Promise(resolve=>setTimeout(resolve,420));
      return {gpu,first3000:history.find(x=>x.stamp-from>3000).f,
        fps:(last.f-first.f)*1000/(last.stamp-first.stamp),p95:gaps[Math.floor(gaps.length*.95)],
        w:c.width,h:c.height,stats,scale:last.scale,pausedFrames:now().frame-stopped.frame};
    });
    results.push({width,height,deviceScaleFactor,loadMs,...data});
    console.log(results.at(-1));
  }
  if(errors.length)throw Error(JSON.stringify(errors));
  await writeFile(out+'/performance.json',JSON.stringify(results,null,2));
} finally {await browser.close()}
