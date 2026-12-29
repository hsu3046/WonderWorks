// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {base,test} from './browser.mjs';
const url=process.env.INK_ARTIFACT?pathToFileURL(process.env.INK_ARTIFACT).href:base;
await test(async page=>{
  await page.setViewport({width:1280,height:800});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(url);
  const ready=()=>page.waitForSelector('body[data-ready] #scene:not([inert]) #phase[data-phase="dry"]');
  await page.waitForSelector('body[data-ready]');
  await page.click('[data-speed="12"]');
  await page.click('#clear');await ready();
  const fingerprint=()=>page.$eval('#art',canvas=>{
    const gl=canvas.getContext('webgl2'),pixels=new Uint8Array(canvas.width*canvas.height*4);
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let sum=0;
    for(let i=0;i<pixels.length;i+=47)sum=Math.imul(sum,31)+pixels[i]|0;
    return sum;
  });
  const blank=await fingerprint();
  await page.click('#lettering');
  const preview=()=>page.waitForSelector('#write-new:enabled',{timeout:8000});
  const samples=new Set();
  for(let i=0;i<4;i++){
    await page.click('[data-face="'+i+'"]');await preview();
    samples.add(await page.$eval('#proof',c=>c.toDataURL().length));
  }
  assert.equal(samples.size,4);
  await page.$eval('#words',input=>{
    input.value='한글 春の雨\nInk flow';input.dispatchEvent(new Event('input'));
  });
  await preview();await page.click('#proof');await page.click('#overprint');await ready();
  const written=await fingerprint();
  assert.notEqual(written,blank);
  await page.click('#undo');await ready();assert.equal(await fingerprint(),blank);
  await page.click('#redo');await ready();assert.equal(await fingerprint(),written);
  await page.click('#lettering');await preview();await page.click('#write-new');await ready();
  await page.click('#undo');await ready();assert.equal(await fingerprint(),written);
  console.log('OK · four handwriting previews, mixed scripts, overlay, fresh sheet, undo and replay');
});
