// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Use a separate in-memory bundle so the export code never reaches the exhibit.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {build} from 'vite';
import {launch,out} from './look.mjs';

const root=resolve(import.meta.dirname,'..');
const folder=resolve(root,'../../local-assets/kuroshio');
await mkdir(folder,{recursive:true});
const bundle=await build({root,configFile:false,logLevel:'error',build:{
  write:false,lib:{formats:['iife'],name:'KuroshioModel',entry:resolve(root,'tools/specimen.ts')}
}});
const chunk=[bundle].flat()[0].output.find(c=>c.type==='chunk'&&c.isEntry);
const decode=uri=>Buffer.from(uri.slice(uri.indexOf(',')+1),'base64');
const {page,browser,errors}=await launch();
try{
  await page.setContent('<!doctype html><title>Kuroshio · Model verification</title>');
  await page.addScriptTag({content:chunk.code});
  const {binary,preview,tail,vertices,triangles}=await page.evaluate(()=>window.KuroshioModel.specimen());
  const bytes=decode(binary);
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const info=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  assert.equal(info.skins[0].joints.length,31);
  assert.equal(info.animations[0].name,'Cruise');
  assert.equal(info.images[0].mimeType,'image/png');
  assert.ok(Math.max(...tail.map(v=>v[2]))-Math.min(...tail.map(v=>v[2]))>1);
  assert.deepEqual(errors,[]);
  for(const [i,img] of preview.entries())await writeFile(out+'/whale-'+i+'.jpg',decode(img));
  const file=resolve(folder,'Kuroshio-whale-shark.glb');
  await writeFile(file,bytes);
  console.log({file,bytes:bytes.length,vertices,triangles,tail});
}finally{await browser.close()}
