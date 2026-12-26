// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Replay just the audio events of an existing take, using the same Wonderworks mixer.
// All I/O is local. The author's live sound switch and system volume stay untouched.
import {readFile,open} from 'node:fs/promises';
import {resolve} from 'node:path';
import {stripTypeScriptTypes} from 'node:module';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {chance} from '../runtime/sound.ts';
import {browser,monitor} from './camera.mjs';

export async function renderEffects(root,cut='walk'){
  const short=cut==='short',wildlife=cut==='wildlife',details=cut==='details';
  const file=n=>resolve(root,n);
  const states=JSON.parse(await readFile(file('ears.json'),'utf8'));
  const duration=states.length/30;
  assert.ok(duration>=3);
  const read=name=>readFile(resolve(import.meta.dirname,'..',name),'utf8');
  const runtime=stripTypeScriptTypes(await read('src/acoustics.ts'));
  const noel=stripTypeScriptTypes(await read('src/noel.ts'));
  const media=await Promise.all(['first-star','sleigh'].map(async name=>
    (await readFile(resolve(import.meta.dirname,'../public/audio/'+name+'.mp3'))).toString('base64')));
  const score=stripTypeScriptTypes(await read('src/sound.ts')).replace(/^import .*sound\.ts';/m,'');
  assert.ok(runtime.includes('function createMixer(')&&!score.includes('import '));
  const code=[
    'const Math=Object.create(globalThis.Math);let seed=151230;',
    'Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);',
    'const chance='+chance.toString()+';',runtime,score,noel,
  ].join('\n');
  const b=await browser();
  try{
    const page=await b.newPage(),errors=monitor(page);
    const frames=await page.evaluate(async({states,duration,code,media,short,wildlife,details})=>{
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      const {createMixer,compose,carol,chimes,ring}=await import(url);
      URL.revokeObjectURL(url);
      const rate=48000,context=new OfflineAudioContext(2,Math.round(duration*rate),rate);
      const master=context.createGain(),lid=context.createDynamicsCompressor();
      lid.threshold.value=-9;lid.knee.value=6;lid.ratio.value=14;lid.attack.value=.003;lid.release.value=.2;
      master.connect(lid).connect(context.destination);
      master.gain.value=0;master.gain.linearRampToValueAtTime(.81,.56);
      master.gain.setValueAtTime(.81,duration-1.76);
      master.gain.linearRampToValueAtTime(0,duration-.015);
      // The regular mixer reads currentTime to schedule envelopes. Supply exact video
      // timestamps instead of real time while queuing those same nodes in an offline graph.
      let clock=0;
      const timed=new Proxy(context,{get(target,prop){
        if(prop==='currentTime')return clock;
        const v=Reflect.get(target,prop,target);
        return typeof v==='function'?v.bind(target):v;
      }});
      const desk=createMixer(timed,master,2.36);
      const play=compose(desk.mixer),cue=chimes();
      const [music,bells]=await Promise.all(media.map(async data=>{
        const bytes=await (await fetch('data:audio/mpeg;base64,'+data)).arrayBuffer();
        return context.decodeAudioData(bytes);
      }));
      // The bells enter the short cut with the opening of the clearing.
      carol(timed,master,music,true,short?22.1:wildlife?65:details?29.5:0);
      ring(timed,master,desk.echo,bells,{offset:.043,rate:.92,length:1.5,gain:.37,pan:.15});
      desk.layers(1,.25);
      // Queuing all 2,800+ impacts before the first render quantum keeps thousands
      // of silent filters alive for minutes. Schedule up to two seconds ahead,
      // keeping one audio graph, continuous reverb tails and the same seeded noise.
      const batch=60;
      let rendered;
      for(let first=0;first<states.length;first+=batch){
        const end=Math.min(first+batch,states.length);
        for(let i=first;i<end;i++){
          clock=i/30;
          const now=states[i],before=states[Math.max(0,i-1)];
          play(now,before,i?1/30:0);
          const bell=wildlife?undefined:cue(now,before,clock);
          if(bell)ring(timed,master,desk.echo,bells,bell);
        }
        // Two seconds = exactly 750 quanta of 128 samples at 48 kHz.
        const next=end<states.length?context.suspend(end/30):null;
        if(!rendered)rendered=context.startRendering();else await context.resume();
        if(next)await next;
      }
      const result=await rendered;
      const left=result.getChannelData(0),right=result.getChannelData(1);
      window.chunk=(begin,end)=>{
        const signal=new Float32Array((end-begin)*2);
        for(let i=begin;i<end;i++){
          signal[2*(i-begin)]=left[i];signal[2*(i-begin)+1]=right[i];
        }
        const bytes=new Uint8Array(signal.buffer);
        let data='';
        for(let k=0;k<bytes.length;k+=16384)data+=String.fromCharCode(...bytes.subarray(k,k+16384));
        return btoa(data);
      };
      return result.length;
    },{states,duration,code,media,short,wildlife,details});
    const raw=await open(file('forest.f32'),'w');
    try{
      for(let k=0;k<frames;k+=96000){
        const end=Math.min(k+96000,frames);
        const data=Buffer.from(await page.evaluate((k,end)=>window.chunk(k,end),k,end),'base64');
        assert.equal(data.length,(end-k)*8);
        await raw.writeFile(data);
      }
    }finally{await raw.close()}
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
  const video=short?'The-World-Tree-2400x1600.mp4':cut+'.mp4';
  const title=details?'Solstice, a closer look':short?'First Star':wildlife?'Winter Wildlife':'A Walk in the Snow';
  const stem=details?'Solstice':short?'First-Star':wildlife?'Wildlife':'Walk';
  execFileSync('ffmpeg',['-v','error','-y','-i',file(video),'-f','f32le','-ar','48000','-ac','2','-i',file('forest.f32'),
    '-map','0:v:0','-map','1:a:0','-c:v','copy','-af','loudnorm=I=-19:TP=-2.5:LRA=13,aresample=48000',
    '-c:a','aac','-b:a','224k','-movflags','+faststart','-metadata','title=The World Tree · '+title,
    '-metadata','artist=AIB Inc.','-t',String(duration),file('The-World-Tree-'+stem+'.mp4')]);
  console.log('Carol and woodland mix',duration,'seconds. Footfalls',states.at(-1).footfalls);
}
if(import.meta.main)await renderEffects(resolve(process.argv[2]),
  process.argv.includes('--details')?'details':process.argv.includes('--short')?'short':
    process.argv.includes('--wildlife')?'wildlife':'walk');
