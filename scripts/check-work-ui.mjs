// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';
const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu']});
const port=Number(process.argv[2]||4175);
const dir=process.env.WW_SCREENSHOTS;
if(dir)await mkdir(dir,{recursive:true});
const issues=[];
try{
 for(const {id,path} of projects.flatMap(p=>p.variants)){
  if(process.argv[3]&&!process.argv.slice(3).includes(id))continue;
  const page=await browser.newPage();
  page.on('pageerror',e=>issues.push([id,e.message]));
  page.on('console',m=>{if(m.type()==='error')issues.push([id,m.text().slice(0,260)])});
  page.on('response',r=>{if(r.status()>=400)issues.push([id,r.status(),r.url().split('?')[0]])});
  try{
   for(const [width,height] of [[1200,800],[390,844]]){
    await page.setViewport({width,height,deviceScaleFactor:width===390?2:1});
    if(width===1200){
     await page.goto('http://127.0.0.1:'+port+path,{waitUntil:'domcontentloaded',timeout:60000});
     if(id==='lock-in-youth')await page.waitForSelector('output[hidden]',{timeout:60000});
     if(id==='aquarium')await page.waitForSelector('#tank-controls:not([hidden])',{timeout:60000});
     if(id==='golden-temple')await page.waitForFunction(()=>window.__READY&&document.querySelector('#controls button'),{timeout:180000});
     if(['harbor','shabon','skyglider','ocean'].includes(id))await page.waitForFunction(()=>document.getElementById('loading')?.hidden||!!document.querySelector('[data-ww-mode=recording] video'),{timeout:60000});
     await page.waitForSelector('#ww-open',{visible:true,timeout:9000});
    }
    await new Promise(r=>setTimeout(r,width===390?330:780));
    if(dir)await page.screenshot({path:dir+'/'+id+width+'.jpg',quality:88});
    const errors=await page.evaluate(()=>{
      const list=[],opener=document.querySelector('#ww-open'),r=opener.getBoundingClientRect();
      if(document.body.dataset.wwWork==='golden-temple'&&!document.querySelector('#controls [data-ww-icon]'))list.push('missing dynamic icon');
      if(document.documentElement.scrollWidth>innerWidth)list.push('horizontal overflow');
      if(opener.dataset.wwIcon!=='gear-six')list.push('missing settings gear');
      if(getComputedStyle(document.querySelector('#ww-brand')).fontSize!=='13px')list.push('brand size');
      if(!getComputedStyle(opener,'::before').maskImage.includes('svg'))list.push('missing icon');
      if(document.querySelector('a[href*="x.com/"],a[href*="patch.gg"],.original-view'))list.push('outgoing original');
      if(!opener.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))list.push('guide covered');
      // Test the closed scene, not just the gear's own hit area.
      for(const node of document.querySelectorAll('button,input,textarea,summary,a')){
        if(node.closest('#ww-signature,#ww-open,#ww-guide,dialog,.ww-screening,[role=alert],#restore-ui,.touch-steer,.helm-pad'))continue;
        if(document.body.dataset.wwWork==='afterglow'&&node.closest('#sound,#start,footer.chrome'))continue;
        if(node.checkVisibility({opacityProperty:true,visibilityProperty:true})&&node.getBoundingClientRect().width)
          list.push('outside panel: '+(node.id||node.outerHTML.slice(0,70)));
      }
      for(const element of document.querySelectorAll('button,a,summary,input')){
        if(element===opener||!element.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
        const b=element.getBoundingClientRect();
        if(b.width&&b.height&&b.right>r.left+1&&b.bottom>r.top&&b.left<r.right&&b.top<r.bottom)list.push('guide overlaps '+(element.id||element.innerText));
      }
      return list;
    });
    if(errors.length)issues.push([id,width,errors]);
    await page.click('#ww-open');
    await page.waitForSelector('#ww-guide[open]',{timeout:1600});
    assert.ok(await page.evaluate(()=>document.querySelector('#ww-title').textContent.trim()&&document.querySelector('#ww-guide').scrollWidth<=document.querySelector('#ww-guide').clientWidth));
    if(dir&&['commerce-globe','citrus','origami','chroma'].includes(id))await page.screenshot({path:dir+'/'+id+'-dialog-'+width+'.jpg',quality:90});
    if(width===390)await page.click('[data-ww-close]');else await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.querySelector('#ww-guide').open&&document.activeElement.id==='ww-open',{timeout:1800});
   }
  }catch(e){issues.push([id,e.message])}
  finally{console.log(id,JSON.stringify(issues.filter(v=>v[0]===id)));await page.close()}
 }
}finally{await browser.close()}
assert.deepEqual(issues,[]);
