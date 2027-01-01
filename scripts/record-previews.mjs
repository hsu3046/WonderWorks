// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Draw the preview films of the gallery one frame at a time, so motion is even on any computer.
//   node scripts/record-previews.mjs PORT OUTPUT_DIR [VARIANT_ID ...]
//     --seconds 30   length of the film
//     --fps 60       pictures a second
//     --live         record in real time at 30 fps, for a work that plays a video file
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {mkdir,rename,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {parseArgs} from 'node:util';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';
import {direct} from './preview-actions.mjs';
import {filmClock} from './film-clock.mjs';
const require = createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default: puppeteer} = await import(require.resolve('puppeteer-core'));
const {values:{live,...chosen},positionals:[port,output,...selected]}=parseArgs({allowPositionals:true,options:{
 seconds:{type:'string',default:'30'},fps:{type:'string',default:'60'},live:{type:'boolean',default:false},
}});
const seconds=Number(chosen.seconds),fps=live?30:Number(chosen.fps),total=Math.round(seconds*fps);
if(!Number(port)||!output||!(total>0))throw Error('Pass a localhost port, output directory and optional variant IDs');
await mkdir(output,{recursive:true});
const variants=projects.flatMap(p=>p.variants);
const order=selected.length?selected:variants.map(v=>v.id);
for(const id of order)if(!variants.some(v=>v.id===id))throw Error('No variant '+id);
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--window-size=1200,800','--enable-gpu','--mute-audio','--disable-background-networking']});
// Chrome shortens the inner window once, about 19 seconds after launch. A
// capture in progress then switches from the emulated viewport to the window
// and shortens or stretches every later frame. Let that pass before the first recording.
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
 const clock=live?{now:()=>performance.now(),wait}:await filmClock(page);
 // Give the window the same inner size as the emulated viewport.
 const bounds=await page.createCDPSession();
 await page.setViewport(null);
 const [dx,dy]=await page.evaluate(()=>[outerWidth-innerWidth,outerHeight-innerHeight]);
 const {windowId}=await bounds.send('Browser.getWindowForTarget');
 await bounds.send('Browser.setWindowBounds',{windowId,bounds:{width:1200+dx,height:800+dy}});
 await page.setViewport({width:1200,height:800,deviceScaleFactor:1});
 if(id==='labyrinth')path+='?manual&test&seed=16-7&fast';
 await page.goto('http://127.0.0.1:'+Number(port)+path,{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.$('[data-ww-mode=recording]'))throw Error('Capture requires the live renderer for '+id);
 await page.evaluate(()=>document.fonts.ready);
 const run=await direct(id,page,clock.wait,clock.now);
 const cdp=await page.createCDPSession();
 await page.bringToFront();
 const [width,height]=await page.evaluate(()=>[innerWidth,innerHeight]);
 if(width!==1200||height!==800)throw Error('Unexpected capture size '+width+'x'+height);
 const file=resolve(output,movie.split('/').pop());
 const tmp=file+'.partial.mp4';
 const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
  ...live?['-c:v','mjpeg','-i','pipe:0']
   // Pictures are RGB. Say which conversion was used, or players guess and shift the colors.
   :['-c:v','png','-i','pipe:0','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709'],
  '-an','-c:v','libx264','-preset',live?'veryfast':'slow','-threads','3','-crf','20','-maxrate','5M','-bufsize','8M','-pix_fmt','yuv420p','-movflags','+faststart',tmp],{stdio:['pipe','ignore','inherit']});
 const finished=once(ff,'close');
 ff.stdin.on('error',error=>errors.push(error.message));
 try{
   const report=await (live?recordLive:drawFrames)({run,cdp,clock,errors,film:ff.stdin});
   ff.stdin.end();
   const [code]=await finished;
   if(code||errors.length)throw Error(JSON.stringify({code,errors}));
   if(await page.$('[data-ww-mode=recording]'))throw Error('Live renderer stopped during capture: '+id);
   await rename(tmp,file);
   console.log(id,report);
 }finally{
   // A film that was given up: ffmpeg ignores a polite request while it waits for pictures.
   if(ff.exitCode===null){ff.kill('SIGKILL');await finished}
   await rm(tmp,{force:true});
 }
}
// The clock of the page moves on by one frame only after its picture is taken.
async function drawFrames({run,cdp,clock,errors,film}){
 if(await clock.hold())throw Error('This work plays a video file, which keeps its own time. Use --live, or cut the film from that file');
 const began=performance.now();
 run(clock.now()).catch(e=>errors.push(e.message));
 await clock.quiet();
 let prev,held=0,hold=0,longest=0;
 for(let n=0;n<total&&!errors.length;n++){
   const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true});
   const picture=Buffer.from(data,'base64'),width=picture.readUInt32BE(16),height=picture.readUInt32BE(20);
   if(width!==1200||height!==800)throw Error('Frame size changed to '+width+'x'+height);
   hold=prev?.equals(picture)?hold+1:0;
   if(hold)held++;
   longest=Math.max(longest,hold);prev=picture;
   if(!film.write(picture))await once(film,'drain');
   await clock.step(1000/fps);
 }
 const took=(performance.now()-began)/1000;
 return `${total} pictures at ${fps} fps in ${took.toFixed(0)} s, ${held} the same as the one before, longest rest ${longest} frames`;
}
// Record real compositor frames, including DOM and WebGPU. Frame timestamps
// preserve simulation speed even when Chrome coalesces unchanged frames.
async function recordLive({run,cdp,errors,film}){
 let start,prev,n=0,distinct=0,maxGap=0;
 function emit(until){
   const end=Math.min(total,until);
   maxGap=Math.max(maxGap,end-n);
   while(prev&&n<end){film.write(prev);n++}
 }
 cdp.on('Page.screencastFrame',({data,sessionId,metadata})=>{
   void cdp.send('Page.screencastFrameAck',{sessionId}).catch(e=>errors.push(e.message));
   if(n>=total)return;
   if(metadata.deviceWidth!==1200||metadata.deviceHeight!==800){
     if(!errors.length)errors.push('Frame size changed to '+metadata.deviceWidth+'x'+metadata.deviceHeight);
     return;
   }
   start??=metadata.timestamp;
   const index=Math.round(fps*(metadata.timestamp-start));
   if(index<=n&&prev)return;
   emit(index);if(n>=total)return;prev=Buffer.from(data,'base64');distinct++;
 });
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:95,everyNthFrame:1});
 const t=performance.now();
 await Promise.race([run(t),wait(seconds*1000)]);
 await wait(Math.max(0,seconds*1000+200-performance.now()+t));
 await cdp.send('Page.stopScreencast');
 emit(total);
 if(n!==total||distinct<total/11)throw Error(JSON.stringify({n,distinct}));
 return `${distinct} unique sample times, longest hold ${maxGap} frames`;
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
// Chrome may start its updater, which keeps our pipes open for minutes after the browser is gone.
process.exit();
