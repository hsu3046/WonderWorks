// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Regenerate selected loading stills at native resolution, outside the site build.
// node projects/gallery/scripts/encode-loading.mjs [variant-id ...]
import {execFileSync} from 'node:child_process';
import {access,mkdir,readFile,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {projects} from '../src/catalog.ts';

const root=fileURLToPath(new URL('../../',import.meta.url));
const scenes=JSON.parse(await readFile(new URL('../src/loading-scenes.json',import.meta.url),'utf8'));
const output=resolve(root,'gallery/public/media/loading');
const variants=new Map(projects.flatMap(p=>p.variants.map(v=>[v.id,v])));
await mkdir(output,{recursive:true});
const ids=process.argv.slice(2);
for(const id of ids.length?ids:variants.keys()){
  const scene=scenes[id],variant=variants.get(id);
  if(!scene||!variant)throw Error('Missing loading scene or variant: '+id);
  const target=resolve(output,id+'.webp');
  // UI-free captures from a running work are already final WebPs.
  if(scene.capture){await access(target);continue}
  const source=resolve(root,scene.source??'gallery/public'+variant.movie);
  const seek=scene.time===undefined?[]:['-ss',String(scene.time)];
  const partial=resolve(output,'.'+id+'.webp');
  execFileSync('ffmpeg',['-v','error','-nostdin','-y',...seek,'-i',source,
    '-map','0:v:0','-frames:v','1','-c:v','libwebp','-quality','80','-compression_level','5',partial]);
  await rename(partial,target);
  console.log(id);
}
