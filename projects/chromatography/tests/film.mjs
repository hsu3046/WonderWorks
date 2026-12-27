// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Direct and capture the private draft. Use the same public drawing operations
// as the work, and advance 32 solver ticks per 30 frames, independent of GPU speed.
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test,base} from './browser.mjs';
import assert from 'node:assert/strict';

const dir=await mkdtemp(join(tmpdir(),'chromatography-film-'));
const name=join(dir,'preview.mp4');
console.log(dir);
await test(async page=>{
  await page.goto(base+'tests/bench.html');
  await page.evaluate(async()=>{
    const {Press,HZ}=await import('/src/engine.ts');
    const {layers}=await import('/src/studies.ts');
    const {Stroke}=await import('/src/brush.ts');
    const {single,formula}=await import('/src/mix.ts');
    const canvas=document.querySelector('#target');
    const press=new Press(canvas);press.resize(1800,1350);await press.prepare();
    const frame=document.createElement('canvas');frame.width=1200;frame.height=800;
    const dst=frame.getContext('2d',{alpha:false});
    dst.imageSmoothingEnabled=true;dst.imageSmoothingQuality='high';
    const ink=id=>formula(single(id)),study=(plate,a='chivor',b='yama')=>layers({plate,ink:ink(a),second:ink(b)});
    const tide=study('tide'),meeting=study('meeting'),pens=study('swab'),lilacs=study('lilacs'),library=study('archive');
    const clip=x=>Math.max(0,Math.min(1,x));
    const smooth=x=>clip(x)**2*(3-2*clip(x));
    const parts=(touch,start,end,f)=>{
      if(f<start||f>=end)return;
      const count=touch.marks.length;
      const startIndex=Math.floor((f-start)/(end-start)*count);
      const endIndex=Math.floor((f-start+1)/(end-start)*count);
      if(endIndex>startIndex)press.deposit({ink:touch.ink,marks:touch.marks.slice(startIndex,endIndex)});
    };
    function layer(which){
      for(const d of which.touches)press.deposit(d);
      for(let i=0;i<which.steps;i++)press.step(.125,...(which.tilt??[0,0]));
      if(which.dry)press.dry();
    }
    const step=(f,rate=5,x=0,y=0)=>{
      const n=Math.floor((f+1)*HZ/30)-Math.floor(f*HZ/30);
      for(let j=0;j<n;j++)press.step(rate/HZ,x,y);
    };
    function paintTide(f){
      if(f===-150){
        press.clear();layer(tide[0]);
      }
      // Lay down turquoise and indigo ribbons, add copper, then the fine pen.
      parts(tide[1].touches[0],-150,-101,f);
      parts(tide[1].touches[1],-119,-81,f);
      parts(tide[1].touches[2],-101,-65,f);
      parts(tide[2].touches[0],-73,-34,f);
      parts(tide[2].touches[1],-50,-10,f);
      parts(tide[2].touches[2],-16,9,f);
      parts(tide[3].touches[0],-17,62,f);
      parts(tide[3].touches[1],42,81,f);
      const t=(f+150)/300;
      step(f,f>55?8:3,.12*Math.sin(5*t),-.065);
      press.light(-.69*Math.cos(4.7*t-1.14),.47*Math.sin(t*6.2-.71));
      const z=smooth((f-76)/84);
      press.view(.5+.105*z,.5-.021*z,1+.62*z);
    }
    const water=new Stroke({tool:'water',size:67,nib:2,flow:100,dilute:0},ink('kon'),1225);
    const wet=dabs=>{if(dabs.length)press.deposit({ink:ink('kon'),marks:dabs})};
    function dissolve(f){
      if(f===0){
        press.clear();layer(meeting[0]);press.deposit(meeting[1].touches[0]);
      }
      if(f===18)press.deposit(meeting[1].touches[1]);
      if(f>=42&&f<=104){
        const t=(f-42)/62;
        wet(water.move({x:400+t*392,y:534-152*t-79*Math.sin(t*Math.PI*2),p:.36+.3*Math.sin(t*3.14),t:f*1000/30}));
      }
      const u=f/180;
      step(f,4,.25*Math.cos(u*6),.18*Math.sin(u*7));
      press.view(.50+.021*Math.sin(u*5),.5,1.055+.39*smooth(u));
      press.light(.59*Math.sin(6*u-.37),-.43*Math.cos(4*u));
    }
    const strokes=pens[0].touches[0];
    const firstNib=strokes.marks.findIndex(m=>m[7]===0);
    const lastNib=strokes.marks.findLastIndex(m=>m[7]===0);
    const section=(a,b)=>({ink:strokes.ink,marks:strokes.marks.slice(a,b)});
    const top=section(0,firstNib),script=section(firstNib,lastNib+1),curl=section(lastNib+1);
    function specimen(f){
      if(f===0){press.clear();press.deposit(top)}
      parts(script,5,140,f);
      parts(curl,125,159,f);
      const u=f/180;
      step(f,6);
      const wide=smooth(f/145);
      press.light(.7*Math.cos(5*u),.43*Math.sin(5*u-.2));
      press.view(.5,.45+.05*wide,1.11-.11*wide);
    }
    function blends(f){
      if(f===0)press.clear();
      const touches=lilacs[0].touches;
      if(f===0)press.deposit(touches[0]);
      for(let i=1;i<4;i++)parts(touches[i],(i-1)*31,34+(i-1)*31,f);
      step(f,6);
      const u=f/120;
      press.view(.5,.5,1.04);press.light(.54*Math.sin(4*u-2),.54*Math.cos(6*u));
    }
    function chart(f){
      if(f===0)press.clear();
      const touches=library[0].touches;
      for(let i=0;i<42;i++){
        const start=2*i-6;
        if(f===0&&start<0)press.deposit(touches[i]);
        else if(start>=0)parts(touches[i],start,start+13,f);
      }
      step(f,7);
      press.view(.5,.484,1.);
      press.light(-.7*Math.cos(f*.055),.58*Math.sin(f*.04-.92));
    }
    // Warm up the drawing and finish passes, then reproduce the closing interval.
    // The transition across the loop is one genuine simulation tick.
    for(let f=-150;f<0;f++)paintTide(f);
    press.draw();await press.finish();
    window.frameAt=f=>{
      if(f<150)paintTide(f);
      else if(f<330)dissolve(f-150);
      else if(f<510)specimen(f-330);
      else if(f<630)blends(f-510);
      else if(f<750)chart(f-630);
      else paintTide(f-900);
      press.draw();
      // Keep the sheet's aspect. Crop a narrow paper margin at each end.
      dst.drawImage(canvas,0,75,1800,1200,0,0,1200,800);
      return frame.toDataURL('image/png').split(',')[1];
    };
    window.shutdown=async()=>{await press.finish();press.dispose()};
  });
  const video=spawn('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-f','image2pipe','-framerate','30',
    '-vcodec','png','-i','pipe:0','-an','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v','libx264','-g','60','-crf','18','-threads','3','-maxrate','4800k','-bufsize','7800k','-preset','medium',
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',name],
    {stdio:['pipe','ignore','inherit']});
  const closed=once(video,'close');
  let previous;
  try{
    for(let f=0;f<900;f++){
      const frame=Buffer.from(await page.evaluate(n=>window.frameAt(n),f),'base64');
      assert.equal(frame.readUInt32BE(16),1200);assert.equal(frame.readUInt32BE(20),800);
      assert.ok(!previous||!frame.equals(previous),'Repeated image '+f);previous=frame;
      if(!video.stdin.write(frame))await once(video.stdin,'drain');
      if(f%150===0)console.log('frame',f);
    }
    await page.evaluate(()=>window.shutdown());
  }finally{video.stdin.end()}
  assert.equal((await closed)[0],0);
});
execFileSync('ffmpeg',['-loglevel','error','-ss','0.70','-i',name,'-frames:v','1','-q:v','1',join(dir,'poster.jpg')]);
console.log(name);
