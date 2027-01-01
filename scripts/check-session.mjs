// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Run against a built preview with node scripts/check-session.mjs 4175 [id ...]
// Check actual button presses and PNG pixels, including a paused WebGL drawing buffer.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';
import {menuWorks,silentWorks} from '../projects/shared/work-menu.js';
import {sheetWorks} from '../projects/shared/work-sheet.js';

const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));
const [port='4175',...ids]=process.argv.slice(2);
const queue=projects.flatMap(p=>p.variants).filter(v=>!ids.length||ids.includes(v.id));
assert.ok(queue.length,'No matching works');
const noPhoto=new Set(['dearly','motion-reel','crawler']);
const player=new Set(['jiwon-cafe','gyeongbokgung','harbor','koenji','golden-temple','canopy','lightning',
  'abduction','last-train','watershed','kyoto','christmas','pendulum','foliage','cocoon','membrane',
  'crawler','chroma','origami','cassette','quarks-to-cosmos','moonlit-river','fog-mountain','bukchon-alley',
  'marble-post','world-tree','skyline','gacha-yokocho','plush-parlor','parallax','handcraft','heel-walk','karst']);
const manuals={
  'gacha-yokocho':'#sheet','plush-parlor':'#guide',handcraft:'#dialog',chameleon:'#chameleon-guide',parallax:'#panel',pisa:'#sheet',reefbreak:'#guideSheet',
  'world-tree':'#notes','studio-8277':'#manual','marble-post':'#guideSheet',
  'skyline':'#guide',chromatography:'#dialog',
};
// Motion Reel uses the player's own speaker when a film opens.
const silent=new Set(['motion-reel']);
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu','--mute-audio']});
const issues=[];
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const totals={works:0,photos:0,playback:0,sound:0};

