// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';
const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));
// Headless Chromium on Linux may start without a pointing device. This
// desktop pass tests :hover, including the hit area outside the visible logo.
const browser=await puppeteer.launch({executablePath:findChrome(),defaultViewport:null,args:[
  '--enable-gpu','--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4',
]});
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
   const client=await page.createCDPSession();
   for(const [width,height] of [[1200,800],[390,844]]){
    // setViewport also resets pointer emulation, losing the mouse above.
    await client.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:width===390?2:1,mobile:false});
    if(width===390)await client.send('Emulation.setTouchEmulationEnabled',{enabled:true});
    if(width===1200){
     await page.goto('http://127.0.0.1:'+port+path,{waitUntil:'domcontentloaded',timeout:60000});
     if(id==='aquarium')await page.waitForSelector('#tank-controls:not([hidden])',{timeout:60000});
     if(id==='golden-temple')await page.waitForFunction(()=>window.__READY&&document.querySelector('#controls button'),{timeout:180000});
     if(['harbor','shabon','skyglider','ocean'].includes(id))await page.waitForFunction(()=>document.getElementById('loading')?.hidden||!!document.querySelector('[data-ww-mode=recording] video'),{timeout:60000});
     await page.waitForFunction(()=>document.body.dataset.wwMode==='recording' ||
       (!document.getElementById('ww-loading') && document.querySelector(document.body.dataset.wwWork==='chromatography'?'.sheet-fullscreen':'#ww-open')?.getClientRects().length),
       {timeout:90000});
    }
    await new Promise(r=>setTimeout(r,width===390?330:780));
    await page.waitForFunction(()=>![...document.querySelectorAll('[data-ww-loading],#loading')].some(el=>
      el.checkVisibility({opacityProperty:true,visibilityProperty:true}) && el.getBoundingClientRect().height>innerHeight*.75
    ),{timeout:60000});
    if(id==='pendulum')await page.waitForFunction(()=>
      document.body.dataset.wwMode==='recording' || document.querySelector('iframe')?.contentDocument?.body?.classList.contains('loading')===false,
      {timeout:60000});
    if(dir)await page.screenshot({path:dir+'/'+id+width+'.jpg',quality:88});
    if(['tension','cocoon','membrane','cd-collection','whiteout'].includes(id)){
      assert.equal(await page.$('#chrome header #readout'),null,'Scene status overlaps the signature');
    }
    if(['whiteout','shabon','quarantine','skyglider'].includes(id)){
      await page.waitForSelector('#ww-game-start',{visible:true,timeout:5000});
      assert.ok(await page.$eval('#ww-game-start',el=>{
        const r=el.getBoundingClientRect();
        return el.textContent==='START'&&Math.abs(r.left+r.width/2-innerWidth/2)<2&&Math.abs(r.top+r.height/2-innerHeight/2)<2;
      }),'Start must be centered');
    }
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#ww-signature a')].filter(link=>{
      const r=link.getBoundingClientRect();
      return r.right>innerWidth||document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)!==link;
    }).map(link=>link.textContent)),[],'Every link in the signature can be reached');
    const logoOnly=()=>page.$eval('#ww-back',link=>
      link.parentElement.getBoundingClientRect().width===46 && !link.textContent.trim() &&
      !!link.ariaLabel && !link.title && getComputedStyle(link.querySelector('#ww-brand'),'::before').maskImage.includes('mark.svg'));
    assert.ok(await logoOnly(),'Only the logo is visible');
    if(width===1200){
      // Approach from just outside the visible circle.
      const mark=await page.$eval('#ww-brand',el=>{
        const r=el.getBoundingClientRect();
        return {x:r.right+7,y:r.top+r.height/2};
      });
      await page.mouse.move(mark.x,mark.y);
      await page.waitForFunction(()=>{
        const link=document.querySelector('#ww-back'),label=getComputedStyle(link,'::after');
        return label.opacity==='1' && label.content.includes(link.ariaLabel) &&
          link.getBoundingClientRect().width>100 && link.getBoundingClientRect().height===44;
      },{timeout:3000});
      await page.mouse.move(0,0);
      await page.waitForFunction(()=>document.querySelector('#ww-signature').getBoundingClientRect().width===46,{timeout:3000});
      // Leaving the logo over Harbor's canvas reveals its camera strip for 2.4s.
      if(id==='harbor'){
        await page.waitForFunction(()=>getComputedStyle(document.querySelector('#harbor-cameras')).opacity==='0',{timeout:4000});
      }
    }
    if(id==='gyeongbokgung'){
      await page.waitForSelector('#ww-player >>> .start',{visible:true});
      assert.equal(await page.$eval('#stage',el=>el.dataset.renderer),'webgl');
      assert.ok(await page.$eval('#palace-view',el=>el.width>0&&el.height>0));
      assert.equal(await page.$('video'),null,'The recording is only a fallback');
      assert.equal(await page.$eval('#ww-player >>> .start',button=>button.textContent.trim()),'START');
      assert.equal(await page.$('#palace-return'),null);
      const exploring=()=>page.$('#palace-view[data-exploring]').then(Boolean);
      await page.waitForSelector('#palace-archive');
      await page.click('#ww-open');
      await page.waitForSelector('#palace-archive .archive-strip button',{visible:true});
      assert.equal(await page.$$eval('#palace-archive .archive-strip button',async buttons=>{
        await Promise.all(buttons.map(b=>b.querySelector('img').decode()));
        return buttons.length;
      }),10);
      assert.match(await page.$eval('.plate-index',el=>el.textContent),/북악산/);
      assert.equal(await page.$eval('#plate-place',el=>el.textContent),'Below Bugaksan');
      await page.click('#palace-archive .archive-strip button:nth-child(2)');
      assert.match(await page.$eval('.plate-index',el=>el.textContent),/근정문/);
      assert.ok(await page.$eval('#film',el=>el.paused),'Reading before START must not start playback');
      if(width===390){
        await page.click('.plate-play');
        await page.waitForSelector('#ww-guide:not([open])');
        await page.waitForFunction(()=>{
          const film=document.querySelector('#film');
          return !film.paused&&!film.seeking&&film.currentTime>=6&&film.currentTime<9;
        },{timeout:5000});
        assert.ok(!await exploring());
        assert.ok(await page.$eval('#ww-player',el=>el.shadowRoot.querySelector('.bar').hidden),'No timeline');
        await page.click('#ww-play');
        await page.waitForSelector('#palace-view[data-exploring]');
        const left=await page.$eval('#film',el=>el.currentTime);
        await page.waitForFunction(t=>document.querySelector('#film').currentTime>t+1,{},left);
        assert.equal(await page.$eval('#ww-play',el=>el.dataset.wwIcon),'play');
        await page.click('#ww-play');
        await page.waitForSelector('#palace-view:not([data-exploring])');
        assert.ok(await page.$eval('#film',(el,t)=>!el.paused&&Math.abs(el.currentTime-t)<.9,left),'Resume where the tour was left');
        await page.mouse.move(140,330);
        await page.mouse.down();
        await page.mouse.move(195,350,{steps:5});
        await page.mouse.up();
        await page.waitForSelector('#palace-view[data-exploring]');
        // Up above the palace, down to a place in the picture, up again and back to the tour.
        await page.waitForSelector('#ww-bird:not([hidden])[data-ww-icon=map-trifold]');
        await page.click('#ww-bird');
        await page.waitForSelector('#palace-view[data-exploring=bird]');
        await page.waitForSelector('#ww-bird[data-ww-icon=walker]');
        await new Promise(resolve=>setTimeout(resolve,3600));
        await page.mouse.click(190,480);
        await page.waitForSelector('#palace-view[data-exploring=true]',{timeout:9000});
        await page.keyboard.press('KeyV');
        await page.waitForSelector('#palace-view[data-exploring=bird]');
        await page.keyboard.press('Space');
        await page.waitForSelector('#palace-view:not([data-exploring])');
        assert.ok(await page.$eval('#ww-bird',el=>el.hidden));
      } else {
        await page.click('#ww-guide [data-ww-close]');
        await page.waitForSelector('#ww-guide:not([open])');
      }
      assert.ok(await page.evaluate(()=>!document.getElementById('film').controls&&
        ['ww-title','ww-brand','ww-back'].every(key=>getComputedStyle(document.getElementById(key)).color==='rgb(255, 255, 255)')));
    }
    if (id==='christmas') {
      const language = await page.$('#language');
      assert.ok(await language.evaluate(el => {
        const rect=el.getBoundingClientRect();
        return el.querySelector('svg') && Math.abs(rect.x+rect.width/2-innerWidth/2)<2 && rect.y>innerHeight/2;
      }), 'Language switch must be centered near the bottom');
      for(const label of ['EN','KO']){
        await language.click();
        assert.equal(await language.evaluate(el=>el.textContent.trim()),label);
      }
    }
    if(id==='studio-8277'){
      assert.equal(await page.$('#studio-toolbar [data-ww-icon]'),null,'Keep the studio’s own controls');
      assert.ok(await page.evaluate(()=>document.querySelector('#ww-back').getBoundingClientRect().bottom <=
        document.querySelector('#studio-toolbar nav').getBoundingClientRect().top ||
        document.querySelector('#ww-signature').getBoundingClientRect().right <= document.querySelector('#studio-toolbar nav').getBoundingClientRect().left));
      await page.click('#heat');
      await page.waitForSelector('#thermal:not([hidden])');
      await page.click('.counts [data-case=base]');
      assert.equal(await page.$('.fan-mark'),null);
      await page.click('.counts [data-case=pair]');
      assert.equal((await page.$$('.fan-mark')).length,2);
      await page.click('.warmest');
      assert.equal((await page.$$('.placement')).length,3);
      assert.ok(await page.$eval('#thermal',el=>el.scrollWidth<=el.clientWidth));
      await page.click('.view');
      assert.ok(await page.$('#orbit[aria-pressed=true]'));
      assert.ok(await page.$('#air[hidden]'));
      await page.click('#heat');
      await page.click('.live');
      // The solver starts in a worker; wait until it has preheated the rooms for a few seconds.
      await page.waitForFunction(()=>document.querySelector('#air progress').value>3,{timeout:30000});
      assert.ok(await page.$$eval('.air-rooms b',items=>items.length===2&&items.every(b=>{const t=parseFloat(b.textContent);return t>8&&t<30})));
      assert.ok(await page.$eval('#air',el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&el.scrollWidth<=el.clientWidth}));
      await page.click('[data-air=pause]');
      await page.click('#plan');
      assert.ok(await page.$('#air[hidden]'));
      await page.click('[data-shot="8"]');
      assert.equal(await page.$eval('#caption strong', el=>el.textContent),'AIB office');
      await page.click('#heat');
      await page.click('#office-zone');
      assert.equal((await page.$$('.fan-mark')).length,1);
      await page.click('.counts [data-case=officeLow]');
      assert.match(await page.$eval('.decision',el=>el.textContent),/25cm · 90°/);
      await page.click('#studio-zone');
      await page.click('#walk');
    }
    if(await page.$('[data-ww-mode=recording]')){
      assert.equal(await page.$eval('#ww-open',el=>el.getClientRects().length),0);
      continue;
    }
    const errors=await page.evaluate(()=>{
      const ink=document.body.dataset.wwWork==='chromatography';
      const opener=document.querySelector(ink?'.sheet-fullscreen':'#ww-open');
      const list=[],r=opener.getBoundingClientRect();
      if(document.body.dataset.wwWork==='golden-temple'&&!document.querySelector('#controls [data-ww-icon]'))list.push('missing dynamic icon');
      if(document.documentElement.scrollWidth>innerWidth)list.push('horizontal overflow');
      if(!ink&&opener.dataset.wwIcon!=='gear-six')list.push('missing settings gear');
      if(getComputedStyle(document.querySelector('#ww-brand')).fontSize!=='13px')list.push('brand size');
      if(ink?!opener.querySelector('svg'):!getComputedStyle(opener,'::before').maskImage.includes('svg'))list.push('missing icon');
      if(document.querySelector('a[href*="x.com/"],a[href*="patch.gg"],.original-view'))list.push('outgoing original');
      if(!opener.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))list.push('guide covered');
      const tools=document.getElementById('ww-tools'),nav=document.getElementById('ww-signature');
      const box=tools.getBoundingClientRect(), travel=nav.getBoundingClientRect();
      if(box.left<travel.right+2||box.right>innerWidth||Math.abs(box.top-travel.top)>1||r.top>50||innerWidth-r.right>24)list.push('toolbar placement');
      const work=document.body.dataset.wwWork;
      for(const button of tools.children){
        const b=button.getBoundingClientRect();
        if(button.hidden||(ink&&button.id==='ww-open'&&!b.width))continue;
        const mapIcon=work==='afterglow' && button.id==='map' && button.querySelector('svg path')?.getBoundingClientRect().width>0;
        if(!button.ariaLabel || !(ink&&button===opener) && !mapIcon && !getComputedStyle(button,'::before').maskImage.includes('svg'))list.push('unlabelled control '+button.id);
        if(b.width<40||b.height<44||!button.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))list.push('unreachable '+button.id);
      }
      if(!['crawler','dearly','motion-reel'].includes(work)&&!tools.querySelector('#ww-camera'))list.push('missing camera');
      const sound=document.querySelector('#ww-sound');
      if(sound){
        const b=sound.getBoundingClientRect();
        if(Math.abs(b.y+b.height/2-r.y-r.height/2)>1||b.right>r.left+1||!b.width)list.push('sound alignment');
        if(!getComputedStyle(sound,'::before').maskImage.includes('svg'))list.push('missing speaker');
      }
      // Test the closed scene, not just the gear's own hit area.
      for(const node of document.querySelectorAll('button,input,textarea,summary,a')){
        if(node.closest('#ww-signature,#ww-tools,#ww-game-start,#ww-guide,dialog,.ww-screening,[role=alert],#restore-ui,.touch-steer'))continue;
        const native={
          'christmas':'#language',
          'studio-8277':'#studio-toolbar', 'quarks-to-cosmos':'#stage', 'soft-serve':'#stage,#bar,#card',
          'motion-reel':'#intro,#wall', 'marble-post':'#interface', 'skyline':'#hud',
          'chromatography':'#scene', 'world-tree':'#ui','commerce-globe':'#sk-launch',
          'gacha-yokocho':'#controls','plush-parlor':'#game',pisa:'#instruments',reefbreak:'#interface',handcraft:'main,header,.skip','heel-walk':'.desk',chameleon:'#hud',parallax:'#cockpit,#hud,#show',
          formicarium:'#hud',
          'dinosaur-museum':'body > header .switch,#catalog,#compareRex',
          paragliding:'#hud,#end',
          karst:'#hud footer,#depth-keys,#unhide',
          labyrinth:'#hud',
          'good-dog':'#acts',
          'small-hours':'#title,#tools,#hands,#wind,#end,#paused',
        };
        if(native[work] && node.closest(native[work]))continue;
        if(document.body.dataset.wwWork==='afterglow'&&node.closest('#start,#dash'))continue;
        // The walk and the time of day are its transport and stay on the picture.
        if(document.body.dataset.wwWork==='bukchon-alley'&&node.closest('#bar'))continue;
        if(node.checkVisibility({opacityProperty:true,visibilityProperty:true})&&node.getBoundingClientRect().width)
          list.push('outside panel: '+(node.id||node.outerHTML.slice(0,70)));
      }
      for(const element of document.querySelectorAll('button,a,summary,input')){
        if(element.closest('#ww-signature,#ww-tools')||!element.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
        const b=element.getBoundingClientRect();
        if(b.width&&b.height&&[box,travel].some(area=>b.right>area.left+1&&b.bottom>area.top&&b.left<area.right&&b.top<area.bottom))list.push('controls overlap '+(element.id||element.innerText));
      }
      return list;
    });
    if(errors.length)issues.push([id,width,errors]);
    if(id==='quarantine'){
      assert.ok(await page.$('#swap'));
      assert.equal(await page.$('#ward-menu .choices button:first-child:not([hidden])'),null);
    }
    if(id==='chromatography')await page.keyboard.press('?');
    else await page.click('#ww-open');
    if(id==='reefbreak'){
      const order=await page.$$eval('#ww-tools button',buttons=>buttons
        .sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left).map(b=>b.id));
      const expected=['ww-view','ww-sound','ww-camera'];
      if(await page.evaluate(()=>document.fullscreenEnabled))expected.push('ww-fullscreen');
      assert.deepEqual(order,[...expected,'ww-open'],'Visual toolbar order at '+width);
      await page.waitForSelector('#pauseSheet[open]',{visible:true,timeout:3000});
      assert.equal(await page.$('#ww-guide[open]'),null);
      assert.equal(await page.$$eval('#pauseSheet input[type=range]',els=>els.length),2);
      assert.ok(await page.$eval('#pauseSheet',d=>d.scrollWidth<=d.clientWidth+2));
      await page.click('#resume');
      await page.waitForSelector('#pauseSheet[open]',{hidden:true});
      continue;
    }
    await page.waitForSelector('#ww-guide[open]',{timeout:1600});
    assert.ok(await page.evaluate(()=>document.querySelector('#ww-title').textContent.trim()&&document.querySelector('#ww-guide').scrollWidth<=document.querySelector('#ww-guide').clientWidth));
    assert.ok(await page.evaluate(()=>{
      const backdrop=getComputedStyle(document.querySelector('#ww-guide'),'::backdrop');
      return backdrop.backgroundColor==='rgba(0, 0, 0, 0)'&&backdrop.backdropFilter==='none';
    }),'Settings should leave the scene unobscured');
    if(['aquarium','crawler'].includes(id)){
      assert.doesNotMatch(await page.$eval('#ww-guide',el=>el.innerText),/[가-힣]/u,'Settings should default to English');
    }
    if(['pond','aquarium','lightning','commerce-globe','foliage','harbor'].includes(id)){
      assert.equal(await page.$('#ww-actions [data-action]'),null,'Unexpected utility action');
    }
    if(id==='commerce-globe'){
      assert.equal(await page.$('#ww-description'),null);
      assert.ok(await page.$('#moves > label:last-of-type ~ .sk-preview ~ .typed'));
      assert.equal((await page.$$('#moves .typed table')).length,7);
      assert.equal((await page.$$('#moves .typed tbody tr')).length,25);
      assert.ok(await page.$$eval('#moves .typed td',cells=>cells.every(cell=>cell.scrollWidth<=cell.clientWidth+1)));
    }
    if(id==='lightning'){
      assert.equal(await page.$('[data-ground],[data-time]'),null);
      assert.ok(await page.$eval('#strike',b=>Math.abs(b.offsetWidth-b.parentElement.clientWidth)<=1));
    }
    if(id==='pond'){
      const views=await page.$$eval('#ww-guide [data-view]',buttons=>buttons.map(b=>b.getBoundingClientRect().toJSON()));
      assert.ok(views.length===4 && views[0].y===views[1].y && views[2].y===views[3].y && views[2].y>views[0].y &&
        views.every(b=>Math.abs(b.width-views[0].width)<1),'Pond views should have two equal columns');
    }
    if(id==='pendulum'){
      assert.ok(await page.$('#ww-guide .ww-cathedral input'),'Cathedral settings are ready');
      assert.equal(await page.$('#ww-actions [data-action=pause]'),null);
    }
    if(id==='tension'){
      await page.waitForSelector('#ww-guide #controls button');
      assert.equal(await page.$('#ww-actions [data-action=reset]'),null);
      assert.ok(await page.$eval('#ww-guide #controls',row=>{
        // The work's own sound button stays here, hidden behind the gallery's speaker.
        const shown=Array.from(row.children).filter(button=>button.getClientRects().length);
        return shown.length===4&&shown.every(button=>Math.abs(button.getBoundingClientRect().width-row.clientWidth)<1);
      }));
      // The canvas itself must update even with the settings dialog still open.
      const sample=()=>page.$eval('#scene',canvas=>new Promise(resolve=>requestAnimationFrame(()=> {
        const probe=document.createElement('canvas');
        probe.width=probe.height=24;
        const ctx=probe.getContext('2d');
        ctx.drawImage(canvas,0,0,24,24);
        resolve(ctx.getImageData(0,0,24,24).data.reduce((sum,n,i)=>sum+(i%4===3?0:n),0));
      })));
      const light=[];
      let mid;
      for(const i of [1,3,2,4]){
        const selector='#ww-guide #controls button:nth-child('+i+')';
        await page.click(selector);
        await page.waitForSelector(selector+'[aria-pressed=true]',{timeout:1500});
        // Dawn to Moonlit must pass through an intermediate frame.
        if(i===3){
          await new Promise(r=>setTimeout(r,390));
          mid=await sample();
        }
        await new Promise(r=>setTimeout(r,i===3?600:980));
        light[i-1]=await sample();
      }
      if(!await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)){
        assert.ok(mid>light[2]+.12*(light[0]-light[2]) && mid<light[0]-.12*(light[0]-light[2]),'Weather should crossfade while settings are open: '+[...light,mid]);
      }
      assert.ok(light[0]>light[2]*1.4 && light[3]>light[2]*1.2,'Changing light must update the web with settings open');
    }
    if(id==='harbor'){
      assert.equal(await page.$('#helm,[data-helm]'),null);
      assert.equal(await page.$('#ww-description'),null);
      assert.ok(await page.$eval('#weather',row=>row.children.length===5&&Array.from(row.children).every(button=>
        Math.abs(button.getBoundingClientRect().width-row.clientWidth)<1&&button.querySelector('svg[aria-hidden=true]')?.getBoundingClientRect().width>0
      )));
      assert.equal(await page.$('#ww-guide :is([data-camera],#pause,[data-action=pause],#reset,[data-action=reset])'),null);
      assert.equal(await page.$$eval('#harbor-cameras button img',images=>images.filter(image=>image.naturalWidth>0).length),4);
    }
    if(id==='aquarium'){
      await page.waitForSelector('#panel .grid .card',{visible:true,timeout:3000});
      assert.ok(await page.evaluate(()=>{
        const dialog=document.querySelector('#ww-guide').getBoundingClientRect();
        const grid=document.querySelector('#panel .grid');
        return Math.abs(dialog.left+dialog.width/2-innerWidth/2)<2&&dialog.width>=Math.min(800,innerWidth-40)&&grid.scrollWidth<=grid.clientWidth;
      }),'Aquarium should open on a centered, unclipped fish grid');
    }
    if(dir)await page.screenshot({path:dir+'/'+id+'-dialog-'+width+'.jpg',quality:90});
    if(width===390)await page.click('[data-ww-close]');
    else {
      const box=await page.$eval('#ww-guide',el=>el.getBoundingClientRect().toJSON());
      if(box.left>2)await page.mouse.click(1,Math.round(height/2));
      else await page.keyboard.press('Escape');
    }
    await page.waitForFunction(()=>!document.querySelector('#ww-guide').open&&document.activeElement.matches(({ 'commerce-globe':'#scene','small-hours':'#scene',paragliding:'#scene',formicarium:'#world','dinosaur-museum':'#scene canvas','jiwon-cafe':'#face',gyeongbokgung:'#palace-view',chromatography:'.sheet-fullscreen' })[document.body.dataset.wwWork]||'#ww-open'),{timeout:1800});
    if(id==='quarantine' && width===390){
      await page.click('#ww-game-start');
      await page.waitForSelector('#ww-game-start',{hidden:true,timeout:5000});
      await page.waitForFunction(()=>/^Wave 1 · 0 pts$/.test(document.getElementById('readout').textContent),{timeout:4000});
      assert.ok(await page.$('#kits[hidden]'));
      assert.equal(await page.$('#kits kbd'),null);
      assert.ok(await page.$$eval('#ward-menu .keys dt',keys=>keys.some(k=>k.textContent==='3')));
      const locked=await page.evaluate(()=>!!document.pointerLockElement);
      await page.keyboard.press('Escape');
      await page.waitForSelector('#ww-guide[open] #ward-menu .choices button',{visible:true,timeout:4000});
      assert.equal(await page.$('#ward-menu .status'),null);
      assert.deepEqual(await page.$$eval('#ward-menu .choices button',buttons=>buttons.map(b=>b.dataset.wwIcon)),['play','arrow-counter-clockwise']);
      assert.equal(await page.$eval('#ww-main',a=>a.textContent),'Main');
      assert.ok(await page.$$eval('#ward-menu .settings,#ward-menu .keys',rows=>rows.every(r=>getComputedStyle(r).borderTopWidth==='0px')));
      assert.ok(await page.evaluate(()=>{
        const guide=document.getElementById('ww-guide');
        const bar=document.getElementById('ww-tools');
        return !document.pointerLockElement && guide.getBoundingClientRect().top>bar.getBoundingClientRect().bottom &&
          document.querySelectorAll('dialog[open]').length===1 && [...bar.children].every(b=>{
            const r=b.getBoundingClientRect();
            return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) && getComputedStyle(b).borderTopWidth==='0px';
          });
      }),'The same toolbar stays usable above the pause menu');
      await page.click('#ward-menu .choices button:first-child');
      await page.waitForFunction(wasLocked=>!document.querySelector('dialog[open]') &&
        !document.querySelector('#ww-guide #ww-tools') && (!wasLocked || !!document.pointerLockElement),{timeout:5000},locked);
    }
    if(id==='commerce-globe'){
      await page.keyboard.press('Space');
      assert.equal(await page.$eval('#ww-guide',el=>el.open),false);
      await page.waitForSelector('#sk-launch',{visible:true});
      const options=await page.$$eval('#sk-launch input[role=switch]',nodes=>nodes.map(n=>{
        const r=n.getBoundingClientRect();
        return [n.id,r.y,n.checked===document.getElementById(n.id.slice('launch-'.length)).checked];
      }));
      assert.deepEqual(options.map(([id])=>id),['launch-jump-slow','launch-jump-tutorial']);
      assert.ok(options.every(([,y,synced])=>y===options[0][1]&&synced),'Both start switches share one row and match settings');
      for(const mode of ['free','challenge']){
        const selector='.sk-'+mode;
        const label=await page.$eval('#sk-launch '+selector,b=>{
          const r=b.getBoundingClientRect();
          return b.querySelector('svg') && r.height>=44 && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) && b.textContent;
        });
        assert.ok(label,'Start mode must have an icon and be reachable');
        assert.equal(await page.$eval('#moves '+selector,b=>b.querySelector('svg') && b.textContent),label);
      }
      if(width===390){
        await page.click('#sk-launch .sk-challenge');
        await page.waitForSelector('.sk-timer',{visible:true});
        assert.equal(await page.$('#sk-launch'),null);
        assert.match(await page.$eval('.sk-timer',el=>el.textContent),/^(2:00|1:5\d)$/);
        await page.keyboard.press('Escape');
        await page.waitForSelector('#ww-guide[open]',{visible:true,timeout:3000});
        const timer=()=>page.$eval('.sk-timer',el=>el.textContent);
        const pausedAt=await timer();
        await new Promise(resolve=>setTimeout(resolve,1150));
        assert.equal(await timer(),pausedAt,'The challenge clock must stop in Settings');
        await page.keyboard.press('Escape');
        await page.waitForSelector('#ww-guide[open]',{hidden:true,timeout:3000});
        await page.keyboard.press('p');
        assert.ok(await page.$eval('#paused',el=>el.offsetWidth>0&&el.offsetWidth===el.offsetHeight));
        await page.keyboard.press('p');
      }
    }
   }
  }catch(e){issues.push([id,e.message])}
  finally{console.log(id,JSON.stringify(issues.filter(v=>v[0]===id)));await page.close()}
 }
}finally{await browser.close()}
assert.deepEqual(issues,[]);
