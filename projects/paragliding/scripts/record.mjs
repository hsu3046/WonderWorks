// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Record the actual flight solver and Three.js canvas. This draft has no
// gallery ID. Browser wall-clock time must never advance the flight.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {dirname,resolve} from 'node:path';
import {mkdir,rename} from 'node:fs/promises';
import {launch,ready} from './browser.mjs';

const target=resolve(process.argv[2]||'dist/Highline-preview.mp4');
const fps=Number(process.argv[3]||60);
const port=Number(process.env.PORT||5173);
if(![1,2,3,4,6,10,12,15,20,24,30,60].includes(fps))throw Error('Select a frame rate that divides 120.');
const part=target+'.part.mp4';
await mkdir(dirname(target),{recursive:true});
const cuts=[
  {site:0,at:0,secs:7,light:0,run:true,from:[-32,1,1.19],to:[0,-2,1]},
  {site:0,at:36.5,secs:6,light:0,first:true,from:[0,1,1],to:[9,-7,1.02]},
  {site:2,at:11,secs:5,light:1,from:[-18,2,1.04],to:[5,1,.96],bank:.207},
  {site:4,at:63,secs:5,light:0,first:true,from:[-18,-7,1],to:[1,4,1]},
  {site:4,at:88.5,secs:7,light:2,from:[-12.5,-2,.948],to:[-1,.5,1]},
];
const browser=await launch();
const page=await browser.newPage();
const errors=[];
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
page.on('pageerror',error=>errors.push(String(error)));
const start=Date.now();
let total=0,previous,output;
try{
  await page.setViewport({width:1200,height:800,deviceScaleFactor:1});
  await ready(page,'http://127.0.0.1:'+port+'/?manual&clean');
  output=spawn(process.env.FFMPEG||'ffmpeg',[
    '-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','png','-i','pipe:0',
    '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709',
    '-an','-c:v','libx264','-threads','3','-preset',fps<30?'fast':'slow','-crf','19','-maxrate','5M','-bufsize','8M',
    '-pix_fmt','yuv420p','-movflags','+faststart',part,
  ],{stdio:['pipe','ignore','inherit']});
  const done=once(output,'close');
  let failed;
  output.stdin.on('error',e=>{failed=e});
  for(const cut of cuts){
    // Wait for the UI's one-off redraw after reset before rendering a take.
    await page.evaluate(async c=>{
      const h=window.highline;
      h.reset(c.site,!!c.run);
      h.view.first=!!c.first;
      h.illumination(c.light);
      h.integrate(c.at,{turn:0,bar:0});
      document.querySelector('#hud').hidden=true;
      await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
    },cut);
    for(let frame=0;frame<cut.secs*fps;frame++){
      if(errors.length||failed||output.exitCode!==null)throw failed||Error(errors.join('\n')||'Encoder exited early');
      const png=await page.evaluate(({c,i,fps})=>{
        const h=window.highline;
        const time=i/fps;
        const blend=x=>x*x*(3-2*x);
        const d=blend(time/c.secs);
        const camera=c.from.map((a,k)=>a+(c.to[k]-a)*d);
        const rad=Math.PI/180;
        const seconds=i===0?0:1/fps;
        if(seconds){
          const bank=c.bank||0;
          for(let s=0;s<120/fps;s++){
            const t=time-seconds+s/120;
            const turn=bank*blend(Math.min(1,t/.8))*blend(Math.min(1,Math.max(0,(c.secs-1.37-t)/1.35)));
            h.integrate(1/120,{turn,bar:0});
          }
        }
        h.view.yaw=camera[0]*rad;h.view.tilt=camera[1]*rad;h.view.zoom=camera[2];
        h.render(seconds);
        if(h.flight().end)throw Error('Flight has ended');
        const canvas=h.renderer.domElement;
        if(canvas.width!==1200||canvas.height!==800||document.hidden)throw Error('Capture surface changed');
        return canvas.toDataURL('image/png').split(',')[1];
      },{c:cut,i:frame,fps});
      if(!png||png===previous)throw Error('Empty or duplicate frame '+total);
      previous=png;
      if(!output.stdin.write(Buffer.from(png,'base64')))await once(output.stdin,'drain');
      total++;
      if(total%fps===0)console.log(total+' / '+30*fps,Math.round((Date.now()-start)/1000)+' s');
    }
  }
  output.stdin.end();
  const [status]=await done;
  if(status||failed||errors.length||total!==fps*30)throw failed||Error('Capture incomplete '+status+' '+errors.join(' '));
  await rename(part,target);
  console.log('Saved',target);
}finally{
  output?.stdin.destroy();
  if(output?.exitCode===null)output.kill();
  await browser.close();
}
