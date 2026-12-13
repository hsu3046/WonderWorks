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
  const started=id=>page.waitForFunction((host,id)=>{const v=document.querySelector(host+' video');
   return document.querySelectorAll('video').length===1&&v?.currentSrc.includes(id)&&!v.paused&&v.duration===30&&v.currentTime>.1;
  },{timeout:8000},host,id);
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
  await page.close();
  console.log(touch?'Touch':'Mouse and keyboard','preview playback, variant switch and stop passed');
 }
}finally{await browser.close()}
assert.deepEqual(errors,[]);
