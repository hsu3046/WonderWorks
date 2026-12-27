// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Keep the deliverable independent of other Wonderworks projects.
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,cpSync,rmSync,mkdtempSync,renameSync,lstatSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import assert from 'node:assert/strict'
const name='Gacha-Yokocho'
const output=resolve(process.argv[2]??name+'-source.zip')
const stage=mkdtempSync(join(tmpdir(),'vote.aib.gacha.'))
const target=join(stage,name),archive=output+'.'+process.pid+'.tmp.zip'
try{
 mkdirSync(dirname(output),{recursive:true});mkdirSync(target)
 for(const entry of ['src','docs','public','tools','tests','index.html','README.md','LICENSE','SOURCE_NOTICE.md','package.json','package-lock.json','work.ts','tsconfig.json']){
   cpSync(entry,join(target,entry),{recursive:true,filter:p=>!p.includes('.DS_Store')&&!p.includes('__pycache__')})
 }
 mkdirSync(join(target,'runtime'))
 for(const entry of ['draft.ts','quality.ts','sound.ts','walk-keys.ts'])cpSync('runtime/'+entry,join(target,'runtime',entry))
 const clock=existsSync('tools/film-clock.mjs')?'tools/film-clock.mjs':'../../scripts/film-clock.mjs'
 cpSync(clock,join(target,'tools','film-clock.mjs'))
 for(const name of ['Cabinet.blend','Tabby.blend']){
   const master=existsSync('blender/'+name)?'blender/'+name:'../../local-assets/gacha-yokocho/'+name
   if(existsSync(master))cpSync(master,join(target,'blender',name))
 }
 const items=readdirSync(target,{recursive:true})
 for(const item of items){
   assert(!lstatSync(join(target,item)).isSymbolicLink())
   assert(!/(^|\/)(\.env|node_modules|dist|\.git|research)/.test(item))
 }
 execFileSync('zip',['-q','-X','-r',archive,name],{cwd:stage,env:{...process.env,COPYFILE_DISABLE:'1'}})
 execFileSync('unzip',['-tq',archive])
 renameSync(archive,output)
 console.log(items.length,'entries ·',output)
}finally{
 rmSync(stage,{recursive:true,force:true})
 rmSync(archive,{force:true})
}
