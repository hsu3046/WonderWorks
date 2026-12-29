// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Assemble a network-independent game from the production build.
import {mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {dirname,extname,resolve} from 'node:path'
import assert from 'node:assert/strict'
const dest=resolve(process.argv[2]??'Reefbreak.html')
const text=name=>readFileSync(name,'utf8')
const mime={
  '.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.ttf':'font/ttf',
  '.m4a':'audio/mp4','.mp4':'video/mp4','.bin':'application/octet-stream','.glb':'model/gltf-binary',
}
function data(name) {
  const type=mime[extname(name)]
  assert.ok(type,'Missing MIME for '+name)
  return 'data:'+type+';base64,'+readFileSync('dist/'+name).toString('base64')
}
const files={}
for(const file of readdirSync('public',{recursive:true,withFileTypes:true})){
  if(!file.isFile()||file.name.endsWith('.ttf')||file.name.startsWith('.'))continue
  const name=(file.parentPath+'/'+file.name).replaceAll('\\','/').replace(/^public\//,'')
  files[name]=data(name)
}
assert.ok(files['ride.mp4']&&files['athlete.bin']&&files['sounds/breaker.m4a']&&files['sounds/aloha.m4a'])
assert.ok(files['skin.webp']&&files['skin-normal.webp'])
let scripts=0,styles=0,fonts=0
let html=text('dist/index.html')
// The fallback video and poster also work with scripting disabled.
html=html.replace(/(src|poster)="(?:\.\/|\/)?(ride\.mp4|poster\.jpg)"/g,(_,attribute,file)=>{
  const bytes=files[file]
  assert.ok(bytes)
  delete files[file]
  return attribute+'="'+bytes+'"'
})
assert.ok(!files['ride.mp4']&&!files['poster.jpg'])
html=html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,(_,source)=>{
  styles++
  const css=text('dist/'+source).replace(/url\(["']?(?:\.\.\/|\.\/|\/)?([\w-]+\.ttf)["']?\)/g,(_,name)=>{
    fonts++
    return 'url('+data(name)+')'
  })
  return '<style>'+css+'</style>'
})
html=html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,(_,source)=>{
  scripts++
  const js=text('dist/'+source).replace(/<\/script/gi,()=>'<\\/script')
  return '<script type="application/json" id="assets">'+JSON.stringify(files)+'</script>\n<script type="module">'+js+'</script>'
})
assert.deepEqual([scripts,styles,fonts],[1,1,2])
const notices=['SOURCE_NOTICE.md','LICENSE',...readdirSync('licenses').sort().map(name=>'licenses/'+name)].map(text).join('\n\n')
assert.ok(!/<\/script/i.test(notices))
html=html.replace('</body>',()=>'<script type="text/plain" id="credits">'+notices+'</script>\n</body>')
mkdirSync(dirname(dest),{recursive:true})
writeFileSync(dest,html)
console.log(dest,Buffer.byteLength(html),'bytes ·',Object.keys(files).length+2,'assets and',fonts,'fonts')
