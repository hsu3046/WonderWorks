// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Single-file copy for opening in a browser without a local server or runtime CDN.
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {deflateSync,inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'

import {delivery} from './paths.mjs'
const target=resolve(process.argv[2]??resolve(delivery,'Skyline.html'))
const files=readdirSync('dist/assets')
assert.equal(files.length,2,'Expected one self-contained module and one stylesheet.')
const read=path=>readFileSync(path,'utf8')
const safeScript=txt=>txt.replace(/<\/script/gi,()=>'<\\/script')
const archive=Object.create(null)
const attach=key=>{
  const file=readFileSync('dist/'+key)
  assert.ok(file.length>16,key)
  assert.ok(/^[a-zA-Z0-9_.\/-]+$/.test(key))
  const binary=/\.(glb|bin)$/.test(key)
  const payload=binary?deflateSync(file,{level:9}):file
  const base64=payload.toString('base64')
  const decoded=Buffer.from(base64,'base64')
  assert.ok((binary?inflateSync(decoded):decoded).equals(file),key)
  archive[key]='<script type="application/octet-stream" id="skyline-file-'+key+'" data-size="'+file.length+'">'+base64+'</script>'
}
for(const [dir,ext,count] of [['models','.glb',15],['plates','.png',20]]){
  const items=readdirSync('dist/'+dir).filter(f=>f.endsWith(ext)).sort()
  assert.equal(items.length,count)
  for(const f of items)attach(dir+'/'+f)
}
for(const file of Object.keys(JSON.parse(read('tools/surfaces.json'))))attach('surfaces/'+file)
for(const file of Object.keys(JSON.parse(read('tools/night.json')).data))attach('night/'+file)
attach('distance.bin')
attach('sand.jpg')
attach('skyline.mp4')
let html=read('dist/index.html')
const js=files.find(s=>s.endsWith('.js')),css=files.find(s=>s.endsWith('.css'))
assert.ok(js&&css&&html.includes(js)&&html.includes(css))
const module=read('dist/assets/'+js)
const style=read('dist/assets/'+css)
const header=['SOURCE_NOTICE.md','docs/THIRD_PARTY.txt','LICENSE'].map(read).join('\n\n')
const init=[
  '<script type="text/plain" id="skyline-notices">',safeScript(header),'</script>',
  ...Object.values(archive),
  '<script type="module">',safeScript(module),'</script>'
].join('\n')
// Use a callback so literal $ symbols in the JS are never treated as replacement patterns.
html=html.replace(/<script\b[^>]*\bsrc="\.\/assets\/[^"]+\.js"[^>]*><\/script>/,()=>'')
  .replace(/<link\b[^>]*\bhref="\.\/assets\/[^"]+\.css"[^>]*>/,()=>'<style>'+style+'</style>')
  .replace('</body>',()=>init+'\n</body>')
assert.ok(!html.includes('./assets/'+js)&&!html.includes('./assets/'+css))
assert.equal((html.match(/<script\b/gi)??[]).length,2+Object.keys(archive).length)
mkdirSync(dirname(target),{recursive:true})
writeFileSync(target,html)
console.log('Skyline ·',Object.keys(archive).length,'files ·',Buffer.byteLength(html),'bytes')
console.log(createHash('sha256').update(html).digest('hex'),target)

