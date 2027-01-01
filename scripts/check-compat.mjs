// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';
const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu','--mute-audio']});
const site='http://127.0.0.1:'+Number(process.argv[2]||4175);
const works=projects.filter(p=>p.requiresWebGPU);
const issues=[];
async function recording(page,work) {
  await page.waitForFunction(()=>{
    const v=document.querySelector('[data-ww-mode="recording"] video');
    return v?.readyState>=2 && v.duration===12;
  },{timeout:20000});
  const v=await page.$eval('video',e=>({
    src:new URL(e.currentSrc).pathname, width:e.videoWidth, height:e.videoHeight,
    controls:e.controls, inline:e.playsInline, muted:e.muted
  }));
  assert.deepEqual(v,{src:work.variants[0].movie,width:1200,height:800,controls:true,inline:true,muted:true});
  assert.equal(await page.$('canvas, iframe, .ww-dock'),null);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight+1));
}
try {
  assert.deepEqual(works.map(p=>p.id).sort(),['afterglow','kyoto','ocean','pendulum']);
  // Native WebGL works can also start directly in recording mode.
  for(const id of ['world-tree','marble-post','chromatography','gacha-yokocho','plush-parlor','pisa','reefbreak','parallax','handcraft','chameleon','kuroshio','heel-walk','good-dog','small-hours','paragliding','karst','labyrinth','formicarium','dinosaur-museum']){
    const page=await browser.newPage();
    page.on('pageerror',error=>issues.push([id,error.message]));
    try {
      await page.goto(site+projects.find(p=>p.id===id).variants[0].path+'?renderer=recording');
      await page.waitForSelector('video[controls]',{visible:true});
      await page.waitForSelector('#ww-loading',{hidden:true});
      assert.equal(await page.$eval('#ww-tools',node=>node.checkVisibility()),false,id+' live toolbar');
      assert.equal(await page.$eval('#ww-back',node=>node.checkVisibility()),true,id+' gallery link');
      await page.$eval('video',video=>video.play());
      await page.waitForFunction(()=>document.querySelector('video').currentTime>0);
      console.log(id,'native recording controls and playback checked');
    } finally {await page.close()}
  }
  // Check the final gallery HTML, including the discovery fallback added after staging.
  const plain=await browser.newPage();
  try {
    await plain.setJavaScriptEnabled(false);
    for(const id of ['world-tree','chromatography']){
      for(const width of [390,1280]){
        await plain.setViewport({width,height:800});
        await plain.goto(site+projects.find(p=>p.id===id).variants[0].path,{waitUntil:'load'});
        assert.equal(await plain.$eval('#ww-loading',el=>getComputedStyle(el).display),'none');
        assert.ok(await plain.$eval('video',v=>{
          const rect=v.getBoundingClientRect();
          return v.controls && rect.width>0 && rect.height>0 &&
            document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2)===v;
        }),id+' recording must be unobstructed without JavaScript at '+width+'px');
      }
    }
    console.log('No-script video controls checked at phone and desktop sizes');
  } finally { await plain.close() }
  // A slow first frame may arrive after window.load without changing any
  // observed class or hidden attribute. Exercise both orders deterministically.
  for(const late of [true,false]){
    const music=await browser.newPage();
    try {
      await music.goto(site+'/robots.txt',{waitUntil:'load'});
      const state=await music.evaluate(async late=>{
        const {bindMusic}=await import('/experiments/shared/music.js');
        const overlay=document.createElement('div');
        overlay.dataset.wwLoading='';
        if(late)document.body.append(overlay);
        const button=document.createElement('button');
        button.ariaPressed='true';
        const plays=[];
        window.Audio=class {
          constructor(src){this.src=src;this.paused=true}
          pause(){this.paused=true}
          async play(){this.paused=false;plays.push(this.src.split('/').pop())}
        };
        bindMusic('aquarium',button);
        const before=plays.length;
        overlay.remove();
        document.dispatchEvent(new Event('ww-first-frame'));
        const count=plays.length;
        button.ariaPressed='false';
        await Promise.resolve();
        button.ariaPressed='true';
        await Promise.resolve();
        return [before,count,plays];
      },late);
      assert.deepEqual(state,[late?0:2,2,['aquarium.mp3','bubbles.mp3','aquarium.mp3','bubbles.mp3']]);
    } finally { await music.close() }
  }
  console.log('Music follows the first frame before and after load');
  const palace=await browser.newPage();
  try {
    await palace.evaluateOnNewDocument(()=>{
      const context=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==='webgl2'?null:context.call(this,type,...args);
      };
    });
    await palace.goto(site+'/experiments/gyeongbokgung/index.html');
    await palace.waitForSelector('#stage[data-renderer=video] #ww-player >>> .start',{visible:true});
    assert.equal(await palace.$('#palace-view'),null);
    await palace.click('#ww-player >>> .start');
    await palace.waitForFunction(()=>document.querySelector('video#film').currentTime>.2);
    console.log('Palace video fallback checked without WebGL 2');
  } finally {await palace.close()}
  for(const work of works) {
    const page=await browser.newPage();
    const requests=[];
    page.on('pageerror',e=>issues.push([work.id,e.message]));
    page.on('request',r=>requests.push(r.url()));
    page.on('response',r=>{if(r.status()>=400)issues.push([work.id,r.url()])});
    try {
      await page.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
      await page.setViewport({width:1200,height:800});
      await page.goto(site+work.variants[0].path);
      await recording(page,work);
      await page.waitForFunction(()=>document.querySelector('video').currentTime>.05);
      // Recorded fallbacks expose native playback controls and no scene settings.
      assert.equal(await page.$eval('#ww-open',el=>el.getClientRects().length),0);
      await page.$eval('video',v=>v.pause());
      await page.keyboard.press('Escape');
      assert.ok(await page.$eval('video',v=>v.paused));
      await page.$eval('video',v=>v.play());
      await page.waitForFunction(()=>!document.querySelector('video').paused);
      await page.setViewport({width:375,height:785});
      await recording(page,work);
      const modulePath=await page.$eval('script[data-advanced]',s=>new URL(s.dataset.advanced,document.baseURI).href);
      assert.ok(!requests.some(url=>url===modulePath||url.includes('/pendulum-runtime/')||url.includes('/shared/compat.')));
      console.log(work.id,'recording, hidden gear and playback checked without WebGPU');
    }finally{await page.close()}
  }
  // Adapter rejection after the authored renderer has started should not loop.
  const page=await browser.newPage();
  page.on('pageerror',e=>issues.push(['adapter rejection',e.message]));
  const work=works.find(w=>w.id==='afterglow');
  await page.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'gpu',{value:{requestAdapter:async()=>null}}));
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(site+work.variants[0].path,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-ww-mode="recording"] video');
  await recording(page,work);
  assert.equal(new URL(page.url()).searchParams.get('renderer'),'recording');
  assert.ok(await page.$eval('video',v=>v.paused&&!v.autoplay));
  assert.equal(await page.$eval('.ww-film-note a',a=>a.href),site+work.variants[0].path);
  console.log('Adapter failure, retry link and reduced motion checked');
  await page.close();
} finally {await browser.close()}
assert.deepEqual(issues,[]);
