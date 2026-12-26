// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Draft equivalent of the gallery recorder. The draft has no public variant entry.
// Captures the real renderer at fixed times and never promotes an unreviewed movie.
import {browser,monitor} from './camera.mjs';
import {renderEffects} from './render-effects.mjs';
import {once} from 'node:events';
import {spawn,execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const [base,folder]=process.argv.slice(2);
if(!base||!folder)throw Error('Usage: node scripts/record.mjs URL NEW_DIRECTORY');
const url=new URL(base);
assert.ok(['127.0.0.1','localhost'].includes(url.hostname));
url.search='?still';
const root=resolve(folder);
await mkdir(root);
const file=name=>resolve(root,name);
const master=file('The-World-Tree-2400x1600.mp4');
const preview=file('world-tree.mp4');
const output=(path,scale,crf,limit,buffer)=>[
  '-an','-vf',scale+':in_color_matrix=bt601:in_range=pc:out_range=tv,format=yuv420p','-c:v','libx264','-preset','fast','-crf',crf,
  '-threads','4','-maxrate',limit,'-bufsize',buffer,'-g','60','-movflags','+faststart',
  '-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
  '-x264-params','colorprim=bt709:transfer=bt709:colormatrix=bt709','-metadata','title=The World Tree','-metadata','artist=AIB Inc.','-frames:v','900',path,
];
const ears=[],b=await browser();
let video;
try{
  const page=await b.newPage(),errors=monitor(page);
  await page.setViewport({width:2400,height:1600,deviceScaleFactor:1});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.draw||document.body.dataset.mode==='recording',{timeout:45000});
  const stats=await page.evaluate(()=>window.stats);
  assert.ok(stats?.boughs>200&&stats?.spirits===17&&stats?.birds>=28&&stats?.animals>=14&&stats?.flakes>30000,'Real renderer required');
  await writeFile(file('capture.json'),JSON.stringify(stats,null,2)+'\n');
  console.log(stats);
  const capture=async(i,poster=false)=>{
    const {jpeg,audio}=await page.evaluate(({i,poster})=>{
      const w=document.querySelector('#world');
      if(w.hidden||w.width!==2400||w.height!==1600)throw Error('Wrong frame surface');
      // Ring the middle of the crown once the viewer has seen the moonlit silhouette.
      const frame=poster?window.draw(26.42,1840):window.draw(i/30,-1,i===321?321/30:-20);
      if(frame.triangles<28000||frame.points<49900||frame.calls<18||w.getContext('webgl2').getError()!==0)throw Error('No 3D geometry');
      return {jpeg:w.toDataURL('image/jpeg',.977).split(',')[1],audio:poster?null:window.listen(i/30,true)};
    },{i,poster});
    if(audio)ears.push(audio);
    return Buffer.from(jpeg,'base64');
  };
  await writeFile(file('cover.jpg'),await capture(0,true));
  video=spawn('ffmpeg',['-n','-v','error','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0',
    ...output(master,'scale=iw:ih:out_color_matrix=bt709','16','32000k','64000k'),
    ...output(preview,'scale=1200:800:flags=lanczos:out_color_matrix=bt709','19','5900k','9800k')],
    {stdio:['pipe','ignore','inherit']});
  const closed=once(video,'close');
  const started=Date.now();
  for(let i=0;i<900;i++){
    const pic=await capture(i);
    if(!video.stdin.write(pic))await once(video.stdin,'drain');
    if(i%90===89)console.log(i+1,'/ 900',Math.round((Date.now()-started)/1000)+'s');
  }
  video.stdin.end();
  assert.equal((await closed)[0],0,'ffmpeg failed');
  assert.deepEqual(errors,[]);
}finally{
  if(video?.exitCode===null)video.kill('SIGTERM');
  await b.close();
}
execFileSync('ffmpeg',['-v','error','-n','-i',file('cover.jpg'),'-vf','scale=1200:800:flags=lanczos','-frames:v','1','-q:v','2',file('world-tree.jpg')]);
for(const path of [master,preview]){
  const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',path]));
  assert.equal(streams.length,1);
  const {codec_name,pix_fmt,width,height,nb_frames,duration,r_frame_rate}=streams[0];
  const w=path===master?2400:1200;
  assert.deepEqual([codec_name,pix_fmt,width,height,Number(nb_frames),Number(duration),r_frame_rate],['h264','yuv420p',w,w*2/3,900,30,'30/1']);
  console.log('OK',path);
}
await writeFile(file('ears.json'),JSON.stringify(ears));
await renderEffects(root,'short');
