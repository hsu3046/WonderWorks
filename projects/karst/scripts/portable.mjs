// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Run after a production build. Use inert data blocks so opening the file
// doesn't immediately decode the movie, the recordings or the large meshes.
import {readFileSync, readdirSync, writeFileSync, mkdirSync} from 'node:fs';
import {dirname, extname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const work = fileURLToPath(new URL('../',import.meta.url));
const output = resolve(process.argv[2] ?? 'Where-Water-Sleeps.html');
const read = path => readFileSync(resolve(work,path));
const built = path => read('dist/'+path);
const mime = {
  '.glb':'model/gltf-binary', '.webp':'image/webp', '.jpg':'image/jpeg', '.m4a':'audio/mp4',
  '.json':'application/json', '.bin':'application/octet-stream', '.mp4':'video/mp4', '.woff2':'font/woff2',
};
const data = path => 'data:'+mime[extname(path)]+';base64,'+built(path).toString('base64');
let html=built('index.html').toString();
const js=/\<script type="module" crossorigin src="([^"]+)"><\/script>/;
const css=/\<link rel="stylesheet" crossorigin href="([^"]+)">/;
const code=built(html.match(js)[1]).toString();
const style=built(html.match(css)[1]).toString();
if (/\bimport\s*\(/.test(code)) throw Error('Use the production build without dynamic imports');
html=html.replace(js,()=>'<script type="module">'+code.replace(/<\/script/gi,'<\\/script')+'</script>')
         .replace(css,()=>'<style>'+style.replace('../karst/gowun.woff2',()=>data('karst/gowun.woff2'))+'</style>')
         .replace(/\.\/karst\/cover(-portrait)?\.jpg/g, path=>data(path.slice(2)));
const files=[];
for(const folder of ['karst','sounds']){
  for(const name of readdirSync(resolve(work,'dist',folder)).sort()){
    const file=folder+'/'+name;
    if(!mime[extname(name)] || /\.(woff2|jpg)$/.test(name))continue;
    files.push('<script type="application/octet-stream" id="pack-'+file+'" data-type="'+mime[extname(name)]+'">'+
      built(file).toString('base64')+'</script>');
  }
}
// SOURCE_NOTICE.md is already compiled into the downloadable field notes.
for(const file of ['LICENSE','public/karst/software.txt','public/karst/OFL-GowunBatang.txt']){
  files.push('<script type="text/plain" id="notice-'+file+'">\n'+read(file).toString()+'\n</script>');
}
html=html.replace('</body>',()=>files.join('\n')+'\n</body>');
mkdirSync(dirname(output),{recursive:true});
writeFileSync(output,html);
console.log(output, (Buffer.byteLength(html)/1048576).toFixed(2)+' MiB');
