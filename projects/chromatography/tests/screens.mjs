// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {test,sleep} from './browser.mjs';
import {pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const url=pathToFileURL(resolve(process.env.INK_ARTIFACT||'dist/Chromatography.html')).href;
const out=await mkdtemp(join(tmpdir(),'ink-shots-'));
console.log(out);
await test(async page=>{
  await page.setOfflineMode(true);
  const snap=async name=>{
    await page.waitForSelector('body[data-ready] #scene:not([inert])');
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(0)))));
    await page.screenshot({path:join(out,name+'.png')});
  };
  const start=async(width,height,deviceScaleFactor,isMobile)=>{
    await page.setViewport({width,height,deviceScaleFactor,isMobile,hasTouch:isMobile});
    await page.goto(url+'?preview');
    await page.waitForSelector('body[data-ready] #scene[data-ww-mode="live"]');
    await new Promise(r=>setTimeout(r,1150));
  };
  await start(1440,900,2,false);
  await snap('Studio');
  await page.click('#ink-tests');
  await page.waitForSelector('#test-view.is-photo');
  await snap('Ink-tests');
  await page.click('#test-close');
  await page.click('#all');await snap('Inks');
  await page.click('[data-id=haha]');await page.click('#current');await page.click('#apply-ink');
  await snap('Sample');await page.click('#blend');await page.click('#trials');
  await page.click('[data-trial="2"]');await page.click('#methods');await snap('Methods');
  await page.click('#trials');await page.click('#compare-trials');await snap('Lilacs');
  await start(1440,900,2,false);
  await page.click('#clear');await page.waitForSelector('#scene:not([inert]) #clear:disabled');
  await page.click('[data-ruling="2"]');await page.click('[data-ink=kon]');
  await page.click('[data-tool=brush]');
  const adjust=(id,n)=>page.$eval('#'+id,(el,value)=>{
    el.value=String(value);el.dispatchEvent(new Event('input',{bubbles:true}));
  },n);
  await adjust('size',43);await adjust('flow',61);await adjust('dilute',21);
  const box=await page.$eval('#art',el=>el.getBoundingClientRect().toJSON());
  const move=(u,v)=>page.mouse.move(box.x+box.width*u,box.y+box.height*v);
  for(const [y,rest] of [[.20,false],[.44,true]]){
    await move(.15,y);await page.mouse.down();
    for(let j=1;j<=48;j++){
      const x=j/48;
      await move(.15+.70*x,y-(rest?.049*Math.sin(x*Math.PI*2):0));
      await sleep(10);
      if(rest&&j===21)await sleep(2000);
    }
    await page.mouse.up();
  }
  await page.click('[data-tool=drop]');
  for(const [i,id] of ['chivor','haha','yama','sunset','kon'].entries()){
    await page.click('[data-ink='+id+']');
    await move(.15+.175*i,.77);await page.mouse.down();await page.mouse.up();
    await sleep(i===4?118:630);
  }
  await snap('Dropper-Studio');
  await page.click('[data-tool=brush]');await sleep(1830);
  await snap('Kon-peki-Studio');
  await page.click('[data-tool=nib]');await page.click('[data-speed="1"]');
  await page.click('#current');await page.click('#apply-ink');
  await page.waitForSelector('#scene:not([inert]) #phase[data-phase=wet]');
  await page.click('[data-speed="12"]');
  await page.waitForSelector('#phase[data-phase=dry]');
  await adjust('size',30);
  await page.mouse.move(25,85);
  await snap('Nib-Studio');
  await start(390,844,2,true);
  await snap('Phone');
  await page.tap('#ink-tests');
  await page.waitForSelector('#test-view.is-photo');
  await snap('Ink-tests-phone');
  await page.tap('#test-close');
  await page.tap('#all');await snap('InkPhone');
  await page.tap('#dismiss');await page.tap('#blend');await page.tap('#methods');await snap('BlendPhone');
  assert.ok(await page.evaluate(()=>!performance.getEntriesByType('resource').some(r=>r.name.startsWith('http'))));
});
