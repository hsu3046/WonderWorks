// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {existsSync} from 'node:fs';
import {readdir,access,readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {zipFiles} from './zip.mjs';
import {additions} from '../projects/gallery/src/catalog.ts';
import {novemberStudies} from '../projects/gallery/src/november.ts';
const root=resolve(import.meta.dirname,'..'),downloads=resolve(root,'projects/gallery/public/downloads');
const excluded=new Set(['node_modules','dist','.git','.vercel','.Codex','.codex','.DS_Store','Untitled.blend','local-assets','generated_images','out','shots','ref','assets_audio','.claude']);
export async function collect(directory){const files=[];for(const item of await readdir(directory,{withFileTypes:true})){if(excluded.has(item.name)||item.name.endsWith('.blend1')||item.name.startsWith('.env')&&item.name!=='.env.example')continue;const path=resolve(directory,item.name),rel=relative(root,path);if(['drafts','assets','docs/references','docs/reference','docs/validation','projects/gallery/public/experiments','projects/gallery/public/downloads'].some(prefix=>rel===prefix||rel.startsWith(prefix+'/')))continue;if(item.isDirectory())files.push(...await collect(path));else if(item.isFile())files.push(path);}return files.sort();}
// Standalone ZIPs have no sibling projects directory. Inline the shared range
// rules at their import site, keeping every other byte of the stylesheet intact.
const rangeImport = "@import '../../shared/ranges.css';";
const ranges = await readFile(resolve(root,'projects/shared/ranges.css'),'utf8');
async function standalone(entries) {
 for (const entry of entries) {
  if (!entry.name.endsWith('/style.css')) continue;
  const source = await readFile(entry.path, 'utf8');
  if (source.includes(rangeImport)) entry.data = Buffer.from(source.replace(rangeImport, () => ranges));
 }
 return entries;
}
for(const [folder,name] of [['shabon','bubble-day'],['fish','ocean-shoal'],['jelly','fruit-jelly'],['chroma','chroma-motion'],['harbor','tidelight-harbor'],['foliage','through-the-seasons'],['pond','stillwater'],['lightning','fulgur'],['crawler','webcrawler'],['skyglider','skyglider'],['foil','foil-studio'],['bloom','bloom-studio'],['prism','prism-studio'],['dearly','dearly-post'],['cassette','cassette'],['golden-temple','golden-temple'],['origami','origami'],['afterglow','afterglow'],
 ...['watershed','canopy','christmas','kyoto','gyeongbokgung',...additions.map(work=>work.id)].map(id=>[id,id])]){
 const directory=resolve(root,'projects',folder),files=(await collect(directory)).map(path=>({path,name:`${name}/${relative(directory,path)}`}));
 if(additions.some(work=>work.id===folder&&!work.standalone)){
  const shared=resolve(root,'projects/shared/runtime');
  for(const path of await collect(shared))files.push({path,name:name+'/runtime/'+relative(shared,path)});
 }
 for(const extra of ['LICENSE','SOURCE_NOTICE.md','projects/gallery/CREDITS.md'])files.push({path:resolve(root,extra),name:`${name}/${folder==='golden-temple'&&extra==='LICENSE'?'LICENSE-AIB':extra==='SOURCE_NOTICE.md'&&existsSync(resolve(directory,extra))?'COLLECTION_NOTICE.md':extra.split('/').at(-1)}`});
 const docs=resolve(root,'docs',folder==='fish'?'fish':folder);try{await access(docs);for(const path of await collect(docs))files.push({path,name:`${name}/docs/${relative(docs,path)}`});}catch(error){if(error.code!=='ENOENT')throw error;}
 if(folder==='lock-in-youth')files.push({path:resolve(root,'docs/LOCK-IN-YOUTH.md'),name:name+'/docs/LOCK-IN-YOUTH.md'});
 if(folder==='gyeongbokgung')files.push({path:resolve(docs,'REFERENCE.md'),name:name+'/REFERENCE.md'});
 // Only one license entry when the project already includes its own copy.
 const unique=new Map(files.map(item=>[item.name,item]));await zipFiles(resolve(downloads,`${name}-source.zip`),await standalone([...unique.values()]));
}
// Each November download can be built alone using the same multipage Vite config.
const november = resolve(root, 'projects/november');
// The December station film also uses the November studio.
for (const study of [...novemberStudies, { id: 'koenji' }]) {
 // Retain each independently published runtime and its own build instructions.
 const folders = [study.id];
 if (!existsSync(resolve(november,study.id,'package.json'))) folders.push('shared');
 if (study.id === 'pendulum') folders.push('public/pendulum-runtime');
 const files = ['LICENSE', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.mjs', 'README.md'].map(name => resolve(november, name));
 for (const folder of folders) files.push(...await collect(resolve(november, folder)));
 await zipFiles(resolve(downloads, study.id + '-source.zip'), await standalone(files.map(path => ({
   path, name: study.id + '/' + relative(november, path)
 }))));
}
await zipFiles(resolve(downloads,'gallery-source.zip'),(await collect(root)).map(path=>({path,name:`wonderworks/${relative(root,path)}`})));
console.log('Generated standalone source archives and the full Wonderworks source archive.');
