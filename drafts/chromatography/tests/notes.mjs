// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {test} from './browser.mjs';
import {join,resolve} from 'node:path';
const url=pathToFileURL(resolve(process.env.INK_NOTES||'dist/Ink-Notes.html')).href;
await test(async page=>{
  await page.setOfflineMode(true);
  const snap=async name=>{if(process.env.INK_SHOTS)await page.screenshot({path:join(process.env.INK_SHOTS,name+'.png')})};
  await page.setViewport({width:1350,height:854});
  await page.goto(url);
  assert.equal(await page.evaluate(()=>document.documentElement.lang),'en');
  assert.doesNotMatch(await page.evaluate(()=>document.body.innerText),/[가-힣]|dry now/i);
  const result=await page.evaluate(async()=>{
    const images=[...document.querySelectorAll('figure img,.hero img')];
    await Promise.all(images.map(img=>{img.loading='eager';return img.decode()}));
    const thumb=getComputedStyle(document.querySelector('.swatch')).backgroundImage;
    const img=new Image();img.src=thumb.slice(5,-2);await img.decode();
    const cards=[...document.querySelectorAll('article')];
    return {figures:images.length,rows:[...document.querySelectorAll('table')].map(t=>t.rows.length),
      atlas:[img.width,img.height],visible:cards.length,urls:new Set(cards.map(el=>el.querySelector('a').href)).size,
      assets:performance.getEntriesByType('resource').filter(r=>/^(https?|file):/.test(r.name)).length};
  });
  assert.deepEqual(result,{figures:21,rows:[7,5],atlas:[2160,1050],visible:42,urls:42,assets:0});
  assert.equal(await page.$$eval('article small',items=>items.filter(item=>/^The (set )?review found .* lb copy paper/.test(item.textContent)).length),38);
  assert.equal(await page.$$eval('article small a',items=>items.length),9);
  assert.equal(await page.$$eval('article small a',items=>items.filter(a=>a.href.endsWith('/copy-paper-conundrum')).length),4);
  assert.equal(await page.$$eval('article small a',items=>items.every(a=>a.protocol==='https:'&&a.target==='_blank'&&a.relList.contains('noopener'))),true);
  await page.$eval('img[alt="Writing on three papers"]',el=>el.scrollIntoView({block:'center'}));
  await snap('writing-comparison');
  await page.$eval('img[alt*="Six papers under"]',el=>el.scrollIntoView({block:'center'}));
  await snap('paper-comparison');
  await page.evaluate(()=>scrollTo(0,0));
  await snap('note');
  await page.click('nav a[href="#paper"]');await snap('paper-notes');
  await page.click('figure button');await page.waitForSelector('dialog[open]');await page.keyboard.press('Escape');
  await page.evaluate(()=>document.querySelector('img[alt*="2.3 seconds"]').scrollIntoView({block:'center'}));await snap('drying-notes');
  await page.evaluate(()=>{document.querySelector('#blend').scrollIntoView()});await snap('blend-notes');
  await page.evaluate(()=>document.querySelector('#index').scrollIntoView());await snap('inks-notes');
  for(const [search,count] of [['',42],['하하',1],['FIRE & ICE',1],['Bleu Sans Nom',0],['LAMY',1],['키와구로',1]]){
    assert.equal(await page.$eval('#search',(el,text)=>{
      el.value=text;el.dispatchEvent(new Event('input'));
      return document.querySelectorAll('article:not([hidden])').length;
    },search),count);
  }
  await page.reload();
  for(const width of [320,390,768,1340]){
    await page.setViewport({width,height:844,isMobile:true,hasTouch:true});
    const result=await page.evaluate(()=>[document.body.scrollWidth,document.documentElement.scrollWidth,window.innerWidth]);
    assert.ok(result[0]<=result[2]&&result[1]<=result[2],JSON.stringify(result));
    if(width===390){
      await page.evaluate(()=>scrollTo(0,0));await snap('note-phone');
      await page.evaluate(()=>document.querySelector('#index').scrollIntoView());await snap('note-index-phone');
    }
  }
  await page.setJavaScriptEnabled(false);await page.reload();
  assert.equal(await page.$$eval('article',list=>list.length),42);
  assert.ok(await page.evaluate(()=>{scrollTo(0,document.body.scrollHeight);return scrollY>innerHeight}));
  console.log('OK · offline field notes, 21 figures, 42 unique reviews, 2 tables, search, mobile and no-script reading');
});
