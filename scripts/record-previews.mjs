// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Record real compositor frames, including DOM and WebGPU. Frame timestamps
// preserve simulation speed even when Chrome coalesces unchanged frames.
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {mkdir,rename,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';
import {direct} from './preview-actions.mjs';
const require = createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default: puppeteer} = await import(require.resolve('puppeteer-core'));
const [port,output,...selected]=process.argv.slice(2);
if(!Number(port)||!output)throw Error('Pass a localhost port, output directory and optional variant IDs');
await mkdir(output,{recursive:true});
const variants=projects.flatMap(p=>p.variants);
const order=selected.length?selected:variants.map(v=>v.id);
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--window-size=1200,800','--enable-gpu','--mute-audio','--disable-background-networking']});
// Chrome shortens the inner window once, about 19 seconds after launch. A
// screencast in progress then switches from the emulated viewport to the window
// and stretches every later frame. Let that pass before the first recording.
async function settle(){
 const page=await browser.newPage();
 await page.setViewport(null);
 const height=()=>page.evaluate(()=>innerHeight);
 const first=await height();
 for(let i=0;i<50&&await height()===first;i++)await wait(500);
 await page.close();
}
async function record(page,{id,path,movie}) {
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().split('?')[0])});
 // Give the window the same inner size as the emulated viewport.
 const bounds=await page.createCDPSession();
 await page.setViewport(null);
 const [dx,dy]=await page.evaluate(()=>[outerWidth-innerWidth,outerHeight-innerHeight]);
 const {windowId}=await bounds.send('Browser.getWindowForTarget');
 await bounds.send('Browser.setWindowBounds',{windowId,bounds:{width:1200+dx,height:800+dy}});
 await page.setViewport({width:1200,height:800,deviceScaleFactor:1});
 await page.goto('http://127.0.0.1:'+Number(port)+path,{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.$('[data-ww-mode=recording]'))throw Error('Capture requires the live renderer for '+id);
 await page.evaluate(()=>document.fonts.ready);
 const run=await direct(id,page,wait);
 const cdp=await page.createCDPSession();
 await page.bringToFront();
 const [width,height]=await page.evaluate(()=>[innerWidth,innerHeight]);
 if(width!==1200||height!==800)throw Error('Unexpected capture size '+width+'x'+height);
 const file=resolve(output,movie.split('/').pop());
 const tmp=file+'.partial.mp4';
 const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','30','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-threads','3','-crf','20','-maxrate','5M','-bufsize','8M','-pix_fmt','yuv420p','-movflags','+faststart',tmp],{stdio:['pipe','ignore','inherit']});
 const finished=once(ff,'close');
 ff.stdin.on('error',error=>errors.push(error.message));
 let start,prev,n=0,distinct=0,maxGap=0;
 function emit(until){
   const end=Math.min(900,until);
   maxGap=Math.max(maxGap,end-n);
   while(prev&&n<end){ff.stdin.write(prev);n++}
 }
 cdp.on('Page.screencastFrame',({data,sessionId,metadata})=>{
   void cdp.send('Page.screencastFrameAck',{sessionId}).catch(e=>errors.push(e.message));
   if(n>=900)return;
   if(metadata.deviceWidth!==1200||metadata.deviceHeight!==800){
     if(!errors.length)errors.push('Frame size changed to '+metadata.deviceWidth+'x'+metadata.deviceHeight);
     return;
   }
   start??=metadata.timestamp;
   const index=Math.round(30*(metadata.timestamp-start));
   if(index<=n&&prev)return;
   emit(index);if(n>=900)return;prev=Buffer.from(data,'base64');distinct++;
 });
 try{
   await cdp.send('Page.startScreencast',{format:'jpeg',quality:95,everyNthFrame:1});
   const t=performance.now();
   await run(t);
   await wait(Math.max(0,30200-performance.now()+t));
   await cdp.send('Page.stopScreencast');
   emit(900);
   ff.stdin.end();
   const [code]=await finished;
   if(code||errors.length||n!==900||distinct<85)throw Error(JSON.stringify({code,n,distinct,errors}));
   if(await page.$('[data-ww-mode=recording]'))throw Error('Live renderer stopped during capture: '+id);
   await rename(tmp,file);
   console.log(id,distinct,'unique sample times, longest hold',maxGap,'frames');
 }finally{
   if(ff.exitCode===null)ff.kill();
   await rm(tmp,{force:true});
 }
}
try{
 await settle();
 for(const id of order){
   const page=await browser.newPage();
   try{console.log('Starting',id);await record(page,variants.find(v=>v.id===id))}
   catch(e){console.error('FAILED',id,e);process.exitCode=1}
   finally{if(!page.isClosed())await page.close()}
 }
}finally{await browser.close()}
