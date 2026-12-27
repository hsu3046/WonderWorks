// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Serve the production build and send a real time-ordered sequence of inputs into the same app.
import { spawn } from 'node:child_process';
import { dirname,resolve,join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync,writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { openPage,serve } from './browser.mjs';
import { filmLength,tour,walk,hold,slip,schedule } from './plan.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=resolve(process.argv[2]??'/tmp/plush-parlor-film'),fps=Number(process.argv[3]??60);
if(![4,60].includes(fps))throw Error('Supply 4 or 60 fps.');
const take=process.argv[4]??'tour';
if(!['tour','walk','hold','slip'].includes(take))throw Error('Use tour, walk, hold or slip.');
// Lock the same front view for two nearly identical grips. Only the key timings differ.
const locked=take==='hold'||take==='slip';
const [right,back]=take==='hold'?hold:slip;
const events=locked?schedule([[0,right,0,back]]):take==='walk'?walk:tour;
const [width,height,count]=locked?[960,1080,660]:take==='walk'?[1536,960,900]:[1200,800,filmLength];
const fixed=[0,.237,1.54,-344,-22];
mkdirSync(out,{recursive:true});
const movie=join(out,'play-'+fps+'.mp4');
const server=await serve(join(root,'dist'));
const p=await openPage(server.url+'?manual&preview',{width,height,limit:1000});
let pipe;
try {
  await p.waitFor('!!window.game?.loop&&document.body.dataset.wwMode==="live"',30);
  await p.evaluate(fixed=>{
    document.getElementById('game').style.gridTemplateRows='100dvh 0';
    if(fixed){
      Object.assign(game.view.aim,{walk:fixed[0],elevation:fixed[1],zoom:fixed[2],follow:false});
      game.view.walker.advance(0,true);
      game.view.camera.zoom=1.28;
      game.view.camera.setViewOffset(innerWidth,innerHeight,fixed[3],fixed[4],innerWidth,innerHeight);
    }
    game.view.resize();game.loop.redraw();
  },locked?fixed:null);
  const plan=Array.from({length:count},(_,i)=>events.filter(e=>e[0]===i));
  await p.evaluate(table=>{window.plan=table;},plan);
  const proc=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','-',
    '-an','-vcodec','libx264','-crf',fps===60?'17':'18','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',movie],
    {stdio:['pipe','inherit','inherit']});
  pipe=proc.stdin;
  let prev='',held=0,peak=0,repeat=0;
  const started=Date.now();
  for(let n=0;n<count;n+=60/fps){
    const [jpeg,info]=await p.evaluate((n,skip,width,height)=>{
      // For the fast scout take, still play every input at the original 120 Hz.
      const {view,loop,machine:m}=game;
      for(let i=n;i<n+skip;i++){
        for(const [,axis,down] of window.plan[i]) {
          const key=axis==='right'?'ArrowRight':axis==='back'?'ArrowUp':axis;
          window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key,code:key}));
        }
        if(i===n+skip-1)loop.advance(1/60);
        else {view.walker.advance(1/60);m.step();m.step();}
      }
      const canvas=view.renderer.domElement;
      if(canvas.width!==width||canvas.height!==height)throw Error('Film frame was resized');
      return [canvas.toDataURL('image/jpeg',.968).split(',')[1],{phase:m.phase,wins:m.wins.map(w=>w.kind),plays:m.plays}];
    },n,60/fps,width,height);
    if(!jpeg)throw Error('Capture returned no picture');
    if(prev===jpeg){held++;repeat++;peak=Math.max(peak,held);}else{held=0;prev=jpeg;}
    const frame=Buffer.from(jpeg,'base64');
    if(n%60===0||n===count-60/fps)console.log(n/60,info.phase,info.wins.join(' '),((Date.now()-started)/1000).toFixed(1)+'s');
    if(n===0||n%15===0&&fps===4||n===count-1)writeFileSync(join(out,String(n).padStart(4,'0')+'.jpg'),frame);
    const expected=take==='slip'?'':take==='tour'?'cat,penguin':'cat';
    if(n===count-60/fps&&info.wins.join(',')!==expected)throw Error('Unexpected pickup result');
    if(!pipe.write(frame))await once(pipe,'drain');
  }
  const finished=once(proc,'close');
  pipe.end();
  if((await finished)[0])throw Error('Movie encoder failed');
  if(p.problems.length)throw Error(JSON.stringify(p.problems));
  console.log({movie,repeat,peak});
}finally{pipe?.end();p.close();server.close();}
