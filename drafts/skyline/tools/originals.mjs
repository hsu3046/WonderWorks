// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Optional authoring step. Only read public CC BY sources from the Objaverse archive.
// The separate Tripo file is already included and is never requested by this tool.
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {rawModels} from './paths.mjs'

const records=JSON.parse(readFileSync('tools/models.json','utf8'))
const args=process.argv.slice(2)
const ids=args.filter(v=>v!=='--fetch')
if(ids.some(id=>!records.some(m=>m.id===id)))throw Error('Choose an id listed in tools/models.json')
const download=args.includes('--fetch')
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const selected=records.filter(m=>!ids.length||ids.includes(m.id))
let ok=0
for(const m of selected){
  try{
    const url=new URL(m.source)
    if(m.license!=='CC BY 4.0'||url.origin!=='https://huggingface.co'||
      !url.pathname.startsWith('/datasets/allenai/objaverse/resolve/main/glbs/')||
      !url.pathname.endsWith('/'+m.uid+'.glb')||!/^[a-f0-9]{6}$/.test(m.code))throw Error('Unexpected record')
    const path=resolve(rawModels,m.code+'.glb')
    const cached=existsSync(path)
    if(!cached&&!download)throw Error('Original not found. Use --fetch to download the public source.')
    let bytes
    if(cached)bytes=readFileSync(path)
    else{
      const response=await fetch(url,{signal:AbortSignal.timeout(90000)})
      if(!response.ok)throw Error('Public source returned HTTP '+response.status)
      bytes=Buffer.from(await response.arrayBuffer())
    }
    if(digest(bytes)!==m.sha256)throw Error('Checksum mismatch. No files changed for this model.')
    if(!cached){
      mkdirSync(rawModels,{recursive:true})
      writeFileSync(path,bytes,{flag:'wx'})
    }
    console.log(m.id,bytes.length,'bytes',cached?'verified':'saved')
    ok++
  }catch(error){
    console.error(m.id,error.message)
    process.exitCode=1
  }
}
console.log('Verified',ok,'of',selected.length,'public originals')
