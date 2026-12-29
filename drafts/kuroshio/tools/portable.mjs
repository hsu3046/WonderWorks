// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Package the actual production build to run by double-clicking a local HTML file.
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve(import.meta.dirname,'..');
const output=resolve(root,'../../local-assets/kuroshio');
const read=(path,encoding='utf8')=>readFile(resolve(root,path),encoding);
const dist=(path,encoding)=>read('dist/'+path,encoding);
let html=await dist('index.html');
const moduleTag=/<script type="module"[^>]*src="([^"]+)"><\/script>/;
const styleTag=/<link rel="stylesheet"[^>]*href="([^"]+)">/;
const js=await dist(html.match(moduleTag)[1]);
const css=await dist(html.match(styleTag)[1]);
assert.equal(html.match(/<script type="module"/g)?.length,1);
const logo='./controls.svg#';
const symbols=(await dist('controls.svg'))
  .replace('<svg ', '<svg aria-hidden="true" style="display:none" ')
  .replaceAll(' id="',' id="ku-');
const poster='data:image/jpeg;base64,'+(await dist('poster.jpg',null)).toString('base64');
const types={'.mp4':'video/mp4','.m4a':'audio/mp4','.webp':'image/webp','.glb':'model/gltf-binary'};
const media=[];
for(const filename of (await readdir(resolve(root,'dist'),{recursive:true})).sort()){
  const type=types[extname(filename)];
  if(!type)continue;
  const bytes=await dist(filename,null);
  media.push(`<script type="application/octet-stream" id="asset:./${filename}" data-type="${type}">${bytes.toString('base64')}</script>`);
}
assert.equal(media.length,21);
const notices=['LICENSE','SOURCE_NOTICE.md',...(await readdir(resolve(root,'licenses'))).sort().map(f=>'licenses/'+f)];
const notes=(await Promise.all(notices.map(f=>read(f)))).join('\n\n');
const safe=text=>text.replace(/<\/script/gi,'<\\/script');
html=html.replaceAll(logo,'#ku-').replaceAll('./poster.jpg',poster)
  .replace(moduleTag,'')
  .replace(styleTag,()=>'<style>'+css.replaceAll('../poster.jpg',poster)+'</style>')
  .replace('</body>',()=>`${symbols}
    <script id="licenses" type="text/plain">${safe(notes)}</script>
    <div id="embedded" hidden>${media.join('\n')}</div>
    <script type="module">${safe(js.replaceAll(logo,'#ku-'))}</script>
  </body>`);
assert.ok(!html.includes(logo)&&!html.includes('../poster.jpg'));
await mkdir(output,{recursive:true});
const file=resolve(output,'Kuroshio.html');
await writeFile(file,html);
console.log(file,Buffer.byteLength(html),'bytes');
