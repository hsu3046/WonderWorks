// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Verify the actual standalone bytes in a document with no network or base URL.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch} from './browser.mjs';

const file=resolve(process.argv[2]||'dist/Highline.html');
const html=await readFile(file,'utf8');
const issues=[];
const browser=await launch();
const timeout=120000;
async function load(webgl){
  const p=await browser.newPage();
  await p.setViewport({width:1280,height:720});
  p.on('request',r=>{if(!/^(data:|blob:)/.test(r.url()))issues.push(r.url().slice(0,120))});
  p.on('requestfailed',r=>issues.push(r.failure().errorText+' '+r.url().slice(0,80)));
  p.on('pageerror',e=>issues.push(e.message.slice(0,160)));
  p.on('console',msg=>{if(msg.type()==='error')issues.push(msg.text().slice(0,160))});
  await p.setOfflineMode(true);
  if(!webgl)await p.evaluate(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type==='webgl2'?null:get.call(this,type,...args);
    };
  });
  await p.setContent(html,{waitUntil:'load',timeout});
  await p.waitForFunction(()=>document.body.dataset.state!=='loading',{timeout});
  return p;
}
try{
  const p=await load(true);
  const state=()=>p.evaluate(()=>document.body.dataset.state);
  assert.equal(await state(),'ready');
  await p.click('#go');
  assert.equal(await state(),'playing');
  await p.click('#sound');
  assert.equal(await p.$eval('#sound',b=>b.getAttribute('aria-pressed')),'true');
  for(const [key,label] of [['Digit1','1인칭'],['KeyC','3인칭']]){
    await p.keyboard.press(key);
    assert.equal(await p.$eval('#views [aria-pressed=true]',s=>s.textContent),label);
  }
  await p.waitForFunction(()=>document.getElementById('hold').offsetHeight>0);
  await p.click('#hold');
  assert.equal(await state(),'paused');
  await p.close();
  const movie=await load(false);
  assert.equal(await movie.evaluate(()=>document.body.dataset.state),'unsupported');
  await movie.waitForFunction(()=>document.querySelector('video').currentTime>.2,{timeout});
  const clip=await movie.$eval('video',v=>[v.videoWidth,v.videoHeight,v.duration]);
  assert.deepEqual(clip,[1200,800,30]);
  await movie.close();
  assert.deepEqual(issues,[]);
  console.log('Offline document passed. Both cameras, start, audio toggle, pause, embedded film and zero external requests.',file);
}finally{await browser.close()}
