// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {projects,additions} from '../projects/gallery/src/catalog.ts';
import {tagsById,validateTags} from '../projects/gallery/src/tags.ts';

assert.deepEqual(Object.keys(tagsById),projects.filter(p=>!additions.includes(p)).sort((a,b)=>Number(a.number)-Number(b.number)).map(w=>w.id));
const ids=new Set(projects.map(p=>p.id)),variants=projects.flatMap(p=>p.variants);
for(const key of ['id','path','movie'])assert.equal(new Set(variants.map(v=>v[key])).size,variants.length,key);
const numbers=new Set();
for(const p of projects){
 assert.ok(!numbers.has(p.number),'Duplicate work number '+p.number);
 numbers.add(p.number);
 assert.ok(p.variants.length>0);
 if(p.requiresWebGPU)assert.deepEqual(p.tags.environment,['WebGPU'],p.id);
}
const drafts=new URL('../drafts/',import.meta.url);
let folders=[];
try{folders=await readdir(drafts,{withFileTypes:true})}catch(error){if(error.code!=='ENOENT')throw error}
let count=0;
for(const dir of folders.filter(d=>d.isDirectory())){
 const {default:entry}=await import(new URL(dir.name+'/work.ts',drafts));
 assert.equal(entry.state,'draft');
 assert.equal(dir.name,entry.id);
 assert.ok(!ids.has(entry.id),'Duplicate work ID '+entry.id);
 if(entry.number){
  assert.ok(!numbers.has(entry.number),'Duplicate work number '+entry.number);
  numbers.add(entry.number);
 }
 validateTags(entry.id,entry.tags);count++;
}
console.log(projects.length,'public works,',variants.length,'routes and',count,'private drafts verified');
