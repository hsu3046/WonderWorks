// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';
const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu','--mute-audio']});
const site='http://127.0.0.1:'+Number(process.argv[2]||4175);
const issues=[];
try{
 for(const work of projects.filter(p=>p.compat)){
  const page=await browser.newPage();
  page.on('pageerror',e=>issues.push(e.message));
  page.on('console',m=>{if(['error','warning'].includes(m.type()))issues.push(m.text().slice(0,160))});
  page.on('response',r=>{if(r.status()>=400)issues.push(r.url())});
  try{
   await page.setViewport({width:1120,height:720});
   await page.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
   await page.goto(site+work.variants[0].path);
   await page.waitForSelector('.ww-dock:not([hidden])',{timeout:15000});
   await page.waitForFunction(()=>document.querySelector('canvas')?.width===1120);
   await page.click('[data-action=play]');
   const action=()=>page.$eval('[data-action=play]',b=>b.innerText);
   assert.equal(await action(),'Play');
   await page.click('#ww-open');
   await page.keyboard.press('Escape');
   assert.equal(await action(),'Play');
   await page.focus('.ww-stage input');await page.keyboard.press('ArrowRight');
   assert.equal(await page.$eval('.ww-dock output',el=>el.textContent),'1.05×');
   await page.click('[data-action=reset]');
   assert.equal(await page.$eval('.ww-dock output',el=>el.textContent),'1.00×');
   await page.focus('canvas');await page.keyboard.press('ArrowLeft');
   if(process.env.WW_SCREENSHOTS)await page.screenshot({path:process.env.WW_SCREENSHOTS+'/'+work.id+'-lite.jpg',quality:80});
   await page.setViewport({width:375,height:785});
   await page.waitForFunction(()=>document.querySelector('canvas').width<=375);
   assert.ok(await page.$eval('.ww-dock',d=>d.scrollWidth<=d.clientWidth));
   await page.click('[data-action=play]');assert.equal(await action(),'Pause');
   console.log(work.id,'WebGL 2 fallback checked');
  }catch(e){issues.push([work.id,e.message]);console.log(issues.slice(-4))}finally{await page.close()}
 }
}finally{await browser.close()}
assert.deepEqual(issues,[]);
