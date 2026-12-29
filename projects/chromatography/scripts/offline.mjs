// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Make the tested Vite output portable without requiring file:// module reads.
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {testSheets,clipFile} from '../src/testSheets.ts';
const root=resolve(import.meta.dirname,'..'),dist=join(root,'dist');
const read=p=>readFile(join(dist,p),'utf8');
const uri=async(p,mime)=>'data:'+mime+';base64,'+(await readFile(join(dist,p))).toString('base64');
let html=await read('index.html');
const js=html.match(/<script\b[^>]*\bsrc="(?:\.\/)?(assets\/[^"]+\.js)"[^>]*><\/script>/);
const css=html.match(/<link\b[^>]*\bhref="(?:\.\/)?(assets\/[^"]+\.css)"[^>]*>/);
assert.ok(js&&css,'Expected a single Vite entry with local styles');
const script=(await read(js[1])).replaceAll(/<\/script/gi,()=>'<\\/script');
const chips=await uri('inks.webp','image/webp');
const sheet=(await read(css[1])).replaceAll(/url\(["']?[^)"']*inks\.webp["']?\)/g,()=> 'url('+chips+')');
assert.ok(sheet.includes(chips),'Missing swatch atlas');
const notice=await readFile(join(root,'SOURCE_NOTICE.md'),'utf8');
const license=await readFile(join(root,'LICENSE'),'utf8');
const poster=await uri('poster.jpg','image/jpeg'),movie=await uri('preview.mp4','video/mp4');
html=html.replace(js[0],'').replace(css[0],()=>'<style>'+sheet+'</style>')
  .replace(/poster="(?:\.\/)?poster\.jpg"/,()=> 'poster="'+poster+'"')
  .replace(/src="(?:\.\/)?preview\.mp4"/,()=> 'src="'+movie+'"')
  .replace('</body>',()=>'<script type="text/plain" id="copyright">'+notice+'\n'+license+'</script>\n<script type="module">'+script+'</script>\n</body>');
assert.ok(html.includes(movie)&&html.includes(poster));
assert.ok(!/<(?:script|link) [^>]*(?:src|href)="\.\//.test(html));
// Inert text keeps the extra plates out of the module parser. Only the
// chosen file becomes an image or video. The studio film is already inline.
const files=new Set(['Test-strip.jpg',...testSheets.flatMap(s=>[s.file,clipFile(s)])]);
const records=[];
for(const name of await readdir(join(dist,'fonts'))){
  const fontFile='fonts/'+name;
  if(name.endsWith('.ttf'))records.push('<script type="text/plain" id="ink-file-'+name+'">'+await uri(fontFile,'font/ttf')+'</script>');
  if(name.endsWith('.txt'))records.push('<script type="text/plain" id="'+name+'">'+await read(fontFile)+'</script>');
}
for(const name of files){
  if(!name||name==='preview.mp4')continue;
  const type=name.endsWith('.mp4')?'video/mp4':name.endsWith('.webp')?'image/webp':'image/jpeg';
  const bytes=await readFile(join(root,'docs/plates',name));
  records.push('<script type="text/plain" id="ink-file-'+name+'">data:'+type+';base64,'+bytes.toString('base64')+'</script>');
}
html=html.replace('</body>',()=>records.join('\n')+'\n</body>');
const file=join(dist,'Chromatography.html');
await writeFile(file,html);
console.log(file,Buffer.byteLength(html),'bytes');
