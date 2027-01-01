// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Fold Vite's module, style and assets into one offline file. Running
// through Vite here preserves exactly the same code and shader sources.
import {build} from 'vite';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';

const root=resolve(import.meta.dirname,'..');
const output=resolve(process.argv[2]??resolve(root,'dist/Highline.html'));
const result=await build({
  root,base:'./',publicDir:false,
  build:{write:false,assetsInlineLimit:100000000,chunkSizeWarningLimit:60000},
});
const files=(Array.isArray(result)?result:[result]).flatMap(group=>group.output);
const code=files.find(f=>f.type==='chunk')?.code;
const css=files.find(f=>f.fileName.endsWith('.css'))?.source;
let html=files.find(f=>f.fileName==='index.html')?.source;
if(files.length!==3||!html||!code||!css)throw Error('Unexpected output '+files.map(f=>f.fileName));
const notices=await Promise.all(['SOURCE_NOTICE.md','LICENSE'].map(f=>readFile(resolve(root,f),'utf8')));
const movie=await readFile(resolve(root,'public/preview.mp4')).catch(error=>{
  if(error.code!=='ENOENT'||!process.argv.includes('--skip-film'))throw error;
});
html=html.replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+css+'</style>')
  .replace(/<script type="module"[^>]*><\/script>/,'')
  .replace('</body>',()=>'<script type="module">'+code.replace(/<\/script/gi,'<\\/script')+'</script>\n</body>')
  .replace('<meta charset="utf-8">',()=>'<meta charset="utf-8">\n<!--\n'+notices.join('\n').replaceAll('-->','-- >')+'\n-->');
if(movie)html=html.replace('<video ',()=>'<video data-url="data:video/mp4;base64,'+movie.toString('base64')+'" ');
if(html.includes('src="./assets/')||html.includes('href="./assets/')||!html.includes('type="module">'))throw Error('Incomplete offline bundle');
await mkdir(dirname(output),{recursive:true});
await writeFile(output,html);
console.log(output,(Buffer.byteLength(html)/1048576).toFixed(1)+' MiB');
