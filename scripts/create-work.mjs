// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {access,copyFile,mkdir,readFile,symlink,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {projects} from '../projects/gallery/src/catalog.ts';
import {escapeHTML} from '../projects/gallery/src/render.ts';
const [id,title]=process.argv.slice(2);
if(!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id||'')||!title?.trim())throw Error('Usage: npm run work:new -- slug "Work title"');
const root=resolve(import.meta.dirname,'..'),dir=resolve(root,'drafts',id);
const file=name=>resolve(dir,name);
const fish=resolve(root,'projects/fish');
await access(fish+'/node_modules/three/package.json');
if(projects.some(p=>p.id===id||p.variants.some(v=>v.id===id)))throw Error('ID already in use');
try{await access(resolve(root,'projects',id));throw Error('Project exists')}catch(err){if(err.code!=='ENOENT')throw err}
await mkdir(resolve(root,'drafts'),{recursive:true});
await mkdir(dir); // exclusive, never replace a concurrent draft
const pkg=JSON.parse(await readFile(fish+'/package.json','utf8'));
const lock=JSON.parse(await readFile(fish+'/package-lock.json','utf8'));
pkg.name=lock.name=lock.packages[''].name='vote.aib.wonderworks-'+id;
pkg.scripts={dev:'vite --host 127.0.0.1',build:'tsc --noEmit && vite build --base=./',check:'tsc --noEmit'};
const metadata={
  id,title,state:'draft',subtitle:'',description:'',year:String(new Date().getFullYear()),color:'#ff9868',
  tags:{theme:['Light','Motion'],experience:['Observe','Interact'],technology:['Three.js'],environment:['WebGL 2']},
  specs:[['View','Drag or use arrow keys to look around'],['Time','Space to pause · Adjust speed · Reset']],
  attribution:null,license:'GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote',
};
const json=x=>JSON.stringify(x,null,2)+'\n';
await Promise.all([
  writeFile(file('package.json'),json(pkg)),writeFile(file('package-lock.json'),json(lock)),
  writeFile(file('work.ts'),'// SPDX-License-Identifier: GPL-3.0-only\nexport default '+json(metadata).trimEnd()+' as const;\n'),
  writeFile(file('index.html'),'<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>'+escapeHTML(title)+'</title></head>\n<body style="margin:0;background:#10151b;color:white"><main id="scene">Loading…</main><script type="module" src="/src/main.ts"></script></body></html>\n'),
  writeFile(file('SOURCE_NOTICE.md'),'# '+title+'\n\n© 2026 AIB Inc. (https://www.aib.vote) · GNU GPL v3\n'),
  copyFile(fish+'/tsconfig.json',file('tsconfig.json')),copyFile(root+'/LICENSE',file('LICENSE')),
  symlink('../../projects/fish/node_modules',file('node_modules'),'dir'),
  symlink('../../projects/shared/runtime',file('runtime'),'dir'),
  mkdir(file('src')),
]);
await copyFile(resolve(root,'scripts/templates/main.ts'),file('src/main.ts'));
console.log('Draft created. Run npm run dev --prefix drafts/'+id);
