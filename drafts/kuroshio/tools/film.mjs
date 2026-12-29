// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Private draft equivalent of scripts/record-previews.mjs. No catalog entry is needed.
// node tools/film.mjs --study  (4 fps), then node tools/film.mjs OUTPUT.mp4
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, rename, stat } from 'node:fs/promises';
import { dirname,resolve } from 'node:path';
import { launch,out } from './look.mjs';
import { load,still } from './survey.mjs';

const ease=t=>t<0?0:t>1?1:t*t*(3-2*t);
const pace=.75;
const pose=(seconds,x,y,approach)=>({seconds:seconds*pace,eye:{x,y,approach}});
// The last and first shots join in the same second, with the camera at rest.
function direct(t){
  if(t<8.5){
    const k=ease((t-1.2)/8);
    return pose(t,.743*k,.117*k,.268*k);
  }
  if(t<15.5){
    const u=t-8.5;
    return pose(u+.6,.34+u*.052,.091+u*.033,.873-.094*ease(u/7));
  }
  if(t<21.5){
    const u=t-15.5;
    return pose(u+5.9,.136-.276*ease(u/6),-.893+.268*ease(u/6),.846);
  }
  const k=ease((29.45-t)/8);
  return pose(t-30,-.96*k,-.087*k,.166*k);
}

const study=process.argv.includes('--study');
const fps=study?4:60;
const width=study?960:1920, height=study?540:1080;
if(!study&&!process.argv[2]?.endsWith('.mp4'))throw Error('Supply the output path');
const output=study?out+'/study.mp4':resolve(process.argv[2]);
const temporary=output.slice(0,-4)+'.recording.mp4';
await mkdir(dirname(output),{recursive:true});
if(!study&&await stat(output).catch(()=>null))throw Error('Choose an unused destination');
const {browser,page,errors}=await launch();
let ffmpeg;
try {
  await load(page,width,height);
  const init=await page.evaluate(()=>{
    const c=document.querySelector('canvas');
    return [c.width,c.height,JSON.parse(c.dataset.stats).triangles,document.querySelector('video').currentSrc];
  });
  if(init[0]!==width||init[1]!==height||init[2]<650000||init[3])throw Error('Wrong renderer or size '+init);
  ffmpeg=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y',
    '-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0','-an',
    '-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-c:v','libx264','-crf',study?'18':'15','-preset',study?'fast':'medium','-movflags','+faststart',
    '-metadata','title=Kuroshio — Okinawa Churaumi Aquarium','-metadata','artist=AIB Inc.',temporary],
    {stdio:['pipe','ignore','inherit']});
  const done=once(ffmpeg,'exit');
  let before,bytes=0;
  const start=performance.now();
  for(let i=0;i<fps*30;i++){
    const {seconds,eye}=direct(i/fps);
    const jpeg=await still(page,seconds,eye,study?.955:.995);
    if(errors.length)throw Error(JSON.stringify(errors));
    if(jpeg.length<12000||jpeg.equals(before??Buffer.alloc(0)))throw Error('Check frame '+i);
    bytes+=jpeg.length;
    if(!ffmpeg.stdin.write(jpeg))await once(ffmpeg.stdin,'drain');
    before=jpeg;
    if(i%(fps*5)===0)console.log(i/fps,'seconds on film',Math.round((performance.now()-start)/1000),'elapsed');
  }
  ffmpeg.stdin.end();
  if((await done)[0]!==0)throw Error('Video encoding failed');
  await rename(temporary,output);
  console.log('Saved',output,'frames',fps*30,'input bytes',bytes);
} finally {
  if(ffmpeg&&ffmpeg.exitCode===null)ffmpeg.kill();
  await browser.close();
}
