// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Render the real envelope DOM one frame at a time for a seamless eight-second loop.
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const browser=await require('puppeteer-core').launch({executablePath:findChrome(),args:['--enable-gpu']});
try{
 const page=await browser.newPage();
 await page.setViewport({width:1200,height:800});
 await page.goto('http://127.0.0.1:4175/experiments/dearly/index.html');
 await page.evaluate(async()=>{
   document.querySelector('#box-tab').click();
   await document.fonts.ready;
   const view=document.querySelector('#letterbox-view');
   document.body.replaceChildren(view);
   view.replaceChildren(document.querySelector('#letter-stack'));
   const stack=view.firstElementChild;
   stack.replaceChildren(...[...stack.children].map(slot=>slot.cloneNode(true)));
   for(const slot of stack.children)slot.classList.remove('active');
 });
 await page.addStyleTag({content:`
   #letterbox-view{position:fixed;inset:0;height:100%;width:100%}
   #letter-stack{position:absolute;inset:0;overflow:visible;padding:0;transform:scale(1.48)}
   #letter-stack .letter-slot{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)}
   #letter-stack button{transition:none;animation:none}
 `});
 const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','60','-i','-','-an','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','/tmp/ww-letterbox.mp4'],{stdio:['pipe','ignore','inherit']});
 const done=once(ff,'close');
 for(let frame=0;frame<480;frame++){
   await page.evaluate(f=>{
     const phase=f/480*Math.PI*2;
     const pos=10*f/480-.49*Math.sin(5*phase)/Math.PI;
     for(const [i,el] of [...document.querySelector('#letter-stack').children].entries()){
       const d=((i-pos+12.5)%5)-2.5,a=Math.abs(d);
       const t=Math.min(1,Math.max(0,(a-.08)/.82)),fold=t*t*(3-2*t);
       const props={travel:d*84+'px',tilt:Math.sign(d)*76*fold+'deg',spread:Math.sign(d)*96*fold+'px',scale:1-.025*a,light:1-.048*a};
       for(const [k,v] of Object.entries(props))el.style.setProperty('--'+k,v);
       el.style.opacity=String(Math.min(1,(2.5-a)*3));
       el.style.zIndex=String(100-Math.round(a*10));
     }
   },frame);
   const data=await page.screenshot({type:'jpeg',quality:96});
   if(!ff.stdin.write(data))await once(ff.stdin,'drain');
 }
 ff.stdin.end();
 if((await done)[0])throw Error('Encoding failed');
}finally{await browser.close()}
