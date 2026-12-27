// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Export the draft alone. Never recurse through repository symlinks.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {copyFileSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,renameSync,rmSync,statSync} from 'node:fs'
import {resolve,dirname,join,extname} from 'node:path'

const target=resolve(process.argv[2]??'dist/Galileo-source.zip')
assert.equal(extname(target),'.zip')
mkdirSync(dirname(target),{recursive:true})
const scratch=mkdtempSync(join(dirname(target),'.pisa-source-'))
const project=join(scratch,'Galileo')
const archive=join(scratch,'source.zip')
const files=['LICENSE','SOURCE_NOTICE.md','README.md','index.html','package.json','package-lock.json','tsconfig.json','work.ts',
  'runtime/quality.ts','runtime/sound.ts']
const allowed=new Set(['.ts','.mjs','.html','.css','.glsl','.md','.txt','.webp','.jpg','.hdr','.wav','.mp3','.mp4','.bin'])
function collect(dir){
  for(const e of readdirSync(dir,{withFileTypes:true})){
    if(e.name.startsWith('.'))continue
    const p=join(dir,e.name)
    if(e.isDirectory())collect(p)
    else if(e.isFile()&&allowed.has(extname(p)))files.push(p)
    else throw Error('Unexpected source entry '+p)
  }
}
try{
  for(const dir of ['src','public','docs','tools','tests'])collect(dir)
  for(const key of files.sort()){
    const dest=join(project,key)
    mkdirSync(dirname(dest),{recursive:true})
    copyFileSync(key,dest)
    assert.ok(statSync(dest).isFile()&&statSync(dest).size>0&&readFileSync(dest).equals(readFileSync(key)),key)
  }
  execFileSync('zip',['-X','-q',archive,'-@'],{cwd:scratch,input:files.map(f=>'Galileo/'+f+'\n').join('')})
  execFileSync('unzip',['-tq',archive])
  const list=execFileSync('unzip',['-Z1',archive],{encoding:'utf8'}).trimEnd().split('\n')
  assert.deepEqual(list,files.map(f=>'Galileo/'+f))
  const sum=createHash('sha256').update(readFileSync(archive)).digest('hex')
  renameSync(archive,target)
  console.log(files.length,'files,',statSync(target).size,'bytes')
  console.log(sum,target)
}finally{
  rmSync(scratch,{recursive:true,force:true})
}
