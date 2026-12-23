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
      const files=()=>{
        // No loading screen waits for lazy pictures, so whether they beat it is chance.
        const lazy=new Set([...document.querySelectorAll('img[loading=lazy]')].map(image=>image.src));
        return performance.getEntriesByType('resource').filter(({name})=>{
          const {pathname}=new URL(name);
          return pathname.startsWith('/experiments/')&&!pathname.startsWith('/experiments/shared/')&&!lazy.has(name);
        });
      };
      const look=()=>{
        const node=document.querySelector('[data-ww-loading]');
        if(node&&!node.hidden&&!node.matches('.hidden,.done,.leaving')){
          window.wwSeen=true;
          poster||=getComputedStyle(node).backgroundImage.includes('/media/');
        }else if(window.wwSeen){
          watch.disconnect();
          const sizes=files().map(entry=>entry.decodedBodySize);
          window.wwLoad={bytes:sizes.reduce((sum,size)=>sum+size,0),largest:Math.max(0,...sizes),poster};
        }
      };
      let poster=false;
      // Runs the moment the screen goes away, however busy the page is, so the total is exact.
      const watch=new MutationObserver(look);
      watch.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','data-ww-loading']});
    });
    await page.goto(site+variant.path,{waitUntil:'domcontentloaded'});
    const deadline=Date.now()+60000;
    let seen=false,quiet=0;
    while(Date.now()<deadline){
      for(const frame of page.frames()){
        const state=await frame.evaluate(()=>({load:window.wwLoad,seen:window.wwSeen})).catch(()=>null);
        if(state?.load)return state.load;
        seen||=!!state?.seen;
      }
      // A work whose page has been complete for five seconds without a loading screen has none.
      const complete=await page.evaluate(()=>document.readyState==='complete').catch(()=>false);
      if(seen||!complete)quiet=0;
      else if(!quiet)quiet=Date.now();
      else if(Date.now()-quiet>5000)return null;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    return null;
  }finally{await context.close()}
}
try{
  const queue=projects.flatMap(project=>project.variants).filter(variant=>!ids.length||ids.includes(variant.id));
  // What a work downloads does not depend on what else is open, so check three at a time.
  await Promise.all(Array.from({length:3},async()=>{for(let variant;(variant=queue.shift());){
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
  }}));
}finally{await browser.close()}
if(write){
  const next=ids.length?{...recorded,...measured}:measured;
  await writeFile(file,JSON.stringify(Object.fromEntries(Object.entries(next).sort()),null,2)+'\n');
}
assert.deepEqual(issues,[]);
