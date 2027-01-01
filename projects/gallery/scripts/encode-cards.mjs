// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Small copies of the preview recordings for the gallery grid. The full
// recordings stay in media/previews for the compatibility player.
//   node projects/gallery/scripts/encode-cards.mjs          new or changed recordings
//   node projects/gallery/scripts/encode-cards.mjs --all    every recording
import {execFile} from 'node:child_process';
import {mkdir,readdir,rename,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {promisify} from 'node:util';
import {fingerprint,sourceOf} from './card-source.mjs';
const run=promisify(execFile);
const media=resolve(import.meta.dirname,'../public/media');
const from=media+'/previews/',to=media+'/cards/';
await mkdir(to,{recursive:true});
const clips=(await readdir(from)).filter(f=>f.endsWith('.mp4'));
for(const file of await readdir(to))if(!clips.includes(file)){
 console.log('No recording for',file,'- removed');
 await rm(to+file);
}
const queue=[];
for(const name of clips){
 const source=fingerprint(from+name);
 if(process.argv.includes('--all')||sourceOf(to+name)!==source)queue.push([name,source]);
}
console.log(queue.length,'of',clips.length,'recordings to encode');
async function worker(){
 for(let job;job=queue.shift();){
  const [name,source]=job,partial=to+'.'+name;
  // Cards are at most 430 CSS pixels wide. Frame rate and length stay the same.
  // The bitrate ceiling only binds on scenes full of fine particles.
  // Thirty seconds of spray or waving grass almost saturates that ceiling.
  const rate=['reefbreak.mp4','good-dog.mp4','paragliding.mp4','labyrinth.mp4','formicarium.mp4','dinosaur-museum.mp4'].includes(name)?1050:2600;
  await run('ffmpeg',['-nostdin','-v','error','-y','-i',from+name,'-an','-map_metadata','-1',
   '-vf','scale=720:480:flags=lanczos,format=yuv420p','-c:v','libx264','-preset','veryslow','-crf','28','-maxrate',rate+'k','-bufsize',2*rate+'k',
   '-profile:v','high','-metadata','comment='+source,'-movflags','+faststart',partial]);
  await rename(partial,to+name);
  console.log(name);
 }
}
await Promise.all([worker(),worker()]);
