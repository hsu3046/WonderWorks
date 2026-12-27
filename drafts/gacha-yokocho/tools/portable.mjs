// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFileSync,readdirSync,mkdirSync,writeFileSync,renameSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

const output=resolve(process.argv[2]??'Gacha-Yokocho.html')
const text=file=>readFileSync(file,'utf8')
const files=readdirSync('dist/assets')
const js=files.find(x=>x.endsWith('.js')),css=files.find(x=>x.endsWith('.css'))
assert(files.length===2&&js&&css,'The offline package expects one module and one stylesheet')
const scriptSafe=source=>source.replace(/<\/script/gi,()=>'<\\/script')
const module=scriptSafe(text('dist/assets/'+js))
const sheet=text('dist/assets/'+css)
const embedded=[]
const add=(file,mime)=>{
  const bytes=readFileSync('dist/'+file)
  assert(bytes.length>200)
  const data='data:'+mime+';base64,'+bytes.toString('base64')
  assert(Buffer.from(data.split(',')[1],'base64').equals(bytes))
  return data
}
const assets={
  'cabinet.glb':'model/gltf-binary','tabby.glb':'model/gltf-binary','photos.webp':'image/webp','posters.webp':'image/webp',
  'mural.webp':'image/webp','seasons.webp':'image/webp',
  'komugido.webp':'image/webp','arcade.webp':'image/webp','glass.webp':'image/webp',
  'sen-en.webp':'image/webp','mizunara.webp':'image/webp',
  'face-light.png':'image/png','aisle-light.png':'image/png',
  'sounds/gear.m4a':'audio/mp4','sounds/lid.m4a':'audio/mp4','sounds/coin.m4a':'audio/mp4','sounds/change.m4a':'audio/mp4',
  'sounds/yokocho.m4a':'audio/mp4'
}
for(const [file,mime] of Object.entries(assets)){
  embedded.push('<script type="application/octet-stream" id="ww-'+file+'">'+add(file,mime)+'</script>')
}
const video=add('walk.mp4','video/mp4')
const notice=['SOURCE_NOTICE.md','docs/THREE-LICENSE.txt','docs/MESHOPT-LICENSE.txt','LICENSE'].map(text).join('\n\n')
embedded.push('<script type="text/plain" id="credits">'+scriptSafe(notice)+'</script>')
embedded.push('<script type="module">'+module+'</script>')
const html=text('dist/index.html')
  .replace(/<script\b[^>]*\bsrc="\.\/assets\/[^"]+\.js"[^>]*><\/script>/,()=>'')
  .replace(/<link\b[^>]*\bhref="\.\/assets\/[^"]+\.css"[^>]*>/,()=>'<style>'+sheet+'</style>')
  .replace('src="./walk.mp4"',()=>'src="'+video+'"')
  .replace('</body>',()=>embedded.join('\n')+'\n</body>')
assert(!html.includes('./assets/'+js)&&!html.includes('./assets/'+css)&&!html.includes('src="./walk.mp4"'))
assert(html.includes('src="data:video/mp4;base64,'))
assert.equal((html.match(/id="ww-/g)??[]).length,Object.keys(assets).length)
assert.equal((html.match(/<script type="module">/g)??[]).length,1)
mkdirSync(dirname(output),{recursive:true})
const draft=output+'.'+process.pid+'.tmp'
writeFileSync(draft,html,{flag:'wx'})
assert.equal(text(draft),html)
renameSync(draft,output)
console.log('Gacha Yokocho ·',Buffer.byteLength(html),'bytes ·',createHash('sha256').update(html).digest('hex'),output)
