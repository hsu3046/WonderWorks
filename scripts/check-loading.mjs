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
    // The gallery now owns the first paint, including the cathedral iframe.
    await page.evaluateOnNewDocument(()=>{
      if (window !== top) return;
      const percentages = new Set();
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
        const node=document.getElementById('ww-loading');
        if(node&&!node.hidden&&!node.matches('.hidden,.done,.leaving')){
          window.wwSeen=true;
          const value=node.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow');
          if(value!=null)percentages.add(Number(value));
          const scene=getComputedStyle(node,'::before');
          poster||=scene.backgroundImage.includes('/media/loading/'+document.body.dataset.wwWork+'.webp')&&scene.filter.includes('blur(');
        }else if(window.wwSeen){
          watch.disconnect();
          const sizes=files().map(entry=>entry.decodedBodySize);
          window.wwLoad={bytes:sizes.reduce((sum,size)=>sum+size,0),largest:Math.max(0,...sizes),poster,progress:[...percentages]};
        }
      };
      let poster=false;
      // Runs the moment the screen goes away, however busy the page is, so the total is exact.
      const watch=new MutationObserver(look);
      watch.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','aria-valuenow']});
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
// Simulate a rejected entry module for a 3D work and a DOM-only work.
// Both must offer an exit and recover on the next request without stale UI.
async function retryEntry(variant) {
  const context=await browser.createBrowserContext(),page=await context.newPage();
  try {
    await page.setViewport({width:360,height:740});
    await page.evaluateOnNewDocument(()=>localStorage.setItem('ww-language','ko'));
    await page.setRequestInterception(true);
    let blocked=false;
    page.on('request',request=>{
      const entry=request.resourceType()==='script'&&request.url().startsWith(site+variant.path.replace(/index.html$/,'')+'assets/index-');
      if(entry&&!blocked){blocked=true;return request.abort('failed')}
      return request.continue();
    });
    await page.goto(site+variant.path,{waitUntil:'domcontentloaded'});
    assert.ok(blocked,'Expected the entry module of '+variant.id);
    await page.waitForSelector('#ww-wait a',{visible:true,timeout:5000});
    await page.keyboard.press('?');
    assert.equal(await page.$eval('#ww-guide',el=>el.open),false);
    assert.equal(await page.$eval('#ww-loading [role=status]',el=>el.textContent),'작품을 불러오지 못했습니다.');
    assert.equal(await page.$eval('#ww-back',el=>el.pathname),'/ko/');
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.click('#ww-wait a')]);
    await page.waitForFunction(()=>!document.getElementById('ww-loading')&&!!document.querySelector('#ww-open')?.getClientRects().length,{timeout:60000});
    console.log(variant.id,'retry and keyboard guard passed');
  } finally {await context.close()}
}
// Native recovery can still offer actions when the first asset or GPU fails.
async function checkRecovery(variant,blockCard=false){
  const context=await browser.createBrowserContext(),page=await context.newPage();
  const {id,path}=variant;
  try {
    if(blockCard){
      await page.setRequestInterception(true);
      page.on('request',request=>request.url().includes('/art/cards/')?request.abort('failed'):request.continue());
    }else{
      await page.evaluateOnNewDocument(()=>{
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){
          return type.includes('webgl')?null:get.call(this,type,...args);
        };
      });
    }
    await page.goto(site+path,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#ww-loading',{hidden:true,timeout:7000});
    await page.waitForSelector(id==='golden-temple'?'#status.error':'#loading.error',{visible:true,timeout:3000});
    assert.ok(await page.$eval('#ww-back',node=>node.checkVisibility()));
    if(blockCard||id==='bloom'){
      await page.click('#ww-open');
      await page.waitForSelector('#ww-guide[open]',{visible:true});
      if(blockCard){
        const [chooser]=await Promise.all([page.waitForFileChooser({timeout:3000}),page.click('#upload')]);
        await chooser.cancel();
      }else{
        await page.evaluate(()=>{
          HTMLAnchorElement.prototype.click=function(){window.qrDownload=this.download};
        });
        await page.click('#download');
        await page.waitForFunction(()=>window.qrDownload?.endsWith('-qr.png'),{timeout:5000});
      }
    }
    console.log(id,blockCard?'card upload after network failure':'WebGL recovery','passed');
  }finally{await context.close()}
}
try{
  const queue=projects.flatMap(project=>project.variants).filter(variant=>!ids.length||ids.includes(variant.id));
  // What a work downloads does not depend on what else is open, so check three at a time.
  await Promise.all(Array.from({length:3},async()=>{for(let variant;(variant=queue.shift());){
    const result=await measure(variant);
    if(!result){issues.push(variant.id+' did not show and finish the shared loader');continue}
    if(!result.poster)issues.push(variant.id+' has no poster behind its loading screen');
    // One large bundle arrives all at once, so a bar would jump from nothing to full.
    const bar=variant.id!=='quarks-to-cosmos'&&result.bytes>=heavy&&result.largest<result.bytes*.8;
    console.log(variant.id.padEnd(16),(result.bytes/1e6).toFixed(1).padStart(6)+' MB',result.progress.length?'progress':'indeterminate');
    if(bar)measured[variant.id]=Math.round(result.bytes/1e5)*1e5;
    if(write)continue;
    const progress=result.progress;
    if((bar || ['pendulum','christmas','quarks-to-cosmos'].includes(variant.id))&&!progress.length)issues.push(variant.id+' has no measured progress');
    if(!progress.every((value,i)=>value>=0&&value<=99&&(!i||value>progress[i-1])))issues.push(variant.id+' invalid progress '+progress);
    if(bar!==(variant.id in recorded))issues.push(`${variant.id} should show a ${result.progress.length?'progress':'indeterminate'}`);
    else if(bar&&Math.abs(recorded[variant.id]-result.bytes)>result.bytes*.05)issues.push(`${variant.id} reads ${result.bytes} bytes, ${recorded[variant.id]} recorded`);
  }}));
  if(!write)for(const variant of projects.flatMap(p=>p.variants)){
    if(ids.length&&!ids.includes(variant.id))continue;
    if(['dearly','skyline'].includes(variant.id))await retryEntry(variant);
    if(variant.id==='prism')await checkRecovery(variant,true);
    if(['prism','bloom','foil','cassette','studio-8277','golden-temple'].includes(variant.id))await checkRecovery(variant);
  }
}finally{await browser.close()}
if(write){
  const next=ids.length?{...recorded,...measured}:measured;
  await writeFile(file,JSON.stringify(Object.fromEntries(Object.entries(next).sort()),null,2)+'\n');
}
assert.deepEqual(issues,[]);