async function verify({id,path},idle=false){
  const context=await browser.createBrowserContext();
  const page=await context.newPage();
  page.on('pageerror',error=>issues.push([id,error.message]));
  try{
    if(idle)await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    await page.setViewport({width:1040,height:692});
    await page.evaluateOnNewDocument(()=>{
      localStorage.setItem('ww-language','ja');
      window.photos=[];
      const original=HTMLAnchorElement.prototype.click;
      // Read the download before the work revokes the URL. Keep the test out of Downloads.
      HTMLAnchorElement.prototype.click=async function(){
        if(!this.download)return original.call(this);
        try{
          const blob=await fetch(this.href).then(response=>response.blob());
          const image=await createImageBitmap(blob);
          const canvas=document.createElement('canvas');
          canvas.width=canvas.height=40;
          const ctx=canvas.getContext('2d');
          ctx.drawImage(image,0,0,40,40);
          const pixels=new Uint32Array(ctx.getImageData(0,0,40,40).data.buffer);
          window.photos.push({name:this.download,colors:new Set(pixels).size,width:image.width,height:image.height});
          image.close();
        }catch(error){window.photos.push({error:error.message})}
      };
    });
    await page.goto('http://127.0.0.1:'+Number(port)+path,{waitUntil:'domcontentloaded',timeout:90000});
    await page.waitForFunction(()=>!document.getElementById('ww-loading'),{timeout:90000});
    if(await page.evaluate(()=>document.body.dataset.wwMode==='recording')){
      console.log(id,'recorded fallback, covered by check-compat');
      return;
    }
    await wait(450);
    const label=selector=>page.$eval(selector,el=>el.ariaLabel);
    if(id==='quarantine'){
      assert.equal(await page.$('#pause,#ww-description,#halt'),null);
      assert.ok(await page.$('#ww-guide #ward-menu .keys'));
      assert.equal(await page.$eval('#ww-game-start',b=>b.offsetWidth),194);
      assert.ok(await page.$('#swap'));
    }
    assert.equal(await label('#ww-open'),'設定');
    assert.equal(!!await page.$('#ww-camera'),!noPhoto.has(id),'Camera availability');
    assert.equal(!!await page.$('#ww-play'),player.has(id),'Playback availability');
    assert.equal(!!await page.$('#ww-sound'),!silent.has(id),'Audio availability');
    async function take(key){
      if(noPhoto.has(id))return;
      const n=await page.evaluate(()=>window.photos.length);
      assert.equal(await label('#ww-camera'),'写真を保存');
      if(key){
        await page.focus('#ww-camera');
        await page.keyboard.press(key);
      }else await page.click('#ww-camera');
      await page.waitForFunction(n=>window.photos.length>n,{timeout:12000},n);
      const photo=await page.evaluate(n=>window.photos[n],n);
      assert.ok(photo.colors>1&&photo.width>100&&photo.height>100,JSON.stringify(photo));
      assert.match(photo.name,/\.png$/i);
      totals.photos++;
    }
    if(idle){
      if(id==='bloom'){
        await page.$eval('#transform',button=>button.click());
        await page.waitForSelector('body.qr-mode');
      }
      // Allow transitions and physics to settle, then save the actual pixels.
      await wait(id==='citrus'||id==='melon'?4200:1600);
      await take();
      console.log(id,'idle PNG OK');
      return;
    }
    assert.equal(await page.$('#ww-guide :is(#ww-travel,.ww-step)'),null);
    if(menuWorks.has(id)){
      const bar=await page.evaluate(()=>Array.from(document.querySelectorAll('#ww-tools button:not([hidden])'),b=>b.id));
      const full=await page.evaluate(()=>document.fullscreenEnabled);
      assert.deepEqual(bar,[...(player.has(id)?['ww-play']:[]),...(silentWorks.has(id)?[]:['ww-sound']),'ww-camera',...(full?['ww-fullscreen']:[]),'ww-open']);
      if(full)assert.equal(await page.$eval('#ww-fullscreen',b=>b.dataset.wwIcon),'frame-out');
      assert.equal(await page.$('#ww-guide #ww-fullscreen'),null);
      const guide=await page.$('#ww-guide');
      const readMenu=async()=>{
        await page.waitForSelector('#ww-guide[open]',{visible:true,timeout:3500});
        assert.ok(await guide.evaluate(g=>g.open && document.querySelectorAll('dialog[open]').length===1));
        assert.equal(await label('#ww-open'),'設定');
        return guide.evaluate(g=>g.innerText);
      };
      await page.keyboard.press('Escape');
      const viaKey=await readMenu();
      if(id==='karst')assert.ok(await page.$('#ww-part-notes:not([hidden]) #entries'));
      await page.keyboard.press('Escape');
      await page.waitForSelector('#ww-guide[open]',{hidden:true,timeout:3500});
      await page.click('#ww-open');
      assert.equal(await readMenu(),viaKey);
      assert.ok(await page.$eval('#ww-actions [data-ww-close]',button=>{
        const style=getComputedStyle(button);
        return button.offsetWidth>=44 && button.offsetHeight>=44 &&
          style.borderWidth==='0px' && style.backgroundColor==='rgba(0, 0, 0, 0)';
      }),'Close should show only the X while keeping a 44px target');
      assert.equal(await page.$eval('#ww-main',a=>a.textContent),'メイン');
      assert.ok(await page.evaluate(()=>document.getElementById('ww-main').href===document.getElementById('ww-back').href));
      if(silentWorks.has(id))assert.equal(await page.$('#ww-volume'),null,'A silent work has no volume');
      else{
      assert.equal((await page.$$('#ww-guide #ww-volume')).length,1);
      assert.equal(await page.$eval('#ww-volume',e=>e.labels[0].textContent),'音量');
      if(id==='karst'){
        assert.ok(await page.$('#ww-part-notes:not([hidden]) #entries'));
        await page.click('.ww-tabs [data-part=settings]');
      }
      // A new maze comes first there, so the volume is on the second tab.
      if(id==='labyrinth')await page.click('.ww-tabs [data-part=settings]');
      await page.focus('#ww-volume');
      await page.keyboard.press('Home');
      assert.equal(await page.$eval('#ww-volume-row output',o=>o.value),'0%');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.$eval('#ww-volume-row output',o=>o.value),'1%');
      assert.equal(await page.evaluate(()=>localStorage.getItem('ww-volume-'+document.body.dataset.wwWork)),'1');
      await page.keyboard.press('End');
      }
      await page.click('[data-ww-close]');
      await page.waitForSelector('#ww-guide[open]',{hidden:true,timeout:3500});
    }
    if(id==='tension'){
      assert.equal(await page.$('#ww-guide :is(#ww-description,#readout)'),null);
      assert.equal((await page.$$('#ww-guide button.weather')).length,4);
      const cursor=()=>page.$eval('#scene',canvas=>getComputedStyle(canvas).cursor);
      await page.mouse.move(512,336);
      assert.equal(await cursor(),'grab');
      for(const button of ['left','right']){
        await page.mouse.down({button});
        await page.mouse.move(517,338);
        assert.equal(await cursor(),'grabbing');
        await page.mouse.up({button});
        assert.equal(await cursor(),'grab');
      }
    }
    if(id==='ocean'){
      assert.equal(await page.$('#ww-guide :is(#ww-description,#pause)'),null);
      assert.equal((await page.$$('#ww-guide #settings input[type=range]')).length,5);
      await page.keyboard.press('h');
      await page.waitForSelector('#ww-guide[open]',{timeout:2500});
      await page.keyboard.press('h');
      await page.waitForSelector('#ww-guide[open]',{hidden:true,timeout:2500});
    }
    await take();
    if(['chameleon','kuroshio','reefbreak','karst','labyrinth','formicarium'].includes(id)){
      const expected=['ww-sound','ww-camera'];
      if(id==='karst')expected.unshift('ww-play');
      if(id==='reefbreak')expected.unshift('ww-view');
      if(await page.evaluate(()=>document.fullscreenEnabled))expected.push('ww-fullscreen');
      expected.push('ww-open');
      assert.deepEqual(await page.$$eval('#ww-tools button',buttons=>buttons.map(b=>b.id)),expected);
      assert.equal(await page.$eval('#ww-sound',b=>b.ariaPressed),'true','First click enables the soundtrack');
    }
    if(id==='karst'){
      const marker=()=>page.$eval('#pin',node=>node.style.left);
      const moving=previous=>page.waitForFunction(
        x=>document.querySelector('#pin').style.left!==x,{timeout:15000},previous);
      const start=await marker();
      await page.click('#ww-play');
      await moving(start);
      await page.click('#ww-open');
      await page.waitForSelector('#ww-guide[open]');
      const pausedAt=await marker();
      await wait(700);
      assert.equal(await marker(),pausedAt,'The cave tour must stop while reading settings');
      await page.keyboard.press('Escape');
      await moving(pausedAt);
      await page.click('#ww-play');
    }
    if(id==='afterglow'){
      assert.equal(await label('#map'),'ルートマップ');
      await page.click('#map');
      await page.waitForSelector('#route',{visible:true,timeout:3000});
      await page.keyboard.press('g');
      assert.equal(await page.$eval('#route',r=>r.hidden),true);
      await page.keyboard.down('Space');
      await page.waitForFunction(()=>Number(document.querySelector('#speed strong').textContent)>0,{timeout:6000});
      await page.keyboard.up('Space');
      await page.keyboard.press('p');
      assert.ok(await page.$('main:not(.playing)'));
      await page.click('#cruise');
      await page.waitForSelector('main.playing #cruise[aria-pressed=true]',{timeout:3000});
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.$eval('#cruise',b=>b.ariaPressed),'false');
    }
    if(player.has(id)){
      const [play,pause]=id==='skyline'?['自動回転','回転を停止']:['再生','一時停止'];
      const toggle=async expected=>{
        await page.click('#ww-play');
        await page.waitForFunction(text=>document.querySelector('#ww-play').ariaLabel===text,{timeout:6000},expected);
      };
      if(await label('#ww-play')===play)await toggle(pause);
      assert.equal(await label('#ww-play'),pause);
      if(id==='pendulum'){
        // Deliver real key events inside the scene, where the native handler runs.
        await page.focus('iframe');
        for(const expected of [play,pause]){
          await page.keyboard.press('Space');
          await page.waitForFunction(text=>document.querySelector('#ww-play').ariaLabel===text,{timeout:3000},expected);
        }
      }
      await wait(600);
      await toggle(play);
      await wait(250);
      await take();
      if(id==='canopy'){
        // The scene also uses both activation keys to toggle flight.
        for(const key of ['Enter','Space']){
          await take(key);
          assert.equal(await label('#ww-play'),play,key+' must leave the flight paused');
        }
      }
      totals.playback++;
    }
    if(id==='paragliding'){
      const state=()=>page.evaluate(()=>document.body.dataset.state);
      assert.equal(await page.$('#ww-play,#recenter,#perspective,#light'),null);
      assert.ok(await page.evaluate(()=>document.getElementById('locations').getBoundingClientRect().bottom<=
        document.querySelector('.gauges').getBoundingClientRect().top+2),'The launch site sits above the instruments');
      await page.click('#go');
      await page.waitForFunction(()=>document.body.dataset.state==='playing');
      await page.keyboard.press('Space');
      assert.equal(await state(),'paused');
      assert.equal(await page.$eval('#go span',el=>el.textContent),'飛行再開');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#ww-guide[open]',{timeout:3000});
      for(const [group,index] of [['#views',0],['#suns',2],['#views',1],['#suns',0]]){
        const choice=(await page.$$(group+' button'))[index];
        await choice.click();
        assert.equal(await choice.evaluate(b=>b.ariaPressed),'true');
        assert.equal((await page.$$(group+' button[aria-pressed=true]')).length,1);
      }
      await page.keyboard.press('Escape');
      await page.waitForSelector('#ww-guide[open]',{hidden:true,timeout:3000});
      assert.equal(await state(),'paused');
    }
    if(id==='formicarium')assert.equal(await page.$('#ww-play,#pause'),null,'The nest never stops');
    if(!silent.has(id)){
      const initial=await label('#ww-sound');
      if(id==='quarantine'){
        await page.keyboard.press('?');
        await page.waitForSelector('#ww-guide[open]',{timeout:3500});
        await page.keyboard.press('Escape');
        assert.equal(await label('#ww-sound'),initial);
        assert.equal(await page.$eval('#controls #sound',b=>b.ariaPressed),String(initial==='音を消す'));
      }
      assert.ok(['音を消す','音を出す'].includes(initial),initial);
      for(const text of [initial==='音を消す'?'音を出す':'音を消す',initial]){
        await page.click('#ww-sound');
        await page.waitForFunction(text=>{
          const b=document.querySelector('#ww-sound');
          return b.ariaLabel===text&&b.ariaPressed===String(text==='音を消す');
        },{timeout:5000},text);
      }
      totals.sound++;
    }
    for(const width of [390,360,320]){
      await page.setViewport({width,height:768});
      await wait(110);
      const missing=await page.evaluate(()=>{
        const nav=document.getElementById('ww-signature').getBoundingClientRect();
        const tools=document.getElementById('ww-tools').getBoundingClientRect();
        const controls=[...document.querySelectorAll('#ww-tools button,#ww-signature a')];
        const blocked=controls.filter(node=>{
          const b=node.getBoundingClientRect();
          return b.width&&!node.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
        }).map(node=>node.id||node.rel);
        if(!tools.width||!nav.width||tools.left<nav.right+2)blocked.push('toolbar bounds');
        return blocked;
      });
      assert.deepEqual(missing,[],width+'px toolbar '+missing.join(', '));
    }
    if(id==='studio-8277'){
      // Number keys select a view directly, even when the floor plan is closed.
      await page.keyboard.press('9');
      await page.waitForFunction(()=>document.querySelector('#caption strong').textContent==='AIBオフィス',{timeout:3000});
    }
    if(id==='chromatography'){
      await page.click('#studies');
      await page.click('#gallery-settings');
    }
    else await page.click('#ww-open');
    const settings=id==='reefbreak'?'#pauseSheet':'#ww-guide';
    await page.waitForSelector(settings+'[open]',{visible:true});
    await wait(180);
    assert.ok(await page.$eval(settings,g=>g.scrollWidth<=g.clientWidth+2),'Narrow settings overflow');
    if(sheetWorks.has(id)){
      // Everything belongs in this one window, whichever part is showing.
      assert.equal(await page.$('#ww-manual'),null);
      const tabs=await page.$$('.ww-tabs button');
      for(const tab of tabs.length?tabs:[null]){
        if(tab){
          await tab.click();
          assert.equal(await tab.evaluate(b=>b.ariaPressed),'true');
          assert.ok(await tab.evaluate(b=>b.offsetHeight>=44));
        }
        assert.equal((await page.$$('dialog[open]')).length,1);
        assert.equal(await page.$$eval('.ww-own',all=>all.filter(p=>p.offsetHeight>60).length),1);
        assert.ok(await page.$eval('#ww-guide',g=>g.scrollWidth<=g.clientWidth+2),'A settings tab overflows');
        // The maze itself is written in Korean.
        if(id!=='labyrinth'){
          const korean=await page.$$eval('.ww-own :is(label,button,h3,b)',nodes=>nodes
            .filter(n=>n.offsetHeight&&!n.closest('#credits,#sources')&&!n.querySelector('option[value=ko]')&&/[가-힣]/u.test(n.innerText)).map(n=>n.innerText));
          assert.deepEqual(korean,[],'Japanese settings');
        }
      }
      await page.keyboard.press('Escape');
      await page.waitForSelector('#ww-guide[open]',{hidden:true});
      await page.keyboard.press('?');
      await page.waitForSelector('#ww-guide[open]',{visible:true});
      if(id==='jiwon-cafe'){
        // The fixed portrait offers settings and dialogue only. ? returns to settings.
        assert.deepEqual(await page.$$eval('.ww-tabs button',buttons=>buttons.map(b=>b.dataset.part)),['settings','dialogue']);
        assert.ok(await page.$('#ww-part-settings:not([hidden]) #ww-volume'));
        assert.ok(await page.$('#ww-part-dialogue[hidden] #clips #allLines'));
        assert.deepEqual(await page.$$eval('#clips button:not(#allLines)',buttons=>buttons.map(b=>b.textContent.trim())),
          Array.from({length:10},(_,i)=>String(i+1).padStart(2,'0')));
      }else if(tabs.length)assert.ok(await page.$eval('#ww-part-help',p=>!p.hidden),'? opens the instructions');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#ww-guide[open]',{hidden:true});
      if(id==='labyrinth'){
        assert.equal(await page.$('#new,#help,#objective,#hud .seal'),null);
        await page.click('#ww-open');
        await page.click('.ww-tabs [data-part=generate]');
        await page.click('#sizes [data-size="10"]');
        await page.type('#seed','4242');
        await page.keyboard.press('Enter');
        await page.waitForSelector('#ww-guide[open]',{hidden:true});
        await page.waitForFunction(()=>!document.querySelector('#hud').hidden&&document.querySelector('#loader').hidden,{timeout:60000});
        await page.keyboard.press('5');
        await page.waitForSelector('#panel[open] #chart',{visible:true});
        assert.match(await page.$eval('#chart .code',p=>p.textContent),/^미궁 번호 10-4242$/);
        await page.keyboard.press('Escape');
        await page.waitForSelector('#panel[open]',{hidden:true});
      }
      if(id==='karst'){
        await page.keyboard.press('n');
        await page.waitForSelector('#ww-guide[open] #entries article',{visible:true});
        await page.keyboard.press('Escape');
        await page.waitForSelector('#ww-guide[open]',{hidden:true});
      }
      if(id==='formicarium'){
        await page.click('#ww-open');
        await page.click('.ww-tabs [data-part=help]');
        await page.click('#browse');
        await page.waitForSelector('#ww-guide[open]',{hidden:true});
        await page.waitForSelector('#specimen',{visible:true,timeout:5000});
      }
      await page.click('#ww-open');
      await page.waitForSelector('#ww-guide[open]',{visible:true});
    }
    if(id==='labyrinth'){
      for(const field of ['music','brightness','sensitivity','quality','gems','bob','lock']){
        assert.ok(await page.$('#ww-guide[open] #'+field),field+' missing from maze settings');
      }
      assert.equal(await page.$('#panel[open]'),null);
      await page.keyboard.press('p');
      await page.waitForSelector('#ww-guide[open]',{hidden:true});
      await page.keyboard.press('5');
      await page.waitForSelector('#panel[open] #chart',{visible:true});
      await page.keyboard.press('Escape');
      await page.waitForSelector('#panel[open]',{hidden:true});
      assert.equal(await page.$('#ww-guide[open]'),null);
      // The map must not blank the parts that now live in the settings window.
      await page.click('#ww-open');
      for(const part of ['generate','settings','help']){
        await page.click(`.ww-tabs [data-part=${part}]`);
        assert.ok(await page.$eval('#ww-part-'+part,n=>n.offsetHeight>60),part+' is empty after the map');
      }
      await page.keyboard.press('Escape');
      await page.waitForSelector('#ww-guide[open]',{hidden:true});
    }
    if(manuals[id]){
      const selector=manuals[id]+'[open]';
      if(id==='chromatography'){
        await page.keyboard.press('Escape');
        await page.click('#studies');
        await page.click('#help');
      }else await page.click(id==='reefbreak'?'#helpPaused':'#ww-manual');
      await page.waitForSelector(selector,{visible:true,timeout:4000});
      await wait(150);
      assert.equal(await page.$('#ww-guide[open]'),null);
      assert.ok(await page.$eval(selector,d=>/[ぁ-んァ-ヶ]/u.test(d.innerText)&&d.scrollWidth<=d.clientWidth+2),'Japanese help sheet should fit at 320px');
    }
    totals.works++;
    console.log(id,'session OK');
  }catch(error){issues.push([id,error.stack.split('\n').slice(0,4).join(' ')])}
  finally{await context.close()}
}
try{
  const idle=queue.filter(v=>['aquarium','pond','bloom','foil','citrus','melon'].includes(v.id));
  await Promise.all([1,2].map(async()=>{while(queue.length)await verify(queue.shift())}));
  for(const variant of idle)await verify(variant,true);
}finally{await browser.close()}
console.log('Sessions checked',totals);
assert.deepEqual(issues,[]);
