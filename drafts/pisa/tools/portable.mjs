// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Adapted from Wonderworks / Skyline. The AO streams are already deflated.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {files as effects} from '../src/acoustics.ts'

const target=resolve(process.argv[2]??'dist/Galileo.html')
const read=p=>readFileSync(p,'utf8')
const assets=readdirSync('dist/assets')
assert.equal(assets.length,2,'A portable page needs a single JS module and a stylesheet')
const js=assets.find(f=>f.endsWith('.js')),css=assets.find(f=>f.endsWith('.css'))
const source=read('dist/index.html')
assert.ok(js&&css&&source.includes(js)&&source.includes(css))
const module=read('dist/assets/'+js)
assert.ok(!module.includes('pisaStudio'),'The development studio must not ship')
const stylesheet=read('dist/assets/'+css)
assert.ok(!/<\/style/i.test(stylesheet))
const safe=value=>value.replace(/<\/script/gi,()=>'<\\/script')
const notice=['SOURCE_NOTICE.md','docs/THIRD_PARTY.txt','LICENSE'].map(read).join('\n\n')
const items=readdirSync('public',{recursive:true,withFileTypes:true})
  .filter(entry=>entry.isFile()&&!entry.name.startsWith('.'))
  .map(entry=>entry.parentPath.replace(/^public\/?/,'')+'/'+entry.name)
  .map(path=>path.replace(/^\//,'')).sort()
assert.deepEqual(items.filter(p=>p.startsWith('sound/')),effects.map(id=>'sound/'+id+'.wav').sort())
for(const [folder,n] of [['items',8],['light',3],['surfaces',13],['music',4]]){
  assert.equal(items.filter(p=>p.startsWith(folder+'/')).length,n,folder)
}
assert.ok(items.includes('pisa.mp4'))
const payload=items.map(key=>{
  assert.match(key,/^[A-Za-z0-9_./-]+$/)
  const bytes=readFileSync('dist/'+key)
  assert.ok(bytes.length>32&&bytes.equals(readFileSync('public/'+key)),key)
  const text=bytes.toString('base64')
  assert.ok(Buffer.from(text,'base64').equals(bytes),key)
  return '<script type="application/octet-stream" id="pisa-file-'+key+'" data-size="'+bytes.length+'">'+text+'</script>'
})
const init=['<script type="text/plain" id="pisa-notices">',safe(notice),'</script>',
  ...payload,'<script type="module">',safe(module),'</script>'].join('\n')
const html=source.replace(/<script\b[^>]*\bsrc="\.\/assets\/[^"]+\.js"[^>]*><\/script>/,()=>'')
  .replace(/<link\b[^>]*\bhref="\.\/assets\/[^"]+\.css"[^>]*>/,()=>'<style>'+stylesheet+'</style>')
  .replace('</body>',()=>init+'\n</body>')
assert.ok(!html.includes('./assets/'+js)&&!html.includes('./assets/'+css))
assert.equal((html.match(/<script\b/gi)??[]).length,items.length+2)
mkdirSync(dirname(target),{recursive:true})
writeFileSync(target,html)
console.log('Galileo ·',items.length,'assets ·',Buffer.byteLength(html),'bytes')
console.log(createHash('sha256').update(html).digest('hex'),target)
