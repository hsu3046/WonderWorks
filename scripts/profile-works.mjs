// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {createRequire} from 'node:module';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';
const require = createRequire(new URL('../projects/golden-temple/package.json', import.meta.url));
const {default: puppeteer} = await import(require.resolve('puppeteer-core'));
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu']});
const port=Number(process.argv[2]||4175);
try {
  for (const {id,path} of projects.flatMap(project=>project.variants)) {
    if (process.argv[3]&&!process.argv.slice(3).includes(id)) continue;
    const page=await browser.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().split('?')[0])});
    try {
      await page.setViewport({width:1200,height:800,deviceScaleFactor:1});
      await page.evaluateOnNewDocument(()=>{
        const counters=window.profileWork={draws:0,uploads:0};
        for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','texImage2D','texSubImage2D']){
          const gl=WebGL2RenderingContext.prototype,orig=gl[key];
          gl[key]=function(...args){counters[key.startsWith('draw')?'draws':'uploads']++;return orig.apply(this,args)};
        }
      });
      await page.goto('http://127.0.0.1:'+port+path,{waitUntil:'domcontentloaded',timeout:60000});
      if(id==='golden-temple')await page.waitForFunction(()=>window.__READY&&document.querySelector('#controls button'),{timeout:180000});
      if(['harbor','shabon','skyglider','ocean'].includes(id))await page.waitForFunction(()=>document.getElementById('loading')?.hidden,{timeout:60000});
      const frame=id==='pendulum'?page.frames().find(f=>f.url().includes('pendulum-runtime')):page.mainFrame();
      if(id==='pendulum')await frame.waitForFunction(()=>document.querySelector('canvas')&&document.querySelector('#status')?.hidden,{timeout:90000});
      await new Promise(r=>setTimeout(r,1200));
      const data=await frame.evaluate(async()=>{
        const p=window.profileWork, count=()=>[p.draws,p.uploads], start=count(), times=[];
        const t=performance.now();let last=t;
        while(last-t<1800){
          const now=await new Promise(r=>requestAnimationFrame(r));
          if(now>last)times.push(now-last);last=now;
        }
        times.sort((a,b)=>a-b);
        const controls=[...document.querySelectorAll('button, input[type=range], summary')].slice(0,48).map(el=>[el.id||el.className,el.ariaLabel||el.innerText?.trim().slice(0,22)||el.value].join(':'));
        return {frames:times.length,p50:Math.round(times[Math.floor(times.length*.5)]),p95:Math.round(times[Math.floor(times.length*.95)]),
          draws:p.draws-start[0],uploads:p.uploads-start[1],canvas:[...document.querySelectorAll('canvas')].map(c=>[c.id,c.width,c.height]),controls};
      });
      console.log(JSON.stringify({id,...data,errors}));
      if(errors.length)process.exitCode=1;
    }catch(e){console.log(JSON.stringify({id,errors:[...errors,e.message]}));process.exitCode=1}
    finally{await page.close()}
  }
}finally{await browser.close()}
