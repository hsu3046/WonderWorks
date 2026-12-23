// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Compare the recorded download totals with what each work really reads.
// node scripts/check-loading.mjs 4175 [--write] [id…]
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';
const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));
const [port='4175',...rest]=process.argv.slice(2);
const write=rest.includes('--write'),ids=rest.filter(arg=>arg!=='--write');
const site='http://127.0.0.1:'+Number(port);
const file=new URL('../projects/gallery/src/loads.json',import.meta.url);
const recorded=JSON.parse(await readFile(file,'utf8'));
// Below this a spinner is gone before a percentage can be read.
const heavy=5e6;
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu','--mute-audio']});
const measured={},issues=[];
async function measure(variant){
  const context=await browser.createBrowserContext(),page=await context.newPage();
  try{
    await page.setViewport({width:1200,height:800});
    // Runs inside the cathedral's iframe as well, where its loader lives.
    await page.evaluateOnNewDocument(()=>{
      performance.setResourceTimingBufferSize(4000);
      const files=()=>performance.getEntriesByType('resource').filter(entry=>{
        const {pathname}=new URL(entry.name);
        return pathname.startsWith('/experiments/')&&!pathname.startsWith('/experiments/shared/');
      });
      let last=null;
      const timer=setInterval(()=>{
        const node=document.querySelector('[data-ww-loading]');
        if(node&&!node.hidden&&!node.matches('.hidden,.done,.leaving')){
          last={bytes:files().reduce((sum,entry)=>sum+entry.decodedBodySize,0),
            largest:Math.max(0,...files().map(entry=>entry.decodedBodySize)),
            poster:getComputedStyle(node).backgroundImage.includes('/media/')};
        }else if(last){clearInterval(timer);window.wwLoad=last;}
      },20);
    });
    await page.goto(site+variant.path,{waitUntil:'domcontentloaded'});
    const deadline=Date.now()+60000;
    while(Date.now()<deadline){
      for(const frame of page.frames()){
        const result=await frame.evaluate(()=>window.wwLoad).catch(()=>null);
        if(result)return result;
      }
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    return null;
  }finally{await context.close()}
}
try{
  for(const variant of projects.flatMap(project=>project.variants)){
    if(ids.length&&!ids.includes(variant.id))continue;
    const result=await measure(variant);
    // Some works open at once, or are ready before the first look at the page.
    if(!result){console.log(variant.id,'no loading screen');if(recorded[variant.id])issues.push(variant.id+' never finished loading');continue}
    if(!result.poster)issues.push(variant.id+' has no poster behind its loading screen');
    // One large bundle arrives all at once, so a bar would jump from nothing to full.
    const bar=result.bytes>=heavy&&result.largest<result.bytes*.8;
    console.log(variant.id.padEnd(16),(result.bytes/1e6).toFixed(1).padStart(6)+' MB',bar?'bar':'spinner');
    if(bar)measured[variant.id]=Math.round(result.bytes/1e5)*1e5;
    if(write)continue;
    if(bar!==variant.id in recorded)issues.push(`${variant.id} should show a ${bar?'bar':'spinner'}`);
    else if(bar&&Math.abs(recorded[variant.id]-result.bytes)>result.bytes*.05)issues.push(`${variant.id} reads ${result.bytes} bytes, ${recorded[variant.id]} recorded`);
  }
}finally{await browser.close()}
if(write){
  const next=ids.length?{...recorded,...measured}:measured;
  await writeFile(file,JSON.stringify(Object.fromEntries(Object.entries(next).sort()),null,2)+'\n');
}
assert.deepEqual(issues,[]);
