// SPDX-License-Identifier: GPL-3.0-only
// Make an offline edition from the same output as the hosted build.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, statSync } from 'node:fs'
import { dirname, extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const target=resolve(process.argv[2]??'dist/Minos.html')
const read=(name)=>readFileSync(resolve(root,name),'utf8')
const types={'.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml',
  '.jpg':'image/jpeg','.wav':'audio/wav','.m4a':'audio/mp4','.mp4':'video/mp4'}
function encode(name) {
  const type=types[extname(name)]
  if(!type) throw Error('Missing type for '+name)
  const from=name==='labyrinth.mp4' && process.argv[3]?resolve(process.argv[3]):resolve(root,'dist',name)
  return 'data:'+type+';base64,'+readFileSync(from,'base64')
}
const notices=['SOURCE_NOTICE.md','LICENSES/Three-MIT.txt','LICENSES/Noto-OFL.txt','LICENSE'].map(read).join('\n\n')
const escapeScript=s=>s.replace(/<\/script/gi,'<\\/script')
const names=['labyrinth.mp4']
for(const group of ['stone','sound']) {
  for(const name of readdirSync(resolve(root,'dist',group)).sort()) names.push(group+'/'+name)
}
// Map names to inert elements. The browser reads the recording's base64
// only if WebGL is unavailable. No service worker, server or network needed.
const data=names.map(name=>'<script type="application/octet-stream" data-minos="'+name+'">'+encode(name)+'</script>').join('\n')
const init=`{
  const files=Object.create(null)
  for (const el of document.querySelectorAll('script[data-minos]')) {
    Object.defineProperty(files,el.dataset.minos,{get:()=>el.textContent})
  }
  globalThis.minosFiles=files
}`
let found=false
let html=read('dist/index.html')
  .replace(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/g,(_,name)=>{
    const css=read('dist/'+name).replace(/url\(['"]?\.\.\/(fonts\/[^)'"]+)['"]?\)/g,(_,file)=>'url('+encode(file)+')')
    return '<style>'+css+'</style>'
  })
  .replace(/(href|poster|src)="\.\/(icons\/[^"]+|poster\.jpg)"/g,(_,attr,name)=>attr+'="'+encode(name)+'"')
  .replace(/<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/,(_,name)=>{
    found=true
    return '<script type="module">\n'+init+'\n'+escapeScript(read('dist/'+name))+'\n</script>'
  })
if(!found || /(?:src|href|poster)="\.\//.test(html)) throw Error('Incomplete export')
html=html.replace('</body>',()=>data+'\n<script type="text/plain" id="licenses">'+escapeScript(notices)+'</script>\n</body>')
mkdirSync(dirname(target),{recursive:true})
writeFileSync(target,html)
console.log(target,statSync(target).size,'bytes')
