// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {exercise} from '../projects/gallery/src/workshop.ts';
import {projects} from '../projects/gallery/src/catalog.ts';
const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu','--mute-audio']});
const origin='http://127.0.0.1:'+Number(process.argv[2]||4175);
const errors=[];
try{
 const page=await browser.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 for(const path of ['/make/wonderworks-motion/SKILL.md','/make/prompts.md','/experiments/licenses.txt']){
   const response=await page.goto(origin+path);
   assert.equal(response.status(),200,path);
   assert.match(response.headers()['content-type'],/charset=utf-8/i);
   assert.equal(await page.evaluate(()=>document.characterSet),'UTF-8');
   assert.equal(await page.evaluate(()=>document.body.textContent.includes('�')),false);
 }
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 // Exercise the clipboard path without modifying the developer's clipboard.
 await page.evaluateOnNewDocument(()=>{
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
     if(window.denyWrite)throw new Error('Permission denied');
     window.lastCopy=text;
   }}});
 });
 const checkWidth=async()=>{
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),page.url());
 };
 const capture=async name=>{
   if(process.env.WW_SCREENSHOTS)await page.screenshot({path:process.env.WW_SCREENSHOTS+'/learn-'+name+'.jpg',quality:88});
 };
 for(const width of [1280,390,320]){
   await page.setViewport({width,height:820});
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await page.waitForSelector('.project-actions .learn-link');
   assert.equal(await page.$$eval('.project-actions .learn-link',links=>links.length),projects.length);
   assert.ok(await page.$('.masthead nav a[href="/make/"]'));
   assert.ok(await page.evaluate(()=>{
     const brand=document.querySelector('.masthead #ww-brand').getBoundingClientRect();
     const nav=document.querySelector('.masthead nav').getBoundingClientRect();
     return brand.right<=nav.left || brand.bottom<=nav.top;
   }), 'Navigation and brand overlap at '+width);
   assert.ok(await page.$('#about a[href*="github.com"] use[href="#icon-github-logo"]'));
   assert.ok(await page.$('#about a[href="#credits"] use[href="#icon-arrow-right"]'));
   assert.equal(await page.$('.credits-heading a'),null);
   await page.$eval('.project-actions',el=>el.scrollIntoView({block:'center'}));
   await page.waitForFunction(()=>document.querySelector('.project-actions').getBoundingClientRect().top<innerHeight);
   await checkWidth();
   assert.ok(await page.$eval('.project-actions',el=>[...el.children].every(a=>a.scrollWidth<=a.clientWidth+1)), 'Card actions at '+width);
   await capture('cards-'+width);
   await page.goto(origin+'/make/');
   await checkWidth();
   assert.equal(await page.$$eval('#guides a',links=>links.length),projects.length);
   assert.ok(await page.$('a.button[download][href="/make/prompts.md"] use[href="#icon-download-simple"]'));
   assert.match(await page.$eval('a[href="#guides"]',el=>el.textContent),/^Browse \d+ guides$/);
   await capture('index-'+width);
   for(const p of width===390?projects:projects.slice(0,1)){
     await page.goto(origin+'/make/'+p.id+'.html');
     await checkWidth();
     assert.equal(await page.$$eval('[data-copy]',buttons=>buttons.filter(b=>!b.hidden).length),3);
     assert.ok(await page.$$eval('[data-copy]',buttons=>buttons.every(b=>
       b.ariaLabel && !b.textContent.trim() && b.querySelector('.copy-sheets').getBoundingClientRect().width>0)));
     assert.equal(await page.$$eval('.next a img',images=>images.length),2);
     assert.ok(await page.$('.lesson a.button[download] use[href="#icon-download-simple"]'));
     const guide=exercise(p);
     assert.equal(await page.$eval('.stack',el=>el.textContent),guide.stack);
     assert.deepEqual(await page.$$eval('.sources a',links=>links.map(a=>a.href)),guide.sources.map(s=>s.url));
     assert.equal(await page.$eval('video',video=>video.getAttribute('src')),guide.movie);
     if(width===390){
       await page.$eval('video',async video=>{
         await video.play();
         video.pause();
         if(!video.videoWidth)throw Error('Demo unavailable '+video.src);
       });
       for(const [i,prompt] of guide.prompts.entries()){
         await page.$eval('[data-copy="step-'+i+'"]',b=>b.click());
         assert.equal(await page.evaluate(()=>window.lastCopy),prompt,p.id);
       }
     }
     if(p!==projects[0])continue;
     await page.$eval('.next',nav=>nav.scrollIntoView());
     await page.waitForFunction(()=>[...document.querySelectorAll('.next img')].every(img=>img.naturalWidth>0));
     await capture('related-'+width);
     await page.evaluate(()=>window.scrollTo(0,0));
     await capture('guide-'+width);
     for(const i of [0,1,2]){
       await page.click('[data-copy="step-'+i+'"]');
       await page.waitForFunction(i=>window.lastCopy===document.getElementById('step-'+i).textContent,{},i);
       assert.ok(await page.$eval('[data-copy="step-'+i+'"] .copy-check',el=>el.getBoundingClientRect().width>0));
     }
     await page.evaluate(()=>{window.denyWrite=true});
     await page.click('[data-copy="step-0"]');
     await page.waitForFunction(()=>getSelection().toString()===document.getElementById('step-0').textContent);
   }
 }
 await page.setJavaScriptEnabled(false);
 await page.goto(origin+'/make/harbor.html');
 assert.equal(await page.$$eval('.prompt p',els=>els.length),3);
 assert.deepEqual(errors,[]);
 console.log('Workshop links, phone layouts, copy, selection fallback and static prompts passed.');
}finally{await browser.close()}
