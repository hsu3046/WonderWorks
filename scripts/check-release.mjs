// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(import.meta.dirname,'..');
const gallery=resolve(root,'projects/gallery');
const require=createRequire(gallery+'/package.json');
const {preview}=await import(require.resolve('vite'));
async function run(...args){
 const proc=spawn(process.execPath,args,{cwd:root,stdio:'inherit'});
 const [status]=await once(proc,'exit');
 if(status!==0)throw Error('Failed: '+args.join(' '));
}
await run('scripts/check-registry.mjs');
if(!process.argv.includes('--built')){
 await run('scripts/check.mjs');
 await run('scripts/build.mjs');
}
await run('scripts/check-site.mjs');
await run('scripts/check-previews.mjs');
const archive=gallery+'/dist/downloads/gallery-source.zip';
const names=execFileSync('unzip',['-Z1',archive],{encoding:'utf8',maxBuffer:16*1024*1024});
assert.doesNotMatch(names,/^wonderworks\/drafts\//m);
assert.match(names,/^wonderworks\/projects\/shared\/runtime\/stage.ts$/m);
const server=await preview({root:gallery,configFile:false,appType:'mpa',preview:{host:'127.0.0.1',port:0}});
try{
 const port=String(server.httpServer.address().port);
 for(const name of ['gallery','compat','work-ui','controls'])await run('scripts/check-'+name+'.mjs',port);
}finally{await server.close()}
