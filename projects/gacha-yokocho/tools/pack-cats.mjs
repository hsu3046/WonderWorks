// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {build} from 'vite'
import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import assert from 'node:assert/strict'
const result=await build({configFile:false,logLevel:'error',publicDir:false,build:{
  // Application mode minifies the module and omits library region comments
  // with paths to the build machine's dependency tree.
  write:false,target:'es2022',minify:true,rolldownOptions:{
    input:resolve('tools/cats.ts'),output:{format:'es',codeSplitting:false}
  }
}})
const scripts=[result].flat().flatMap(part=>part.output).filter(entry=>entry.type==='chunk')
assert.equal(scripts.length,1)
const output=resolve(process.argv[2]??'Nekobin.html'),draft=output+'.'+process.pid+'.tmp'
const safe=v=>v.replace(/<\/script/gi,()=>'<\\/script')
const text=name=>readFileSync(name,'utf8')
const art=readFileSync('public/tabby.glb').toString('base64')
const credits=['SOURCE_NOTICE.md','docs/THREE-LICENSE.txt','docs/MESHOPT-LICENSE.txt','LICENSE'].map(text).join('\n\n')
const page=text('tools/cats.html').replace('<script type="module" src="./cats.ts"></script>',()=>
  '<script type="text/plain" id="credits">'+safe(credits)+'</script>\n'+
  '<script type="application/octet-stream" id="ww-tabby.glb">data:model/gltf-binary;base64,'+art+'</script>\n'+
  '<script type="module">'+safe(scripts[0].code)+'</script>')
assert(page.includes('id="ww-tabby.glb"')&&!page.includes('src="./cats.ts"'))
mkdirSync(dirname(output),{recursive:true});writeFileSync(draft,page,{flag:'wx'})
assert.equal(text(draft),page)
renameSync(draft,output)
console.log('Nekobin ·',Buffer.byteLength(page),'bytes ·',output)
