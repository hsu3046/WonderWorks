// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';
import {homePath,languages,locales,translate} from '../projects/gallery/src/locale.ts';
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
  const motion=value=>page.emulateMediaFeatures([{name:'prefers-reduced-motion',value}]);
  await motion('reduce');
  await page.goto('http://127.0.0.1:'+Number(process.argv[2]||4175)+'/',{waitUntil:'load'});
  await page.waitForSelector('.artwork-open');
  assert.equal(await page.$$eval('.artwork-open',nodes=>nodes.length),projects.length);
  assert.equal(requests.length,0);
  assert.ok(await page.$$eval('.solid-button,.outline-button',links=>links.every(link=>link.getBoundingClientRect().height>=44)));
  assert.equal(await page.$('.artwork .format'),null);
  assert.equal(await page.$$eval('.work-detail .format',nodes=>nodes.length),projects.filter(p=>p.requiresWebGPU).length);
  assert.equal(await page.$('#explorer :is(small,[data-view],[data-match])'),null);
  assert.ok(await page.$('#explorer input[type=search]'));
  assert.equal(await page.$eval('#matches',el=>parseInt(el.value,10)),projects.length);
  assert.equal(await page.$('.masthead .languages'),null);
  assert.equal(await page.$$eval('footer .languages a',links=>links.length),3);
  assert.equal(await page.$$eval('.preview-toggle:not([hidden])',buttons=>buttons.length),projects.length);
  // Names change, but a saved search in any site language must still find the same work.
  const renamed={
    'gacha-yokocho':[], 'plush-parlor':[], pisa:[], reefbreak:[], parallax:[], handcraft:[], chameleon:['숨바꼭질','かくれんぼ'],
    kuroshio:['추라우미','Churaumi','美ら海'],
    'heel-walk':['Heel walk','하이힐','ハイヒール'],
    'good-dog':['강아지','子犬'],
    'dinosaur-museum':['공룡 박물관','恐竜博物館','Fossil Valley'],
    'jiwon-cafe':['창가의 커피','窓辺のコーヒー'],
    formicarium:['개미굴','アリの巣'],
    paragliding:['패러글라이딩','パラグライダー'],
    karst:['종유동굴','鍾乳洞'],
    labyrinth:['미노스의 미궁','ミノスの迷宮'],
    'small-hours':['태엽 자동차','ぜんまいの車'],
    'marble-post':['AIB POST','구슬 우체국','ビー玉郵便局'],
    chromatography:['Chromatography','크로마토그래피','クロマトグラフィー'],
    skyline:['Skyline','스카이라인','スカイライン'],
    'world-tree':['The World Tree','한겨울의 세계수','真冬の世界樹'],
  };
  for(const [id,previous] of Object.entries(renamed)){
   const work=projects.find(p=>p.id===id);
   const names=languages.map(lang=>translate(work,lang).title);
   for(const term of new Set([...previous,...names])){
    await page.$eval('#work-search',(input,text)=>{input.value=text;input.dispatchEvent(new Event('input'))},term);
    assert.deepEqual(await page.$$eval('.project-card:not([hidden])',cards=>cards.map(c=>c.id)),['project-'+id],term);
    assert.equal(new URL(page.url()).searchParams.get('find'),term);
   }
  }
  await page.$eval('#work-search',input=>{input.value='not-in-the-catalog';input.dispatchEvent(new Event('input'))});
  assert.ok(await page.$('#no-results:not([hidden])'));
  await page.$eval('#no-results [data-clear]',b=>b.click());
  assert.equal(await page.$eval('#work-search',input=>input.value),'');
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  assert.equal(await page.$('.preview-hint,.preview-label'),null);
  assert.deepEqual(await page.$eval('#projects',grid=>{
    const style=getComputedStyle(grid);
    return [style.gridTemplateColumns.split(' ').length,style.rowGap];
  }),touch?[1,'48px']:[3,'66px']);
  assert.ok(await page.$eval('#explorer',el=>{
    const style=getComputedStyle(el);
    const tab=getComputedStyle(el.querySelector('.tag-tabs button'));
    return style.borderTopWidth==='0px'&&parseFloat(style.paddingTop)>=32&&parseFloat(tab.fontSize)>=16;
  }));
  assert.ok(await page.$$eval('#options button',nodes=>nodes.every(b=>getComputedStyle(b).borderWidth==='0px')));
  assert.equal(await page.$eval('.variant-picker',el=>el.checkVisibility()),false);
  assert.equal(await page.$('#project-index'),null);
  assert.ok(await page.$('.hero + #collection > #explorer:first-child'));
  await page.waitForSelector('#sculpture[data-engine]:not([aria-busy])',{visible:true,timeout:12000});
  const canvas=await page.$('#sculpture');
  const box=await canvas.boundingBox();
  assert.ok(box,'WebGL sculpture is available');
  const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
  const dragging=()=>page.$eval('#sculpture',el=>el.classList.contains('dragging'));
  if(touch){
   const finger=await page.touchscreen.touchStart(x,y);
   await finger.move(x+80,y+3);
   await finger.move(x+80,y+85);
   assert.ok(await dragging());
   await finger.end();
   assert.equal(await page.evaluate(()=>scrollY),0);
   // Wait for native momentum to stop before jumping to the credits.
   const scrolled=page.evaluate(()=>new Promise(resolve=>{
    document.addEventListener('scrollend',()=>resolve(scrollY),{once:true});
   }));
   const swipe=await page.touchscreen.touchStart(x,y);
   await swipe.move(x,y-100);
   await swipe.end();
   assert.ok(await scrolled>0);
  }else{
   await page.mouse.move(x,y);
   assert.equal(await dragging(),false);
   await page.mouse.down();
   await page.mouse.move(x+150,y-80,{steps:4});
   assert.ok(await dragging());
   await page.mouse.move(10,y);
   await page.mouse.up();
   await page.focus('#sculpture');
   await page.keyboard.press('ArrowRight');
   await page.keyboard.press('Home');
   assert.equal(await page.evaluate(()=>scrollY),0);
  }
  assert.equal(await dragging(),false);
  // A closed native disclosure can retain layout boxes under content-visibility.
  const visibleCredits=()=>page.$$eval('#project-credits dt',nodes=>nodes.filter(n=>n.checkVisibility()).length);
  assert.equal(await visibleCredits(),10);
  const summary='.more-credits summary';
  for(const expected of [projects.length,10]){
   await page.$eval(summary,e=>e.scrollIntoView({block:'center',behavior:'instant'}));
   if(touch)await page.tap(summary);else await page.click(summary);
   assert.equal(await visibleCredits(),expected);
  }
  console.log('Sculpture gestures and credit disclosure passed');
  // Exercise lazy-loaded posters and check both links on each card.
  await page.mouse.move(1,1);
  const order=await page.evaluate(async()=>{
    const result=[];
    for(const card of document.querySelectorAll('.project-card')){
      card.scrollIntoView({block:'center',behavior:'instant'});
      const img=card.querySelector('img');
      await img.decode();
      const {left,right,width,height}=card.getBoundingClientRect();
      if(!width||!height||left < -1||right > innerWidth+1||!img.naturalWidth)throw Error('Clipped or missing '+card.id);
      const link=card.querySelector('.artwork-open');
      result.push([link.dataset.work,link.pathname,card.querySelector('.solid-button').pathname,card.id]);
    }
    return result;
  });
  assert.deepEqual(order,projects.map(p=>[p.id,p.variants[0].path,p.variants[0].path,'project-'+p.id]));
  console.log(order.length,'cards, links and posters verified');
  const host='[data-project="jelly"]', button=host+' .artwork-open';
  const started=(id,selector=host)=>page.waitForFunction((host,id)=>{const v=document.querySelector(host+' video');
   return document.querySelectorAll('video').length===1&&v?.currentSrc.includes(id)&&!v.paused&&v.duration===({'fruit-jelly':6,melon:3,aquarium:12,'bukchon-alley':30})[id]&&v.currentTime>.1;
  },{timeout:8000},selector,id);
  const stopped=()=>page.waitForFunction(()=>!document.querySelector('.artwork video'),{timeout:3000});
  await page.$eval(host,e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  const activate=sel=>touch?page.tap(sel):page.click(sel);
  const toggle=async sel=>{
   await page.focus(sel);
   await page.keyboard.press('Space');
  };
  const scrollTo=sel=>page.$eval(sel,e=>e.scrollIntoView({block:'start',behavior:'instant'}));
  const visiblePlaying=()=>page.waitForFunction(()=>{
   const visible=[...document.querySelectorAll('.artwork')].filter(el=>{
    const r=el.getBoundingClientRect();
    return Math.min(innerHeight,r.bottom)-Math.max(0,r.top)>=r.height*.01;
   });
   return visible.length>=2&&visible.length===document.querySelectorAll('video').length&&visible.every(el=>{
    const v=el.querySelector('video');
    return v&&v.muted&&v.loop&&v.playsInline&&!v.paused&&v.currentTime>.1;
   });
  },{timeout:12000});
  await scrollTo('#projects');
  assert.equal(requests.length,0);
  await motion('no-preference');
  await visiblePlaying();
  const first='[data-project="'+projects[0].id+'"]';
  const second='[data-project="'+projects[1].id+'"]';
  await toggle(first+' .artwork-open');
  assert.ok(await page.$eval(first+' video',v=>v.paused));
  assert.ok(await page.$eval(second+' video',v=>!v.paused));
  await scrollTo('#project-'+projects.at(-3).id);
  await visiblePlaying();
  assert.equal(await page.$(first+' video'),null);
  await scrollTo('#projects');
  await page.waitForSelector(second+'.video-ready');
  assert.equal(await page.$(first+' video'),null);
  await toggle(first+' .artwork-open');
  await visiblePlaying();
  await scrollTo('#credits');await stopped();
  await motion('reduce');
  await page.$eval(host,e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  console.log('Visible previews play together, pause separately and unload offscreen');
  // Manual preview remains available to visitors who opt out of autoplay.
  const preview=host+' .preview-toggle';
  await activate(preview);
  await started('fruit-jelly');
  assert.ok(await page.$eval(preview,b=>b.dataset.playing==='true'&&b.ariaLabel===b.dataset.pause));
  await activate(preview);
  await stopped();
  assert.ok(await page.$eval(preview,b=>b.dataset.playing==='false'&&b.ariaLabel===b.dataset.play));
  if(touch){
   const {x,y}=await page.$eval(button,el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}});
   await page.touchscreen.touchStart(x,y);
   await new Promise(r=>setTimeout(r,550));
   await page.touchscreen.touchEnd();
  }
  else{
    await page.hover(host);
    await new Promise(r=>setTimeout(r,350));
    assert.equal(await page.$('.artwork video'),null);
    await toggle(button);
  }
  await started('fruit-jelly');
  assert.ok(await page.$$eval('.work-tags .expand',nodes=>nodes.every(b=>b.textContent==='More')));
  assert.ok(await page.$eval('#project-jelly .expand',b=>getComputedStyle(b,'::after').content.includes('+')));
  await activate('#project-jelly .expand');
  assert.equal(await page.$eval('#project-jelly .expand',b=>b.textContent),'Less');
  await activate('[data-variant=melon]');await stopped();
  await activate('#project-jelly .expand');
  assert.equal(await page.$eval('#project-jelly .expand',b=>b.textContent),'More');
  assert.equal(await page.$eval('.variant-picker',el=>el.checkVisibility()),false);
  assert.ok(await page.$$eval('[data-work=jelly]',links=>links.length===2&&links.every(a=>a.href.includes('melon'))));
  await toggle(button);await started('melon');
  await toggle(button);await stopped();
  const count=async n=>assert.equal(await page.$$eval('.project-card:not([hidden])',a=>a.length),n);
  const tag=t=>activate('#options [data-tag="'+t+'"]');
  const group=n=>activate('.tag-tabs button:nth-child('+n+')');
  const matches=(...terms)=>projects.filter(p=>terms.every(t=>Object.values(p.tags).flat().includes(t))).length;
  await page.$eval('#explorer',e=>e.scrollIntoView({behavior:'instant'}));
  if(process.env.WW_SCREENSHOTS)await page.screenshot({path:process.env.WW_SCREENSHOTS+'/tags-'+touch+'.jpg',quality:90});
  await tag('Water');await group(2);await tag('Observe');await count(matches('Water','Observe'));
  await tag('Create');await count(matches('Water','Observe','Create'));
  assert.equal(await page.$eval('#project-aquarium',card=>card.hidden),false);
  await toggle('#project-aquarium .artwork-open');
  await started('aquarium','[data-project="aquarium"]');
  await activate('#picked [data-remove="Create"]');await stopped();
  await count(matches('Water','Observe'));
  await activate('#explorer [data-clear]');
  await group(3);await tag('Three.js');await tag('Blender');await count(matches('Three.js','Blender'));
  const legacy=new URL(page.url());
  legacy.searchParams.set('q','old search');
  legacy.searchParams.set('view','index');legacy.searchParams.set('match','any');
  await page.goto(legacy.href,{waitUntil:'load'});await count(matches('Three.js','Blender'));
  assert.ok(['q','match','view'].every(key=>!new URL(page.url()).searchParams.has(key)));
  assert.ok(await page.$eval('.work-detail',el=>el.hidden));
  await activate('#explorer [data-clear]');
  await group(4);await tag('WebGPU');await tag('WebGL 2');await count(matches('WebGPU','WebGL 2'));
  await activate('#explorer [data-clear]');
  await group(1);await tag('Architecture');await tag('Night');await tag('Light');
  await count(matches('Architecture','Night','Light'));
  assert.equal(await page.$eval('#project-bukchon-alley',card=>card.hidden),false);
  await toggle('#project-bukchon-alley .artwork-open');
  await started('bukchon-alley','[data-project="bukchon-alley"]');
  await activate('#explorer [data-clear]');await stopped();
  await tag('Food');await count(matches('Food'));
  await activate('#project-jelly .expand');await page.waitForSelector('#detail-jelly:not([hidden])');
  await activate('#project-jelly .work-detail [data-tag="XPBD"]');
  await tag('Snow');await count(0);
  await activate('#no-results [data-clear]');await count(projects.length);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.ok(await page.evaluate(()=>document.activeElement.matches('.tag-tabs [aria-expanded=true]')));
  console.log('Category layout, multi-tag filters, URL restoration and details passed');
  await page.close();
  console.log(touch?'Touch':'Mouse and keyboard','preview playback, variant switch and stop passed');
 }
 // Follow a visitor from each collection into a work, back again and on to the next language.
 const origin='http://127.0.0.1:'+Number(process.argv[2]||4175);
 await Promise.all(languages.map(async (language,i)=>{
  const context=await browser.createBrowserContext(),page=await context.newPage();
  page.on('pageerror',e=>errors.push(language+' '+e.message));
  const words=locales[language],work=translate(projects.find(p=>p.id==='origami'),language),home=homePath(language);
  for(const width of [360,390,820,1280]){
   await page.setViewport({width,height:800});
   await page.goto(origin+home+'?tag=Paper',{waitUntil:'load'});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),language+' '+width);
   // The first screen clips a long headline without widening the page, so measure the words.
   assert.ok(await page.evaluate(()=>{
    const words=document.createRange();words.selectNodeContents(document.querySelector('#hero-title'));
    return words.getBoundingClientRect().right<=innerWidth;
   }),language+' headline at '+width);
   // The brand, the menu and the languages never touch.
   assert.deepEqual(await page.evaluate(()=>{
    const boxes=['#ww-brand','.masthead nav','.languages'].map(s=>[...document.querySelectorAll(s+(s==='#ww-brand'?'':'>a'))].map(a=>a.getBoundingClientRect()));
    const meet=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
    const [brand,menu]=[boxes[0],boxes[1].filter(a=>!boxes[2].some(b=>a.x===b.x&&a.y===b.y))];
    return [...menu,...boxes[2]].filter(box=>meet(box,brand[0])).length+menu.filter(a=>boxes[2].some(b=>meet(a,b))).length;
   }),0,language+' header at '+width);
  }
  const text=s=>page.$eval(s,el=>el.textContent);
  assert.equal(await text('#picked button'),'#'+(words.tags?.Paper??'Paper')+' ×');
  assert.equal(await text('#project-origami h3'),work.title);
  await page.$eval('#project-origami .expand',b=>b.click());
  assert.equal(await page.$eval('#project-origami .expand',b=>b.ariaLabel),words.live.lessAbout.replace('{title}',work.title));
  // A different language may now be open in another tab.
  await page.evaluate(lang=>localStorage.setItem('ww-language',lang),languages[(i+1)%languages.length]);
  await Promise.all([page.waitForNavigation({waitUntil:'load'}),page.$eval('#project-origami .solid-button',a=>a.click())]);
  assert.ok((await page.title()).includes(work.title));
  assert.equal(await text('#ww-title'),work.title);
  assert.equal(await page.$eval('#ww-back',a=>a.ariaLabel),words.frame.back);
  assert.equal(await page.$eval('#ww-open',b=>b.ariaLabel),words.frame.settings);
  await page.waitForSelector('#ww-guide>[lang]');
  // A screen reader picks its voice from the nearest lang attribute. The frame
  // follows the visitor and the controls inside it follow the work.
  assert.deepEqual(await page.evaluate(()=>{
   const voices=selector=>[...new Set([...document.querySelectorAll(selector)].map(el=>el.closest('[lang]').lang))];
   return [voices('#ww-signature *,#ww-open,#ww-fullscreen,#ww-guide,#ww-actions *,#ww-description'),voices('#ww-guide>:not([id^=ww-],.ww-variants)')];
  }),[[language],['en']],'voices');
  await Promise.all([page.waitForNavigation({waitUntil:'load'}),page.$eval('#ww-back',a=>a.click())]);
  assert.equal(new URL(page.url()).pathname+new URL(page.url()).search,home+'?tag=Paper');
  const next=homePath(languages[(i+1)%languages.length]);
  const term=locales.ko.tags.Paper;
  await page.$eval('#work-search',(input,word)=>{input.value=word;input.dispatchEvent(new Event('input'))},term);
  assert.equal(await page.$eval('#project-origami',el=>el.hidden),false);
  await Promise.all([page.waitForNavigation({waitUntil:'load'}),page.$eval(`.languages a[href="${next}"]`,a=>a.click())]);
  const after=new URL(page.url());
  assert.equal(after.pathname,next);
  assert.equal(after.searchParams.get('tag'),'Paper');
  assert.equal(after.searchParams.get('find'),term);
  assert.equal(await page.$eval('#project-origami',el=>el.hidden),false);
  await context.close();
 }));
 // Preserve the collection language on the work and its return link without storage.
 const visitor=await browser.createBrowserContext();
 try{
  const page=await visitor.newPage();
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.evaluateOnNewDocument(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage disabled')}}));
  await page.goto(origin+'/ko/?find=Chromatography',{waitUntil:'domcontentloaded'});
  await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.$eval('#project-chromatography .solid-button',a=>a.click())]);
  assert.equal(await page.$('#ww-guide :is(#ww-travel,.ww-step)'),null);
  assert.equal(await page.$eval('#ww-signature',el=>el.lang),'ko');
  assert.equal(await page.$eval('#ww-back',el=>el.pathname),'/ko/');
  const hint=await page.$eval('#ww-description',el=>el.textContent);
  assert.match(hint,/손가락/);
  assert.doesNotMatch(hint,/휠|키보드|숫자 키|G를/);
 }finally{await visitor.close()}
 // The hero is optional. Even a failed chunk must leave the catalog usable.
 const limited=await browser.createBrowserContext();
 try{
  const page=await limited.newPage();
  let blocked=false;
  page.on('pageerror',error=>errors.push(error.message));
  await page.setRequestInterception(true);
  page.on('request',request=>{
   if(request.resourceType()==='script'&&/\/sculpture[-.]/.test(new URL(request.url()).pathname)){
    blocked=true;
    return request.abort('failed');
   }
   return request.continue();
  });
  await page.goto(origin+'/ko/',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.stage-fallback:not([hidden])',{visible:true,timeout:12000});
  assert.ok(blocked);
  await page.waitForFunction(()=>document.querySelector('.stage-fallback').naturalWidth>0);
  await page.type('#work-search','Skyline');
  await page.waitForFunction(()=>document.querySelector('#project-origami').hidden);
  assert.equal(await page.$eval('#project-skyline',el=>el.hidden),false);
 }finally{await limited.close()}
 console.log('English, Korean and Japanese collections lead into works and back');
}finally{await browser.close()}
assert.deepEqual(errors,[]);
