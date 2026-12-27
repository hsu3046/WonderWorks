// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Inline the existing production build. All three-dimensional assets and both WASM
// modules, plus the optional fallback, stay available when opened from a local disk.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('..',import.meta.url));
const dist=join(root,'dist');
const read=file=>readFileSync(resolve(dist,file),'utf8');
let html=read('index.html');
const script=html.match(/<script type="module"[^>]* src="(\.\/assets\/[\w.-]+\.js)"><\/script>/);
const css=html.match(/<link rel="stylesheet"[^>]* href="(\.\/assets\/[\w.-]+\.css)">/);
if(!script||!css)throw Error('Expected one production script and one stylesheet');
const js=read(script[1]).replace(/<\/script/gi,()=>'<\\/script');
const style=read(css[1]).replace(/<\/style/gi,()=>'<\\/style');
html=html.replace(script[0],()=>'<script type="module">\n'+js+'\n</script>')
  .replace(css[0],()=>'<style>\n'+style+'\n</style>');
const sounds=readdirSync(join(dist,'sounds')).filter(name=>/\.(mp3|m4a)$/.test(name));
for(const [file,type] of Object.entries({
  'friends.glb':'model/gltf-binary','aisle.webp':'image/webp',
  'poster.jpg':'image/jpeg','play.mp4':'video/mp4',
  ...Object.fromEntries(sounds.map(name=>['sounds/'+name,name.endsWith('.mp3')?'audio/mpeg':'audio/mp4'])),
})){
  const key='./'+file;
  const parts=html.split(key);
  if(parts.length!==2)throw Error('Expected a single asset path '+key+' but found '+(parts.length-1));
  const uri='data:'+type+';base64,'+readFileSync(join(dist,file)).toString('base64');
  html=parts.join(uri);
}
if(html.includes('./sounds/'))throw Error('Missing inline audio');
if(/<(?:script|link)\b[^>]{0,240}\b(?:src|href)="(?!data:)/i.test(html))throw Error('A page dependency is not inline');
const legal=['SOURCE_NOTICE.md','LICENSE','licenses/three.txt','licenses/meshoptimizer.txt','licenses/rapier.txt']
  .map(file=>readFileSync(join(root,file),'utf8')).join('\n\n');
if(/<\/script/i.test(legal))throw Error('Unexpected markup in notices');
html=html.replace('</body>',()=>'<script type="text/plain" id="licenses">\n'+legal+'\n</script>\n</body>');
const output=process.argv[2]?resolve(process.argv[2]):join(dist,'Plush-Parlor.html');
writeFileSync(output,html);
console.log(output,Buffer.byteLength(html),'bytes');
