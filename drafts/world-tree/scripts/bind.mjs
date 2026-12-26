// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Bind a production build so a local file never needs a network connection or a server.
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const dist=resolve(import.meta.dirname,'../dist');
const file=name=>resolve(dist,name);
const text=name=>readFile(file(name),'utf8');
const uri=async(name,type)=>'data:'+type+';base64,'+(await readFile(file(name))).toString('base64');
let html=await text('index.html');
async function inline(pattern,render) {
  const matches=[...html.matchAll(pattern)];
  assert.equal(matches.length,1,'Expected a single local '+pattern);
  const [[tag,source]]=matches;
  const replacement=await render(source);
  html=html.replace(tag,()=>replacement);
}
await inline(/<link rel="stylesheet"[^>]*href="(\.\/assets\/[^"]+\.css)"[^>]*>/g,
  async path=>'<style>'+await text(path)+'</style>');
await inline(/<script type="module"[^>]*src="(\.\/assets\/[^"]+\.js)"[^>]*><\/script>/g,async path=>{
  const js=await text(path);
  assert.ok(!/<\/script/i.test(js),'Inline closing tag in JS');
  return '<script type="module">'+js+'</script>';
});
const resources=[];
for(const name of (await readdir(file('assets'))).filter(n=>n.endsWith('.webp')).sort()){
  if(!/^[a-z-]+\.webp$/.test(name))throw Error('Unexpected texture name');
  const encoded=await uri('assets/'+name,'image/webp');
  resources.push('<script type="application/octet-stream" id="map-'+name+'">'+encoded+'</script>');
}
assert.equal(resources.length,8,'Expected the complete texture set');
for(const species of ['owl','fox','hare','squirrel','stag'])for(const suffix of ['.bin','.webp','-n.webp']){
  const filename=species+suffix;
  const encoded=await uri('animals/'+filename,suffix==='.bin'?'application/octet-stream':'image/webp');
  resources.push('<script type="application/octet-stream" id="animal-'+filename+'">'+encoded+'</script>');
}
for(const name of ['first-star.mp3','sleigh.mp3']){
  const encoded=await uri('audio/'+name,'audio/mpeg');
  resources.push('<script type="application/octet-stream" id="audio-'+name+'">'+encoded+'</script>');
}
for(const name of ['../SOURCE_NOTICE.md','../LICENSE','THREE-LICENSE.txt']){
  const notice=(await text(name)).replaceAll('&','&amp;').replaceAll('<','&lt;');
  resources.push('<template data-notice="'+name.split('/').at(-1)+'">'+notice+'</template>');
}
html=html.replace('</body>',()=>resources.join('\n')+'\n</body>');
await inline(/poster="(\.\/world-tree\.jpg)"/g,
  async name=>'poster="'+await uri(name,'image/jpeg')+'"');
await inline(/src="(\.\/world-tree\.mp4)"/g,
  async name=>'src="'+await uri(name,'video/mp4')+'"');
assert.doesNotMatch(html,/<(?:link|script|source|video|img)\b[^>]{0,140}(?:src|href)="(?:https?:|\/|\.\/)/i);
const output=file('The-World-Tree.html');
await writeFile(output,html);
console.log('Portable HTML',output,Math.ceil(Buffer.byteLength(html)/1024)+' KiB');
