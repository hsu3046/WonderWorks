// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {copyFileSync, cpSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {modelInput} from './model-inputs.mjs'
const dest=resolve(process.argv[2]??'.')
mkdirSync(dest,{recursive:true})
const temporary=mkdtempSync(resolve(dest,'.reefbreak-source-'))
const dir=resolve(temporary,'Reefbreak')
mkdirSync(dir)
try{
 const required=['src','tests','tools','public','licenses','docs','.gitignore','README.md','LICENSE','SOURCE_NOTICE.md','index.html','package.json','package-lock.json','tsconfig.json','work.ts']
 for(const entry of required)cpSync(entry,resolve(dir,entry),{recursive:true,filter:file=>!file.endsWith('.DS_Store')})
 mkdirSync(resolve(dir,'runtime'))
 for(const name of ['sound.ts','quality.ts'])copyFileSync('runtime/'+name,resolve(dir,'runtime',name))
 const model=process.argv[3]||'authoring'
 mkdirSync(resolve(dir,'authoring'))
 const raw=['base.obj','rig.game_engine.json','weights.game_engine.json','african-male-young.target.gz','asian-male-young.target.gz','caucasian-male-young.target.gz','universal-male-young-maxmuscle-averageweight.target.gz']
 for(const file of raw)writeFileSync(resolve(dir,'authoring',file),modelInput(model,file))
 for(const entry of readdirSync(dir,{recursive:true})){
   assert.ok(!lstatSync(resolve(dir,entry)).isSymbolicLink(),entry)
   assert.ok(!/(^|\/)(node_modules|\.env|\.git|dist)(\/|$)/.test(entry),entry)
 }
 const zip=resolve(dest,'Reefbreak-source.zip')
 execFileSync('zip',['-X','-q','-r','source.zip','Reefbreak'],{cwd:temporary,env:{...process.env,COPYFILE_DISABLE:'1'}})
 execFileSync('unzip',['-tq','source.zip'],{cwd:temporary})
 renameSync(resolve(temporary,'source.zip'),zip)
 console.log(zip)
}finally{rmSync(temporary,{recursive:true,force:true})}
