// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// node tools/audio.mjs /path/to/the/supplied/track.m4a
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {random,tau} from '../src/dimensions.ts';
const source=process.argv[2];
if(!source)throw Error('Supply Calm Currents.m4a');
const hz=48000;
const pcm=['-f','f32le','-ar',String(hz),'-ac','2'];
function ff(args,input){
  return execFileSync('ffmpeg',['-loglevel','error','-y',...args],{input,maxBuffer:64*1024*1024});
}
function save(track,name,rate){
  ff([...pcm,'-i','pipe:0','-map_metadata','-1','-c:a','aac','-b:a',rate,'-movflags','+faststart',
    resolve(import.meta.dirname,'../public',name+'.m4a')],Buffer.from(track.buffer,track.byteOffset,track.byteLength));
}
// The last sustained note continues right up to the end of the supplied file.
// Cross into the opening swell. Keeping another 0.57 s after the loop point
// puts the actual join inside the AAC stream, clear of encoder padding.
const bytes=ff(['-i',source,'-vn',...pcm,'pipe:1']);
const music=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
if(Math.abs(music.length/(hz*2)-134.5735)>.06)throw Error('Unexpected track length');
for(let i=128*hz;i<music.length/2;i++){
  const a=Math.min(1,(i/hz-128)/5.76);
  const blend=a*a*(3-2*a)*Math.PI/2;
  for(let side=0;side<2;side++){
    const j=i*2+side;
    music[j]=music[j]*Math.cos(blend)+music[j-256*hz]*Math.sin(blend);
  }
}
save(music,'calm-currents','224k');

// Short, isolated resonances of different sized air pockets. No broadband
// noise bed, hiss, bubbling motor, or room recording underneath the music.
const water=new Float32Array(2*hz*53),rand=random(4291);
function pocket(at,f,level,pan){
  const decay=.022*Math.pow(430/f,.59)*(.62+.7*rand()),rise=.13+.23*rand();
  const attack=.00085+rand()*.0016;
  for(let i=0;i<decay*10*hz;i++){
    const t=i/hz;
    const phase=tau*f*(t+rise*(t-.026*(1-Math.exp(-t/.026))));
    const amp=level*(1-Math.exp(-t/attack))*Math.exp(-t/decay);
    const wave=amp*(Math.sin(phase)+.118*Math.sin(phase*2.04)*Math.exp(-t/.012));
    const j=2*(Math.round(at*hz)+i);
    water[j]+=wave*Math.sqrt(1-pan);
    water[j+1]+=wave*Math.sqrt(1+pan);
  }
}
for(const [start,depth,level,count,side] of [
  [2.46,390,.68,8,-.38],[6.94,595,.44,4,.21],[9.55,312,.81,13,.42],
  [13.96,489,.57,7,-.3],[17.32,296,.75,14,-.51],[20.17,680,.36,5,.15],
  [25.44,410,.64,9,.37],[30.59,326,.71,10,.25],[33.73,561,.45,4,-.1],
  [37.8,395,.71,12,-.39],[43.37,462,.63,7,.47],[48.75,278,.79,15,-.34]
]){
  let at=start;
  for(let j=0;j<count;j++){
    const f=depth*(.73+rand()**1.75*1.48+.32*j/count);
    const v=level*(.2+.8*rand())*(.92-.28*j/count);
    const pan=side+.33*(rand()-.5);
    pocket(at,f,v,pan);
    pocket(at+.008+rand()*.021,f*(1.44+.87*rand()),v*.29,pan*.79);
    pocket(at+.046,f*.96,v*.065,-pan);
    at+=.015+.191*rand()**1.7;
  }
}
save(water,'bubbles','144k');
