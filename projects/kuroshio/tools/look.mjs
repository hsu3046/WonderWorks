// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { findChrome, gpuArgs } from '../../../projects/golden-temple/tools/lib/chrome.mjs';
const req=createRequire(new URL('../../../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(req.resolve('puppeteer-core'));
export const out=resolve(import.meta.dirname,'../../../docs/validation/kuroshio');
await mkdir(out,{recursive:true});
export async function launch(){
  const browser=await puppeteer.launch({executablePath:findChrome(),headless:true,args:gpuArgs()});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  page.on('console',msg=>{if(['error','warning'].includes(msg.type())) {
    if(!msg.text().includes('ReadPixels'))console.log(msg.type(),msg.text());
    if(msg.type()==='error')errors.push(msg.text());
  }});
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
  return {browser,page,errors};
}
export const base=process.env.WORK_URL||'http://127.0.0.1:4238/';
if (process.argv[1]===import.meta.filename){
  const {browser,page,errors}=await launch();
  try {
    for(const shot of process.argv.slice(2)){
      const [name,t='0',view='0',w='1440',h='850',query='']=shot.split(':');
      await page.setViewport({width:+w,height:+h,deviceScaleFactor:1,isMobile:+w<600,hasTouch:+w<600});
      await page.goto(base+'?view='+view+'&t='+t+'&'+query,{waitUntil:'load'});
      await page.waitForSelector('#scene canvas:not([hidden])',{timeout:18000});
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      await page.screenshot({path:out+'/'+name+'.jpg',quality:95});
      console.log(name,await page.evaluate(()=>document.querySelector('canvas').dataset.stats));
    }
    if(errors.length) throw Error(JSON.stringify(errors));
  } finally { await browser.close(); }
}
