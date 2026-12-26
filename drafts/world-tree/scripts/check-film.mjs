// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve(process.argv[2]||'public');
const run=(file,argv)=>execFileSync(file,argv,{encoding:'utf8',maxBuffer:4*1024*1024});
const probe=path=>JSON.parse(run('ffprobe',['-v','error','-of','json','-show_streams',path])).streams;
const poster=probe(resolve(root,'world-tree.jpg'))[0];
assert.deepEqual([poster.width,poster.height,poster.codec_name],[1200,800,'mjpeg']);
const films=[['world-tree.mp4',1200]];
if(process.argv.includes('--master'))films.push(['The-World-Tree-2400x1600.mp4',2400]);
for(const [name,w] of films){
  const path=resolve(root,name);
  const streams=probe(path);
  assert.equal(streams.length,1,name);
  const [{width,height,pix_fmt,color_range,color_space,r_frame_rate,codec_name,duration,nb_frames}]=streams;
  assert.deepEqual([width,height,pix_fmt,color_range,color_space,r_frame_rate,codec_name,Number(duration),Number(nb_frames)],
    [w,w*2/3,'yuv420p','tv','bt709','30/1','h264',30,900]);
  const head=readFileSync(path);
  assert.ok(head.indexOf('moov')>0&&head.indexOf('moov')<head.indexOf('mdat'),'fast start');
  const frames=run('ffmpeg',['-v','error','-xerror','-i',path,'-f','framemd5','-']).trim().split('\n')
    .filter(s=>s&&!s.startsWith('#')).map(s=>s.split(',').at(-1).trim());
  assert.equal(frames.length,900);
  assert.equal(new Set(frames).size,900,'repeated decoded frames');
  console.log(name,width+' × '+height,'30s · 30fps · 900 distinct frames · H.264 · BT.709 · silent · fast start');
}
