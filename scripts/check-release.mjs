// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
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
await run('scripts/credits.mjs');
if(!process.argv.includes('--built')){
 await run('scripts/check.mjs');
 await run('scripts/build.mjs');
}
await run('scripts/check-site.mjs');
await run('scripts/check-previews.mjs');
assert.ok(!existsSync(gallery+'/dist/downloads'),'Source archives must stay out of the gallery');
const server=await preview({root:gallery,configFile:resolve(gallery,'vite.config.ts'),appType:'mpa',preview:{host:'127.0.0.1',port:0}});
try{
 const port=String(server.httpServer.address().port);
 for(const name of ['gallery','workshop','compat','loading','drafts','work-ui','session','controls'])await run('scripts/check-'+name+'.mjs',port);
}finally{await server.close()}
