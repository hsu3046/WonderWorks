// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {exercise} from '../projects/gallery/src/workshop.ts';
import {projects} from '../projects/gallery/src/catalog.ts';
import {guidesPath,homePath,languages,locales,put} from '../projects/gallery/src/locale.ts';
const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu','--mute-audio']});
const origin='http://127.0.0.1:'+Number(process.argv[2]||4175);
const errors=[];
try{
 const page=await browser.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 for(const language of languages){
   const home=homePath(language),folder=guidesPath(language),words=locales[language].page;
   assert.equal(folder,home+'guides/');
   const expected=['collection','guides','credit'].map(key=>[words[key],key==='guides'?folder:home+'#'+key]);
   const guideLinks=projects.map(p=>folder+p.id+'.html');
   for(const path of [home,folder,home+'make/',home+'make/harbor.html?from=bookmark#prompts']){
     await page.goto(origin+path,{waitUntil:'domcontentloaded'});
     assert.equal(page.url(),origin+path.replace('/make/','/guides/'));
     assert.deepEqual(await page.$$eval('.masthead nav a',links=>links.map(a=>[a.textContent,a.pathname+a.hash])),expected);
     if(path===home){
       const links=await page.$$eval('.project-card',cards=>cards.map(card=>[card.id,card.querySelector('.learn-link').pathname]));
       assert.deepEqual(links,projects.map((p,i)=>['project-'+p.id,guideLinks[i]]),home+' card to guide mapping');
       assert.ok(await page.$('#credit > #about + #credits'));
       assert.deepEqual(await page.$eval('.hero-copy .learn-link',a=>[a.textContent.trim(),a.pathname]),[put(words.heroLink,words),folder]);
     }else if(path===folder){
       const links=await page.$$eval('#guides > a',cards=>cards.map(card=>card.pathname));
       assert.deepEqual(links,guideLinks,folder+' must list every home work exactly once in exhibition order');
       console.log(language,links.length,'home cards and guide links match');
     }
   }
 }
 for(const path of ['/guides/wonderworks-motion/SKILL.md',...languages.map(language=>guidesPath(language)+'prompts.md'),'/experiments/licenses.txt']){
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
   assert.ok(await page.$('.masthead nav a[href="/guides/"]'));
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
   await page.goto(origin+'/guides/');
   await checkWidth();
   assert.equal(await page.$$eval('#guides a',links=>links.length),projects.length);
   assert.ok(await page.$('a.button[download][href="/guides/prompts.md"] use[href="#icon-download-simple"]'));
   assert.deepEqual(await page.$$eval('.intro .actions a',links=>links.map(a=>a.getAttribute('href'))),['#skill','/guides/prompts.md']);
   await capture('index-'+width);
   for(const p of width===390?projects:projects.slice(0,1)){
     await page.goto(origin+'/guides/'+p.id+'.html');
     await checkWidth();
     assert.equal(await page.$$eval('[data-copy]',buttons=>buttons.filter(b=>!b.hidden).length),3);
     assert.ok(await page.$$eval('[data-copy]',buttons=>buttons.every(b=>
       b.ariaLabel && !b.textContent.trim() && b.querySelector('.copy-sheets').getBoundingClientRect().width>0)));
     assert.equal(await page.$$eval('.next a img',images=>images.length),2);
     assert.ok(await page.$('.lesson a.button[download] use[href="#icon-download-simple"]'));
     const guide=exercise(p);
     assert.equal(await page.$eval('.stack',el=>el.textContent),guide.stack);
     assert.deepEqual(await page.$$eval('.sources a',links=>links.map(a=>a.href)),guide.sources.map(s=>s.url));
     assert.deepEqual(await page.$$eval('video',videos=>videos.map(video=>video.getAttribute('src'))),p.variants.map(v=>v.movie));
     assert.equal(await page.$eval('figcaption a[download]',a=>a.getAttribute('href')),guide.movie);
     if(width===390){
       await page.$$eval('video',videos=>Promise.all(videos.map(async video=>{
         await video.play();
         video.pause();
         if(!video.videoWidth)throw Error('Demo unavailable '+video.src);
       })));
       for(const [i,{prompt}] of guide.steps.entries()){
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
 await page.goto(origin+'/guides/harbor.html');
 assert.equal(await page.$$eval('.prompt p',els=>els.length),3);
 assert.deepEqual(errors,[]);
 console.log('Workshop links, phone layouts, copy, selection fallback and static prompts passed.');
 // Korean and Japanese guides: every page on a phone, then copying, a change of language and a work.
 // Each language has its own browser. A page behind another tab stops painting.
 await Promise.all(languages.filter(language=>language!=='en').map(async language=>{
  const other=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu','--mute-audio']});
  try{
   const page=await other.newPage(),folder=origin+guidesPath(language),{guide,frame}=locales[language];
   page.on('pageerror',e=>errors.push(language+' '+e.message));
   page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
   await page.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
    if(window.denyWrite)throw new Error('Permission denied');
    window.lastCopy=text;
   }}}));
   const fits=async width=>assert.deepEqual(await page.evaluate(()=>{
    const boxes=[...document.querySelectorAll('header a')].map(a=>a.getBoundingClientRect());
    const meet=boxes.some((a,i)=>boxes.some((b,j)=>i<j&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom));
    return [document.documentElement.scrollWidth<=innerWidth,meet];
   }),[true,false],page.url()+' at '+width);
   for(const width of [1280,820,320,390]){
    await page.setViewport({width,height:820});
    for(const path of ['','harbor.html',...(width===390?projects.map(p=>p.id+'.html'):[])]){
     await page.goto(folder+path,{waitUntil:'domcontentloaded'});
     await fits(width);
    }
   }
   await page.goto(folder+'harbor.html');
   assert.equal(await page.$eval('[data-copy="step-1"]',b=>b.ariaLabel),guide.copyStep.replace('{number}','2'));
   await page.click('[data-copy="step-1"]');
   await page.waitForFunction(copied=>document.querySelector('.status').textContent===copied&&window.lastCopy===document.getElementById('step-1').textContent,{},guide.copied);
   await page.evaluate(()=>{window.denyWrite=true});
   await page.click('[data-copy="step-0"]');
   await page.waitForFunction(failed=>document.querySelector('.status').textContent===failed,{},guide.copyFailed);
   await Promise.all([page.waitForNavigation(),page.click('.languages a[lang=en]')]);
   assert.equal(new URL(page.url()).pathname,'/guides/harbor.html');
   await page.goto(folder+'origami.html');
   await Promise.all([page.waitForNavigation({waitUntil:'load'}),page.click('.lead a.button')]);
   assert.equal(await page.$eval('#ww-back',a=>a.ariaLabel),frame.back);
  }finally{await other.close()}
 }));
 assert.deepEqual(errors,[]);
 console.log('Korean and Japanese guides fit, copy, switch language and lead into works.');
}finally{await browser.close()}
