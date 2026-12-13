// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';
const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu','--mute-audio']});
const errors=[];
try{
 for(const touch of [false,true]){
  const page=await browser.newPage();
  const requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  page.on('request',r=>{if(r.url().includes('.mp4'))requests.push(r.url())});
  await page.setViewport({width:touch?390:1280,height:touch?844:860,isMobile:touch,hasTouch:touch});
  await page.goto('http://127.0.0.1:'+Number(process.argv[2]||4175)+'/',{waitUntil:'load'});
  await page.waitForSelector('.preview-hint:not([hidden])');
  assert.equal(await page.$$eval('.preview-hint:not([hidden])',nodes=>nodes.length),projects.length);
  assert.equal(requests.length,0);
  // Exercise lazy-loaded posters and check that each menu destination is reachable.
  await page.mouse.move(1,1);
  const order=await page.evaluate(async()=>{
    const result=[];
    const cards=[...document.querySelectorAll('.project-card')];
    for(const [i,link] of [...document.querySelectorAll('.quick-work')].entries()){
      const card=cards[i];
      for(const item of [link,card]){
        item.scrollIntoView({block:'center',behavior:'instant'});
        const img=item.querySelector('img');
        await img.decode();
        const {left,right,width,height}=item.getBoundingClientRect();
        if(!width||!height||left < -1||right > innerWidth+1||!img.naturalWidth)throw Error('Clipped or missing '+item.outerHTML.slice(0,80));
      }
      result.push([link.dataset.work,link.pathname,card.id]);
    }
    return result;
  });
  assert.deepEqual(order,projects.map(p=>[p.id,p.variants[0].path,'project-'+p.id]));
  console.log(order.length,'menu links, cards and posters verified');
  const host='[data-project="jelly"]', button=host+' .preview-hint';
  const started=(id,selector=host)=>page.waitForFunction((host,id)=>{const v=document.querySelector(host+' video');
   return document.querySelectorAll('video').length===1&&v?.currentSrc.includes(id)&&!v.paused&&v.duration===30&&v.currentTime>.1;
  },{timeout:8000},selector,id);
  const stopped=()=>page.waitForFunction(()=>!document.querySelector('.artwork video'),{timeout:3000});
  await page.$eval(host,e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  if(!touch){
   await page.hover(host);await started('citrus');
   await page.mouse.move(1,1);await stopped();
  }
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  if(touch)await page.tap(button);
  else{
    await page.hover(host);
    await new Promise(r=>setTimeout(r,350));
    assert.equal(await page.$('.artwork video'),null);
    await page.focus(button);await page.keyboard.press('Enter');
  }
  await started('citrus');
  const activate=sel=>touch?page.tap(sel):page.click(sel);
  await activate('[data-variant=melon]');await stopped();
  assert.ok(await page.$eval('[data-work=jelly]',a=>a.href.includes('melon')));
  await activate(button);await started('melon');
  await activate(button);await stopped();
  const count=async n=>assert.equal(await page.$$eval('.project-card:not([hidden])',a=>a.length),n);
  const tag=t=>activate('#options [data-tag="'+t+'"]');
  const group=n=>activate('.tag-tabs button:nth-child('+n+')');
  const matches=(...terms)=>projects.filter(p=>terms.every(t=>Object.values(p.tags).flat().includes(t))).length;
  await page.$eval('#explorer',e=>e.scrollIntoView({behavior:'instant'}));
  if(process.env.WW_SCREENSHOTS)await page.screenshot({path:process.env.WW_SCREENSHOTS+'/tags-'+touch+'.jpg',quality:90});
  await tag('Water');await group(2);await tag('Observe');await count(matches('Water','Observe'));
  await tag('Create');await count(matches('Water','Observe','Create'));
  assert.equal(await page.$eval('#project-aquarium',card=>card.hidden),false);
  await activate('#project-aquarium .preview-hint');
  await started('aquarium','[data-project="aquarium"]');
  await activate('[data-match="any"]');await stopped();
  await count(projects.filter(p=>Object.values(p.tags).flat().some(t=>['Water','Observe','Create'].includes(t))).length);
  await activate('#explorer [data-clear]');
  await group(3);await tag('Three.js');await tag('Blender');await count(matches('Three.js','Blender'));
  await activate('[data-view="index"]');
  await page.reload({waitUntil:'load'});await count(matches('Three.js','Blender'));
  assert.equal(await page.$('#projects.compact'),null);
  await activate('#explorer [data-clear]');
  await group(4);await tag('WebGPU');await tag('WebGL 2');await count(matches('WebGPU','WebGL 2'));
  await activate('#explorer [data-clear]');await activate('[data-view="grid"]');
  await page.type('#explorer input','jelly');await count(1);
  await activate('#project-jelly .expand');await page.waitForSelector('#detail-jelly:not([hidden])');
  await activate('#project-jelly .work-detail [data-tag="XPBD"]');
  await page.type('#explorer input','no results');await count(0);
  await activate('#no-results [data-clear]');await count(projects.length);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('Search, multi-tag filters, URL restoration and details passed');
  await page.close();
  console.log(touch?'Touch':'Mouse and keyboard','preview playback, variant switch and stop passed');
 }
}finally{await browser.close()}
assert.deepEqual(errors,[]);
