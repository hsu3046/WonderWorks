// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The long take and the binocular study. Keep the ear samples beside each film for a
// reproducible mix, without coupling video timing to the performance of the host GPU.
import {browser,monitor} from './camera.mjs';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {fullDuration} from '../src/cinema.ts';
import {detailCuts,detailDuration} from '../src/solstice.ts';
import {renderEffects} from './render-effects.mjs';

const [base,folder]=process.argv.slice(2);
const wildlife=process.argv.includes('--wildlife'),details=process.argv.includes('--details');
assert.ok(!wildlife||!details,'Select just one film');
const cut=details?'details':wildlife?'wildlife':'walk';
// Six seconds at each of the nine live viewpoints, starting just before
// the landing, the turn of the head or the next shift in weight.
const moments=[.57,7.13,12.1,17.2,34.52,46.77,56.12,68.9,95.92];
if(!base||!folder)throw Error('Usage: node scripts/record-walk.mjs URL NEW_DIRECTORY [--wildlife | --details]');
const url=new URL(base);
assert.ok(['localhost','127.0.0.1'].includes(url.hostname));
url.search='?still';
const root=resolve(folder),file=name=>resolve(root,name),fps=30,frames=(details?detailDuration:wildlife?moments.length*6:fullDuration)*fps;
await mkdir(root);
const b=await browser();
let video;
try{
  const page=await b.newPage(),errors=monitor(page);
  await page.setViewport({width:1920,height:1080,deviceScaleFactor:1});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.draw||document.body.dataset.mode==='recording',{timeout:50000});
  const spec=await page.evaluate(()=>[window.fullDuration,window.stats?.birds,window.stats?.animals]);
  assert.deepEqual(spec,[fullDuration,31,14]);
  video=spawn('ffmpeg',['-n','-v','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
    '-an','-vf','scale=iw:ih:in_color_matrix=bt601:out_color_matrix=bt709:in_range=pc:out_range=tv,format=yuv420p',
    '-c:v','libx264','-preset','fast','-threads','4','-crf','16','-maxrate','22000k','-bufsize','44000k','-g','60',
    '-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-x264-params','colorprim=bt709:transfer=bt709:colormatrix=bt709','-movflags','+faststart','-frames:v',String(frames),file(cut+'.mp4')],
    {stdio:['pipe','ignore','inherit']});
  const began=Date.now(),closed=once(video,'close'),ears=[];
  for(let i=0;i<frames;i++){
    const k=Math.floor(i/(6*fps));
    const time=wildlife?moments[k]+i/fps-6*k:i/fps;
    const {data,audio}=await page.evaluate(({t,place})=>{
      const w=document.querySelector('#world');
      const frame=window.draw(t,place);
      if(w.hidden||w.width!==1920||w.height!==1080||frame.triangles<28000||frame.points<49900||frame.calls<18||w.getContext('webgl2').getError()!==0)throw Error('Missing full frame');
      return {data:w.toDataURL('image/jpeg',.979).split(',')[1],audio:window.listen(t)};
    },{t:time,place:details?-4:wildlife?3000+k:-2});
    if(wildlife)audio.footfalls=0;
    if(details&&time>=detailCuts[2])audio.footfalls=ears[ears.length-1].footfalls;
    ears.push(audio);
    const picture=Buffer.from(data,'base64');
    if(i%(details?90:wildlife?180:150)===0||i===frames-1)await writeFile(file('check-'+String(i).padStart(4,'0')+'.jpg'),picture);
    if(!video.stdin.write(picture))await once(video.stdin,'drain');
    if((i+1)%150===0)console.log(i+1,'/',frames,Math.round((Date.now()-began)/1000)+'s');
  }
  video.stdin.end();assert.equal((await closed)[0],0);
  await writeFile(file('ears.json'),JSON.stringify(ears));
  assert.deepEqual(errors,[]);
}finally{
  if(video?.exitCode===null)video.kill('SIGTERM');
  await b.close();
}
await renderEffects(root,cut);
