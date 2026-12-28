// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const path=resolve(process.argv[2]??'../../docs/validation/parallax');
mkdirSync(path,{recursive:true});
const data=readdirSync('public').sort().map(file=>{
  const mime=file.endsWith('.json')?'application/json':file.endsWith('.glb')?'model/gltf-binary':file.endsWith('.bin')?'application/octet-stream':file.endsWith('.jpg')?'image/jpeg':'image/'+file.split('.').pop();
  return '<script type="application/octet-stream" id="data-'+file+'" data-mime="'+mime+'">'+readFileSync('dist/'+file).toString('base64')+'</script>';
}).join('\n');
const notices=['SOURCE_NOTICE.md','THREE-LICENSE.txt','MESHOPT-LICENSE.txt','CELESTRAK-LICENSE.txt','LICENSE'].map(file=>readFileSync(file,'utf8')).join('\n');
const html=readFileSync('dist/index.html','utf8')
 .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/,(_,file)=>'<script type="module">'+readFileSync('dist/'+file,'utf8').replace(/<\/script/gi,'<\\/script')+'</script>')
 .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/,(_,file)=>'<style>'+readFileSync('dist/'+file,'utf8')+'</style>')
 .replace('</body>',()=>data+'<script type="text/plain" id="credits">'+notices+'</script></body>');
if(html.includes('crossorigin')&&html.includes('src="./assets/'))throw Error('Unresolved asset');
writeFileSync(resolve(path,'Parallax.html'),html);
