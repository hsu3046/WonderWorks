// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Inspect only the first atoms in memory. Decode every frame, including the long take.
import {openSync,readSync,closeSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {detailDuration} from '../src/solstice.ts';
import {fullDuration} from '../src/cinema.ts';

const root=resolve(process.argv[2]||'public');
const run=(file,argv)=>execFileSync(file,argv,{encoding:'utf8',maxBuffer:4*1024*1024});
const probe=path=>JSON.parse(run('ffprobe',['-v','error','-of','json','-show_streams',path])).streams;
const films=[];
if(process.argv.includes('--details')){
  films.push(['The-World-Tree-Solstice.mp4',1920,1080,detailDuration,true]);
}else if(process.argv.includes('--wildlife')){
  films.push(['The-World-Tree-Wildlife.mp4',1920,1080,54,true]);
}else if(process.argv.includes('--walk')){
  films.push(['The-World-Tree-Walk.mp4',1920,1080,fullDuration,true]);
}else{
  const poster=probe(resolve(root,'world-tree.jpg'))[0];
  assert.deepEqual([poster.width,poster.height,poster.codec_name],[1200,800,'mjpeg']);
  films.push(['world-tree.mp4',1200,800,30,false]);
  if(process.argv.includes('--master')){
    films.push(['The-World-Tree-2400x1600.mp4',2400,1600,30,false]);
    films.push(['The-World-Tree-First-Star.mp4',2400,1600,30,true]);
  }
}
for(const [name,w,h,seconds,withSound] of films){
  const path=resolve(root,name);
  const streams=probe(path);
  assert.equal(streams.length,withSound?2:1,name);
  const [{width,height,pix_fmt,color_range,color_space,r_frame_rate,codec_name,duration,nb_frames}]=streams;
  assert.deepEqual([width,height,pix_fmt,color_range,color_space,r_frame_rate,codec_name,Number(duration),Number(nb_frames)],
    [w,h,'yuv420p','tv','bt709','30/1','h264',seconds,seconds*30]);
  if(withSound){
    const track=streams[1];
    assert.deepEqual([track.codec_name,track.sample_rate,track.channels,Number(track.duration)],
      ['aac','48000',2,seconds]);
    run('ffmpeg',['-v','error','-xerror','-i',path,'-map','0:a:0','-f','null','-']);
  }
  const fd=openSync(path,'r'),head=Buffer.alloc(1024*1024);
  try{readSync(fd,head)}finally{closeSync(fd)}
  assert.ok(head.indexOf('moov')>0&&head.indexOf('moov')<head.indexOf('mdat'),'fast start');
  const frames=run('ffmpeg',['-v','error','-xerror','-threads','4','-i',path,'-map','0:v:0','-f','framemd5','-'])
    .trim().split('\n').filter(s=>s&&!s.startsWith('#')).map(s=>s.split(',').at(-1).trim());
  assert.equal(frames.length,seconds*30);
  assert.equal(new Set(frames).size,seconds*30,'repeated decoded frames');
  console.log(name,width+' × '+height,seconds+'s · 30fps ·',frames.length,'distinct frames · H.264 · BT.709 ·',
    withSound?'AAC stereo 48kHz':'silent','· fast start');
}
