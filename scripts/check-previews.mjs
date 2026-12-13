// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {projects} from '../projects/gallery/src/catalog.ts';

const dir=resolve(import.meta.dirname,'../projects/gallery/public/media/previews');
const variants=projects.flatMap(p=>p.variants);
const clips=[...variants.map(v=>v.movie),...projects.flatMap(p=>p.highlight?[p.highlight]:[])];
const files=clips.map(path=>path.split('/').pop());
const formats=new Map([
  ['fruit-jelly.mp4',[6,60]],
  ['bubble-day.mp4',[9,60]],
  ['harbor-hq.mp4',[15,60]],
  ['lock-in-youth.mp4',[20,60]],
  ['pond-dream-light-v2.mp4',[22,30]],
  ['koenji.mp4',[20,30]],
  ['skyglider.mp4',[19,30]],
  ['quarantine.mp4',[9,30]],
  ['tension.mp4',[15,30]],
  ['cd-collection.mp4',[15,30]],
  ['membrane.mp4',[12,30]],
  ['foliage-winter-hq.mp4',[10,30]],
  ['lightning-hq.mp4',[12,30]],
  ['prism.mp4',[18,30]],
  ['bloom.mp4',[18,30]],
]);
assert.deepEqual(readdirSync(dir).filter(f=>f.endsWith('.mp4')).sort(),files.toSorted());
let size=0;
for(const name of files){
  const file=resolve(dir,name);
  const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams',file]));
  assert.equal(streams.length,1,name);
  const {codec_name,width,height,pix_fmt,avg_frame_rate,nb_frames,duration}=streams[0];
  // FFprobe names full-range JPEG input yuvj420p and limited-range yuv420p.
  assert.match(pix_fmt,/^yuvj?420p$/,name);
  const [seconds,fps]=formats.get(name)??[30,30];
  assert.deepEqual([codec_name,width,height,avg_frame_rate,+nb_frames,+duration],
    ['h264',1200,800,fps+'/1',fps*seconds,seconds],name);
  const data=readFileSync(file);
  const moov=data.indexOf('moov');
  assert.ok(moov>0&&moov<data.indexOf('mdat'),name+' must support fast start');
  size+=data.length;
}
console.log(projects.length,'works,',files.length,'silent previews,',(size/1048576).toFixed(1),'MiB');
