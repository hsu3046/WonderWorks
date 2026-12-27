// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Render the same Web Audio graph and the same 120 Hz physics replay as shoot.mjs.
// This runs in a separate headless page. No test hooks enter the playable build.
import { openPage,serve } from './browser.mjs';
import { filmLength,tour,walk } from './plan.mjs';
import { writeFileSync,readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { resolve,join } from 'node:path';
import assert from 'node:assert/strict';

const out=resolve(process.argv[2]??'tour.wav');
const take=process.argv[3]??'tour';
assert.ok(['tour','walk','arcade'].includes(take));
const side=take==='walk',arcade=take==='arcade';
const frames=side?900:arcade?60*40:filmLength,rate=48000,lead=.4;
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
const files=readdirSync(join(dist,'sounds')).filter(f=>/\.(mp3|m4a)$/.test(f));
const server=await serve(dist);
const p=await openPage(server.url+'?manual&preview',{width:side?1536:1200,height:side?960:800,limit:150});
try{
  await p.waitFor('!!window.game?.loop&&document.body.dataset.wwMode==="live"');
  await p.evaluate(async (frames,rate,lead,seed,arcade)=>{
    document.getElementById('game').style.gridTemplateRows='100dvh 0';
    const {view,loop}=game;
    view.resize();loop.redraw();
    // Keep the camera and every input. No pixels are needed for this pass.
    view.renderer.render=(_scene,camera)=>camera.updateMatrixWorld();
    const ctx=new OfflineAudioContext(2,Math.round(rate*(lead+frames/60)),rate);
    window.clock=0;
    window.desk=ctx;
    window.parts=[];
    window.cues=[];
    window.AudioContext=class {constructor(){return ctx;}};
    // The mixer schedules against these two clocks. Advance them with the film.
    Object.defineProperties(ctx,{
      currentTime:{get:()=>window.clock},
      state:{get:()=>'running'},
      resume:{value:async()=>{}},
    });
    performance.now=()=>1000*window.clock;
    // Fixed dice only for the captured take. Live playback shuffles the neighbours.
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const tags=new WeakMap(),get=window.fetch,decode=ctx.decodeAudioData.bind(ctx);
    window.fetch=async url=>{
      const response=await get(url);
      const read=response.arrayBuffer.bind(response);
      response.arrayBuffer=async()=>{
        const data=await read();tags.set(data,url.split('/').at(-1));return data;
      };
      return response;
    };
    ctx.decodeAudioData=async bytes=>{
      const tag=tags.get(bytes),audio=await decode(bytes);
      tags.set(audio,tag);parts.push(tag);return audio;
    };
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(tags.has(this.buffer))cues.push([+((args[0]??clock)-lead).toFixed(3),tags.get(this.buffer)]);
      return start.apply(this,args);
    };
    if(arcade)for(const channel of ['music','cabinet']){
      const input=document.getElementById(channel+'-volume');
      input.value='0';input.dispatchEvent(new Event('input'));
    }
    document.getElementById('sound').click();
    await Promise.resolve();loop.redraw();
  },frames,rate,lead,Number(process.argv[4]??51),arcade);
  await p.waitFor('parts.length==='+files.length,14);
  assert.deepEqual(await p.evaluate('parts.slice().sort()'),files.sort());
  const info=await p.evaluate(async (events,count,lead)=>{
    const {loop,machine:m}=game;
    const plan=Array.from({length:count},()=>[]);
    for(const [frame,action,down] of events)plan[frame].push([action,down]);
    const wins=[];
    for(let i=0;i<count;i++){
      window.clock=lead+i/60;
      for(const [axis,down] of plan[i]){
        const key=axis==='right'?'ArrowRight':axis==='back'?'ArrowUp':axis;
        dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key,code:key}));
      }
      loop.advance(1/60);
      if(wins.length<m.wins.length)wins.push([+(i/60).toFixed(3),m.wins.at(-1).kind]);
    }
    window.rendered=await desk.startRendering();
    return {plays:m.plays,wins,cues,channels:rendered.numberOfChannels,length:rendered.length};
  },arcade?[]:side?walk:tour,frames,lead);
  assert.equal(info.plays,arcade?0:side?1:3);
  assert.deepEqual(info.wins.map(w=>w[1]),arcade?[]:side?['cat']:['cat','penguin']);
  if(arcade)assert.equal(new Set(info.cues.map(c=>c[1]).filter(name=>name.endsWith('.mp3'))).size,13);
  assert.equal(info.channels,2);
  assert.equal(info.length,Math.round(rate*(lead+frames/60)));
  assert.deepEqual(p.problems,[]);
  // Pull PCM in small pieces so a long replay doesn't need a single large CDP message.
  const chunks=[];
  for(let t=0;t<frames/60;t+=3){
    const data=await p.evaluate((start,rate)=>{
      const l=rendered.getChannelData(0),r=rendered.getChannelData(1);
      const pcm=new Float32Array(Math.min(3*rate,l.length-start)*2);
      for(let i=0;i<pcm.length/2;i++){pcm[2*i]=l[start+i];pcm[2*i+1]=r[start+i];}
      const bytes=new Uint8Array(pcm.buffer);let raw='';
      for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
      return btoa(raw);
    },Math.round((t+lead)*rate),rate);
    chunks.push(Buffer.from(data,'base64'));
  }
  const pcm=Buffer.concat(chunks);
  assert.equal(pcm.length,frames/60*rate*8);
  const fade='afade=t=in:d=0.015,afade=t=out:st='+(frames/60-.36)+':d=0.36';
  execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar',String(rate),'-ac','2','-i','-','-af',fade,'-c:a','pcm_s16le',out],{input:pcm});
  writeFileSync(out+'.json',JSON.stringify(info,null,2)+'\n');
  console.log(info);
}finally{p.close();server.close();}
