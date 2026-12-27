// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Record the real turntable (including its pointer gestures) in three parallel panels.
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPage, serve } from './browser.mjs';

const out=resolve(process.argv[2]||'/tmp/plush-parlor-touch');
const root=fileURLToPath(new URL('..',import.meta.url));
mkdirSync(out,{recursive:true});
const server=await serve(join(root,'dist'));
const films=[];
const setup=`
// A still frame in the interactive viewer is usually discarded after compositing.
const context=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(kind,opts){
  if(this.id==='turntable'&&kind==='webgl2')opts={...opts,preserveDrawingBuffer:true};
  return context.call(this,kind,opts);
};`;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const specimens=[
  {id:3,name:'calico',lag:0,from:.285,to:.743,y:.427,color:'#ffd6c8',spin:-1},
  {id:1,name:'rabbit',lag:19,from:.69,to:.30,y:.52,color:'#ffe5cc',spin:1},
  {id:8,name:'seal',lag:39,from:.20,to:.62,y:.48,color:'#c5e4f1',spin:-1},
];
async function record(spec){
  const p=await openPage(server.url+'?manual&preview',{width:950,height:930,limit:200,before:setup});
  const movie=join(out,spec.name+'.mp4');
  const proc=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','60','-i','-',
    '-an','-vcodec','libx264','-crf','12','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',movie],
    {stdio:['pipe','inherit','inherit']});
  const closed=once(proc,'close');
  try{
    await p.waitFor('!!window.game?.loop');
    await p.click('#bag');
    await p.click('#cards button:nth-child('+spec.id+')');
    const [x,y,w,bx,by]=await p.evaluate(color=>{
      const toy=document.getElementById('turntable');
      const r=toy.getBoundingClientRect(),b=document.getElementById('squeeze').getBoundingClientRect();
      const tile=document.createElement('canvas');
      tile.width=tile.height=640;
      const ctx=tile.getContext('2d');
      const light=ctx.createRadialGradient(308,195,52,320,310,497);
      light.addColorStop(0,'#fffaf1');light.addColorStop(1,color);
      const clock=performance.now();
      let now=clock,id=0;
      const pending=new Map();
      // Advance the viewer at 60 Hz, regardless of the speed of the encoder.
      Object.defineProperty(performance,'now',{value:()=>now});
      window.requestAnimationFrame=f=>{pending.set(++id,f);return id;};
      window.cancelAnimationFrame=id=>pending.delete(id);
      window.draw=(i,press)=>{
        now=clock+(i+1)*1000/60;
        const tasks=[...pending.values()];pending.clear();
        for(const task of tasks)task(now);
        ctx.fillStyle=light;ctx.fillRect(0,0,640,640);
        ctx.drawImage(toy,0,0);
        if(press){
          // White ring marks the position of the user's fingertip.
          ctx.save();
          ctx.globalAlpha=press[2];
          ctx.beginPath();ctx.arc(640*press[0],640*press[1],18,0,2*Math.PI);
          ctx.shadowColor='#773f5555';ctx.shadowBlur=7;
          ctx.fillStyle='#ffffff40';ctx.fill();
          ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke();ctx.restore();
        }
        return tile.toDataURL('image/jpeg',.978).split(',')[1];
      };
      return [r.left,r.top,r.width,b.x+b.width/2,b.y+b.height/2];
    },spec.color);
    for(let i=0;i<450;i++){
      const n=i-spec.lag;
      const u=smooth((n-43)/66);
      const a=spec.from+(spec.to-spec.from)*u,b=spec.y+.04*Math.sin(u*Math.PI);
      const alpha=Math.min(smooth((n-14)/7),smooth((137-n)/8));
      if(n===21)await p.pointer('down',x+a*w,y+b*w);
      if(n>43&&n<=109)await p.pointer('move',x+a*w,y+b*w);
      if(n===129)await p.pointer('up',x+a*w,y+b*w);
      if(n===167||n===268)await p.pointer('down',bx,by);
      if(n===229||n===290)await p.pointer('up',bx,by);
      // A quick drag from an empty corner turns the specimen without pressing it.
      const d=n-329;
      const shift=spec.spin*50*(smooth(d/29)-smooth((d-34)/38));
      const ox=x+w*.5,oy=y+6;
      if(d===0)await p.pointer('down',ox,oy);
      if(d>0&&d<=72)await p.pointer('move',ox+shift,oy+10*Math.sin(Math.PI*d/72));
      if(d===73)await p.pointer('up',ox,oy);
      const data=await p.evaluate((frame,touch)=>window.draw(frame,touch),i,alpha?[a,b,alpha]:null);
      const frame=Buffer.from(data,'base64');
      if([0,38,109,183,255,362,449].includes(n))writeFileSync(join(out,spec.name+'-'+n+'.jpg'),frame);
      if(!proc.stdin.write(frame))await once(proc.stdin,'drain');
    }
    if(p.problems.length)throw Error(JSON.stringify(p.problems));
  }finally{proc.stdin.end();p.close();}
  if((await closed)[0])throw Error('Failed to encode '+spec.name);
  films.push('-i',movie);console.log(movie);
}
try{
  for(const spec of specimens)await record(spec);
  execFileSync('ffmpeg',['-loglevel','error','-y',...films,'-filter_complex','hstack=inputs=3:shortest=1',
    '-an','-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',join(out,'Plush-Touch.mp4')]);
}finally{server.close();}
