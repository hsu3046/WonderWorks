// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {access,symlink} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {additions} from '../projects/gallery/src/catalog.ts';
export const root=fileURLToPath(new URL('../',import.meta.url));
export const builds=['fish','chroma','harbor','foliage','pond','lightning','crawler','skyglider','foil','bloom','prism','dearly','cassette','golden-temple','origami','november','watershed','canopy','afterglow','christmas',...additions.map(p=>p.id),'gallery'];
await access(`${root}projects/fish/node_modules/three/package.json`);
for(const name of [...builds,'shared'].filter(name=>name!=='fish'&&name!=='bloom'&&name!=='golden-temple')){
 const destination=`${root}projects/${name}/node_modules`;
 try{await access(destination);}catch{await symlink('../fish/node_modules',destination,'dir');}
}

for(const {id} of additions.filter(p=>!p.standalone)){
 const destination=root+'projects/'+id+'/runtime';
 try{await access(destination)}catch(error){
  if(error.code!=='ENOENT')throw error;
  await symlink('../shared/runtime',destination,'dir');
 }
}
