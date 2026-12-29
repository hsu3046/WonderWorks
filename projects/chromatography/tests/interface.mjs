// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {test,base,sleep} from './browser.mjs';
const url=process.env.INK_ARTIFACT?pathToFileURL(process.env.INK_ARTIFACT).href:base;
const key='wonderworks.chromatography.draft.v1';
const ready=async page=>{
  await page.waitForSelector('body[data-ready] #scene[data-ww-mode="live"]:not([inert])');
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
};
const read=(page,id)=>page.$eval(id,el=>el.textContent.trim());
const get=(page,sel,attr)=>page.$eval(sel,(el,name)=>el.getAttribute(name),attr);
const bounds=page=>page.$eval('#art',canvas=>canvas.getBoundingClientRect().toJSON());
// Sample final pixel values, not the list of draw calls.
async function fingerprint(page){
  await ready(page);
  return page.$eval('#art',canvas=>{
    const gl=canvas.getContext('webgl2'),w=canvas.width,h=canvas.height;
    const pixels=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(gl.getError()!==gl.NO_ERROR) throw Error('Cannot sample the paper');
    let hash=17;
    for(let k=0;k<pixels.length;k+=13)hash=(Math.imul(hash,31)+pixels[k])>>>0;
    return [w,h,hash].join('/');
  });
}
async function speed(page,rate){
  if(await page.$eval('#speed-step',el=>!!el.offsetWidth)){
    await page.tap('#speed-step');
    await page.tap('[data-rate="'+rate+'"]');
  }else await page.click('[data-speed="'+rate+'"]');
  await ready(page);
  assert.equal(await get(page,'[data-speed="'+rate+'"]','aria-pressed'),'true');
}
async function finishSheet(page){
  const prior=await get(page,'#speed [aria-pressed=true]','data-speed');
  await speed(page,12);
  assert.equal(await get(page,'#phase','data-phase'),'dry');
  if(prior!=='12')await speed(page,prior);
}
async function remoteFree(page){
  if(!url.startsWith('file:'))return;
  const hits=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name)
    .filter(name=>/^(https?|file):/.test(name)).map(u=>u.slice(0,80)));
  assert.deepEqual(hits,[],'No network or sibling files should be needed by the standalone');
}
async function toolAt(page,tool,x,y,contact=false){
  const geometry=await page.$eval('#cursor', (el,name)=>{
    const svg=el.querySelector('.'+name+'-pointer'),v=svg.viewBox.baseVal;
    const tip=new DOMPoint(v.x+v.width/2,v.y+v.height).matrixTransform(svg.getScreenCTM());
    return {
      visible:Array.from(el.querySelectorAll('svg')).filter(s=>s.getClientRects().length).length,
      width:parseFloat(getComputedStyle(svg).width),x:tip.x,y:tip.y,
      writing:el.classList.contains('writing'),
      spread:getComputedStyle(el.querySelector('.spread-hairs')).opacity==='1'
    };
  },tool);
  assert.equal(geometry.visible,1);
  assert.ok(Math.hypot(x-geometry.x,y-geometry.y)<1,JSON.stringify({tool,x,y,geometry}));
  assert.equal(geometry.writing,contact);
  if(tool==='brush')assert.equal(geometry.spread,contact);
  return geometry.width;
}
async function stroke(page,n=24){
  const r=await bounds(page);
  const move=(u,v)=>page.mouse.move(r.left+r.width*u,r.top+r.height*v);
  await move(.20,.46);await page.mouse.down();
  for(let i=1;i<=n;i++)await move(.2+.6*i/n,.46+.18*Math.sin(i/n*9));
  await page.mouse.up();await ready(page);
}
async function set(page,id,n){
  await page.$eval('#'+id,(el,value)=>{el.value=String(value);el.dispatchEvent(new Event('input',{bubbles:true}))},n);
}
await test(async page=>{
  const click=selector=>page.click(selector);
  const controls=async id=>{await click(id);await ready(page)};
  await page.setViewport({width:1366,height:826,deviceScaleFactor:1});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(url);await ready(page);
  await remoteFree(page);
  assert.equal(await page.evaluate(()=>document.documentElement.lang),'en');
  assert.doesNotMatch(await page.$eval('#scene',el=>el.textContent),/[가-힣]/);
  assert.equal(await page.$('#pause'),null);
  assert.equal(await get(page,'#phase','data-phase'),'wet');
  assert.equal(await read(page,'#mica-name'),'Gold');
  const freshSheet=await fingerprint(page);
  await page.focus('#art');await page.keyboard.press('Space');await sleep(300);
  assert.notEqual(await fingerprint(page),freshSheet,'the reduced-motion sheet keeps drying after Space');
  assert.equal(await page.$('#dry'),null);
  assert.doesNotMatch(await page.$eval('#scene',e=>e.innerText),/dry now/i);
  await speed(page,12);assert.equal(await get(page,'#phase','data-phase'),'dry');
  const initial=await fingerprint(page);
  await controls('#undo');
  assert.equal(await get(page,'#phase','data-phase'),'wet');
  assert.equal(await read(page,'#speed [aria-pressed=true]'),'Fast','undo reopens the wet sheet at its previous rate');
  await controls('#redo');
  assert.equal(await read(page,'#speed [aria-pressed=true]'),'Instant');
  assert.equal(await fingerprint(page),initial);
  const modes=await page.$$eval('#speed [data-speed]',els=>els.map(e=>e.textContent));
  assert.deepEqual(modes,['Slow','Fast','Instant']);
  for(const [index,rate] of [[0,1],[2,12],[1,5]]){
    await controls('[data-speed="'+rate+'"]');
    assert.equal(await read(page,'#speed [aria-pressed=true]'),modes[index]);
    assert.equal(await read(page,'#speed-step span'),modes[index]);
    assert.equal(await fingerprint(page),initial,'changing the clock cannot modify a dry sheet');
  }
  await click('#studies');await click('#help');await sleep(140);await page.keyboard.press('Escape');
  await page.waitForSelector('#dialog:not([open])');
  assert.equal(await fingerprint(page),initial);
  await controls('#clear');
  const blank=await fingerprint(page);assert.notEqual(blank,initial);
  await controls('#undo');assert.equal(await fingerprint(page),initial);
  await controls('#redo');assert.equal(await fingerprint(page),blank);
  const surface=await bounds(page);
  const mx=Math.round(surface.left+surface.width*.52),my=Math.round(surface.top+surface.height*.54);
  await click('[data-tool=nib]');await page.mouse.move(mx,my);
  const nibWidth=await toolAt(page,'nib',mx,my);
  await click('[data-tool=brush]');await page.mouse.move(mx,my);
  const brushWidth=await toolAt(page,'brush',mx,my);
  assert.ok(brushWidth>nibWidth&&nibWidth>=17);
  await click('#plus');await page.mouse.move(mx,my);
  assert.ok(await toolAt(page,'brush',mx,my)>brushWidth);
  await page.mouse.down();await toolAt(page,'brush',mx,my,true);
  await page.mouse.up();await toolAt(page,'brush',mx,my);
  await controls('#undo');await controls('#minus');
  assert.equal(await fingerprint(page),blank);
  await controls('#back');await page.mouse.move(mx,my);
  assert.equal(await page.$eval('#cursor',el=>el.hidden),true);
  await controls('#back-flag');
  console.log('OK · nib and brush contact, pressure, zoom, lift and reverse');
  for(const [ink,expected] of [['kon','Silver'],['neko','Blue'],['sunset','Gold'],['haha','Green']]){
    await click('[data-ink='+ink+']');assert.equal(await read(page,'#mica-name'),expected);
    assert.equal(await get(page,'#shake','disabled'),null);
  }
  await click('[data-ink=kon]');await click('#mica');
  assert.equal(await get(page,'[data-metal=auto]','aria-pressed'),'true');
  assert.match(await read(page,'[data-metal=auto]'),/Silver/);
  await click('[data-metal=none]');await click('#apply-mica');
  assert.equal(await read(page,'#mica-name'),'None');assert.equal(await get(page,'#shake','disabled'),'');
  await click('#mica');await click('[data-metal=auto]');await click('#apply-mica');
  assert.equal(await read(page,'#mica-name'),'Silver');
  await click('#blend');await click('[data-part="1"]');await click('[data-id=sunset]');
  await set(page,'part0',1);await set(page,'part1',12);
  const warm=await read(page,'#mica-name');assert.doesNotMatch(warm,/Auto/);
  await set(page,'part0',12);await set(page,'part1',1);
  const cool=await read(page,'#mica-name');assert.doesNotMatch(cool,/Auto/);
  assert.notEqual(warm,cool,'new ratio changes the chosen foil');
  await click('#one');
  await click('#all');
  assert.equal(await page.$$eval('#book [data-id]',list=>list.length),42);
  for(const [id,host,note] of [
    ['chivor','mountainofink.com','Flex on three papers'],
    ['nitrogen','www.reddit.com','shows only the front'],
    ['fire','janinescribbles.com','weight was not reported'],
    ['caffe','www.lepleindencre.com','copy paper are estimates'],
    ['autumn','bystalowka.wordpress.com','75 g/m² Staples'],
  ]){
    await click('[data-detail='+id+']');
    assert.ok((await read(page,'#dialog')).includes(note));
    const links=await page.$$eval('#dialog a',items=>items.map(a=>[a.hostname,a.target,a.rel]));
    assert.equal(links.length,id==='autumn'?3:2);
    assert.deepEqual(links[1],[host,'_blank','noopener noreferrer']);
    await click('#list-back');
  }
  await set(page,'find','ÉMERAld');assert.equal(await read(page,'#count'),'1 / 42');
  await set(page,'find','Not an ink');assert.equal(await read(page,'#count'),'0 / 42');
  await set(page,'find','하하');await click('[data-detail=haha]');
  assert.match(await get(page,'#dialog a','href'),/\/sailor-haha$/);
  assert.match(await read(page,'#dialog'),/24 lb copy paper/);
  await click('#apply-ink');assert.equal(await read(page,'#ink-name'),'Manyo Haha');
  await click('#blend');assert.match(await read(page,'[data-part="0"]'),/Haha/);
  await click('#add');assert.equal(await get(page,'[data-id=haha]','disabled'),'');
  await click('[data-id=rouge]');await set(page,'part0',1);await set(page,'part1',1);
  assert.equal(await page.$$eval('#recipe output',els=>els.reduce((a,b)=>a+parseInt(b.textContent),0)),100);
  await click('[data-remove="2"]');await click('#trials');await click('[data-trial="2"]');
  assert.equal(await read(page,'#ratio'),'6 ∶ 2 ∶ 1');
  await click('#mica');await click('[data-metal=blue]');await set(page,'dose',140);await click('#apply-mica');
  await click('#shake');assert.match(await read(page,'#mica-name'),/Blue/);
  await stroke(page);
  const fresh=await fingerprint(page);assert.notEqual(fresh,blank);
  await controls('#undo');assert.equal(await fingerprint(page),blank);
  await controls('#redo');assert.equal(await get(page,'#phase','data-phase'),'wet');
  assert.notEqual(await fingerprint(page),blank);
  await finishSheet(page);
  const dry=await fingerprint(page);assert.notEqual(dry,fresh);
  await controls('#undo');await controls('#redo');
  assert.equal(await fingerprint(page),dry,'the timed wash and its final dry command replay exactly');
  await controls('#back');assert.notEqual(await fingerprint(page),dry);
  await controls('#back-flag');assert.equal(await fingerprint(page),dry);
  await controls('#back');const reverse=await fingerprint(page);
  await click('#stock');await controls('[data-stock="5"]');
  assert.equal(await get(page,'#back','aria-pressed'),'true','a paper comparison keeps the visible side');
  const copyBack=await fingerprint(page);assert.notEqual(copyBack,reverse);
  await controls('#undo');assert.equal(await fingerprint(page),reverse);
  await controls('#redo');assert.equal(await fingerprint(page),copyBack);
  await controls('#back');
  const copier=await fingerprint(page);assert.notEqual(copier,dry);
  await controls('#undo');assert.equal(await fingerprint(page),dry);
  await controls('#redo');assert.equal(await fingerprint(page),copier);
  await click('[data-ruling="2"]');assert.notEqual(await fingerprint(page),copier);
  await click('[data-ruling="0"]');assert.equal(await fingerprint(page),copier);
  await click('#plus');assert.notEqual(await fingerprint(page),copier);
  await controls('#minus');assert.equal(await fingerprint(page),copier);
  await page.keyboard.press('f');await ready(page);
  assert.equal(await get(page,'#scene','class'),'focused');
  await page.keyboard.press('Escape');await ready(page);
  await click('[data-tool=nib]');
  const activeNib=()=>read(page,'#nibs [aria-pressed=true]');
  assert.equal(await activeNib(),'M');
  assert.equal(await read(page,'#size-value'),'M · 6.9 px');
  assert.equal(await page.$$eval('input#size[type=range]',list=>list.length),1);
  for(const [value,grade] of [[0,'EF'],[19,'EF'],[20,'F'],[40,'M'],[60,'B'],[80,'Flex'],[100,'Flex']]){
    await set(page,'size',value);assert.equal(await activeNib(),grade);
    assert.ok((await read(page,'#size-value')).startsWith(grade+' · '));
  }
  // Follow the grade during one continuous drag, before releasing the mouse.
  await page.$eval('#size',el=>el.scrollIntoView({block:'nearest'}));
  const track=await page.$eval('#size',el=>el.getBoundingClientRect().toJSON());
  const dragWidth=f=>page.mouse.move(track.x+7+(track.width-14)*f,track.y+track.height/2);
  await dragWidth(1);await page.mouse.down();
  for(const [fraction,grade] of [[.9,'Flex'],[.7,'B'],[.5,'M'],[.3,'F'],[.1,'EF']]){
    await dragWidth(fraction);assert.equal(await activeNib(),grade);
  }
  await page.mouse.up();
  await page.focus('#size');await page.keyboard.press('Home');
  assert.equal(await activeNib(),'EF');
  await click('[data-nib="3"]');
  assert.equal(await page.$eval('#size',el=>el.valueAsNumber),70);
  await click('[data-tool=brush]');await set(page,'size',43);
  await click('[data-tool=nib]');assert.equal(await activeNib(),'B');
  await click('#reset-tool');assert.equal(await activeNib(),'M');
  await click('[data-tool=brush]');assert.equal(await read(page,'#size-value'),'86 px');
  await click('[data-tool=nib]');await click('[data-nib="4"]');
  await page.focus('#art');
  await page.keyboard.down('Enter');await page.keyboard.down('Shift');
  for(let i=0;i<7;i++)await page.keyboard.press('ArrowRight');
  await page.keyboard.up('Shift');await page.keyboard.up('Enter');
  assert.notEqual(await fingerprint(page),copier);
  await page.keyboard.down('Control');await page.keyboard.press('z');await page.keyboard.up('Control');
  assert.equal(await fingerprint(page),copier);
  await controls('#redo');await finishSheet(page);
  const drawn=await fingerprint(page);assert.notEqual(drawn,copier);
  await sleep(800);
  const data=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)??'{}'),key);
  assert.ok(!('paused' in data.settings));
  assert.equal(data.page.paper,5);assert.equal(data.settings.sizes.nib,90);assert.ok(!('nib' in data.settings));
  assert.equal(data.settings.fill.powder,'blue');assert.equal(data.settings.fill.amount,1.4);
  await page.reload();await ready(page);assert.equal(await fingerprint(page),drawn,'reload should reproduce dry and wet strokes');
  assert.equal(await activeNib(),'Flex');
  console.log('OK · English UI, reduced motion, guidance, ink search, mixing, mica, linked width, undo, back, stock, keyboard, replay');
  // Read the actual blob before the object URL is released. No browser download is left behind.
  await page.evaluate(()=>{
    window.pngResult=null;
    document.addEventListener('click',async e=>{
      if(!(e.target instanceof HTMLAnchorElement)||!e.target.download)return;
      e.preventDefault();const a=e.target;
      const blob=await fetch(a.href).then(r=>r.blob()),image=await createImageBitmap(blob);
      window.pngResult=[image.width,image.height,blob.type,blob.size,a.download];image.close();
    },{capture:true});
    const real=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){
      if(!this.download)return real.call(this);
      document.body.append(this);real.call(this);this.remove();
    };
  });
  await click('#save');await page.waitForFunction(()=>window.pngResult);
  const png=await page.evaluate(()=>window.pngResult);
  assert.deepEqual(png.slice(0,3),[3600,2700,'image/png']);
  assert.ok(png[3]>100000);assert.equal(await fingerprint(page),drawn);
  console.log('OK · original-size PNG blob',png);
  await controls('#methods');
  const comparison=await fingerprint(page);assert.notEqual(comparison,drawn);
  assert.equal(await page.$$eval('#key span',els=>els.length),3);
  await click('#studies');await click('[data-plate=meeting]');await controls('[data-id=chivor]');
  assert.equal(await read(page,'#plate'),'Wet on wet');
  assert.notEqual(await fingerprint(page),comparison);
  await click('#studies');await controls('[data-plate=lilacs]');
  assert.equal(await page.$$eval('#key span',els=>els.length),4);
  await click('#studies');await controls('[data-plate=archive]');await finishSheet(page);
  const archive=await fingerprint(page);
  const r=await bounds(page);
  await page.mouse.click(r.left+r.width*.1,r.top+r.height*.13);
  assert.equal(await read(page,'#ink-name'),'Emerald of Chivor');
  assert.equal(await fingerprint(page),archive);
  await click('#current');await controls('#apply-ink');
  assert.equal(await read(page,'#plate'),'Writing samples');
  await click('#stock');await controls('[data-stock="0"]');
  await controls('#clear');await click('[data-tool=drop]');await click('#art');
  await page.focus('#art');const start=await fingerprint(page);
  await page.keyboard.press('Space');await sleep(350);
  assert.notEqual(await fingerprint(page),start);
  await click('#studies');await click('#help');const under=await fingerprint(page);await sleep(320);
  assert.notEqual(await fingerprint(page),under,'a visible sheet dries while a picker is open');
  await click('#dismiss');await finishSheet(page);
  assert.equal(await get(page,'#phase','data-phase'),'dry');
  const dryOnly=await fingerprint(page);await sleep(210);assert.equal(await fingerprint(page),dryOnly);
  // The same particles catch light at different moments without mouse input.
  assert.equal(await page.$('#light,#tilt'),null);
  const box=await bounds(page);
  const over=(x,y)=>page.mouse.move(box.left+box.width*x,box.top+box.height*y);
  for(const [x,y] of [[.1,.3],[.54,.49],[.94,.85]]){
    await over(x,y);assert.equal(await fingerprint(page),dryOnly,'hover alone never changes the deposit');
  }
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);
  const lit=await fingerprint(page);await sleep(600);
  assert.notEqual(await fingerprint(page),lit,'mica catches light even while the mouse is still');
  assert.equal(await get(page,'#phase','data-phase'),'dry');
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  assert.equal(await fingerprint(page),dryOnly,'reflection leaves the ink unchanged');
  // Keep real-time travel and contact dynamics while comparing exact replay pixels.
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);
  const plain=async()=>{await click('#mica');await click('[data-metal=none]');await click('#apply-mica')};
  await plain();
  await controls('#clear');
  await click('[data-tool=brush]');await set(page,'dilute',70);
  await over(.15,.48);await page.mouse.down();
  for(let i=0;i<=12;i++)await over(.16+.048*i,.48+.035*Math.cos(i*.45));
  // Compare the same event before and after the lift. Subsequent frames
  // are expected to evolve even when there is no further pointer input.
  await page.$eval('#art',el=>{
    el.addEventListener('pointerup',()=>{window.beforeRelease=el.toDataURL()},{capture:true,once:true});
    el.addEventListener('pointerup',()=>{window.sameOnLift=window.beforeRelease===el.toDataURL()},{once:true});
  });
  await page.mouse.up();assert.ok(await page.evaluate(()=>window.sameOnLift),'lifting adds no end cap');
  const held=await fingerprint(page);await sleep(760);
  assert.notEqual(await fingerprint(page),held,'local wetting develops over time');
  await finishSheet(page);const flow=await fingerprint(page);
  await controls('#undo');await controls('#redo');
  assert.equal(await fingerprint(page),flow,'wet age and absorbed water survive replay');
  await remoteFree(page);
  console.log('OK · seven studies, continuous clock, dry stop, automatic shimmer, contact lift and wet replay');

  // Dwell is tested with the wet film still moving. Once the user dries
  // the stroke, an extra undo returns to the wet stage before the contact.
  await controls('#clear');await click('#one');await click('[data-ink=kon]');await plain();
  await click('[data-tool=brush]');await set(page,'size',43);
  await set(page,'flow',61);await set(page,'dilute',21);
  assert.equal(await get(page,'#phase','data-phase'),'dry');
  const clean=await fingerprint(page);
  // Read after the renderer's own frame callback, including its first dab.
  // Round trips to the browser can easily outlast one of these stages.
  await page.$eval('#art',el=>{
    window.dwell=new Promise((resolve,reject)=>{
      el.addEventListener('pointerdown',()=>{
        const gl=el.getContext('webgl2'),rgba=new Uint8Array(16*16*4);
        const readings=[],times=[],at=[0,.67,2.05];
        let elapsed=0,last=0;
        const sample=t=>{
          if(last)elapsed+=Math.min(.1,Math.max(0,(t-last)/1000));
          last=t;
          if(elapsed>=at[readings.length]){
            gl.readPixels(el.width/2-8,el.height/2-8,16,16,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
            if(gl.getError()!==gl.NO_ERROR)return reject(Error('Cannot sample the wet ink'));
            readings.push(rgba.reduce((s,v,i)=>s+(i%4===1?v:0),0)/256);
            times.push(elapsed);
          }
          if(readings.length===at.length)resolve({readings,times});
          else requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      },{once:true});
    });
  });
  await over(.5,.5);await page.mouse.down();
  for(let i=0;i<4;i++)await over(.5,.5);
  const {readings:[tap,middle,deep],times:dwellTimes}=await page.evaluate(()=>window.dwell);
  await page.mouse.up();
  assert.ok(tap<220&&tap>middle+18&&middle>deep+10,JSON.stringify({tap,middle,deep,dwellTimes}));
  await over(.79,.4);await sleep(230);
  await finishSheet(page);const pool=await fingerprint(page);
  await controls('#undo');await controls('#undo');assert.equal(await fingerprint(page),clean);
  await controls('#redo');await controls('#redo');assert.equal(await fingerprint(page),pool);
  await sleep(780);await page.reload();await ready(page);
  assert.equal(await fingerprint(page),pool,'one held contact persists as one undoable gesture');
  await over(.25,.4);await page.mouse.down();await sleep(320);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  const last=async()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).page.commands.flatMap(c=>c.marks??[]),key);
  await sleep(790);const stoppedFeed=await last();
  await sleep(330);await page.mouse.up();await finishSheet(page);await sleep(780);
  assert.deepEqual(await last(),stoppedFeed,'a lost input focus closes the feed');
  await remoteFree(page);
  console.log('OK · actual mouse dwell, release, blur and reload', {tap,middle,deep});

  // Resume with one large, coalesced mouse movement. Replay must preserve
  // the order of all local pickups relative to the ordinary brush marks.
  await controls('#clear');
  await over(.19,.45);await page.mouse.down();await over(.38,.45);await sleep(720);
  await over(.73,.58);await page.mouse.up();
  await finishSheet(page);const pulled=await fingerprint(page);
  await controls('#undo');await controls('#undo');assert.equal(await fingerprint(page),clean);
  await controls('#redo');await controls('#redo');assert.equal(await fingerprint(page),pulled);
  await sleep(810);
  const marks=await last();
  assert.ok(marks.some(d=>d[7]===5)&&marks.some(d=>d.length===16));
  await page.reload();await ready(page);assert.equal(await fingerprint(page),pulled);

  // Air travel uses real time at every drying speed. Releasing the
  // mouse and pressing again must not force the first droplet to land.
  await controls('#clear');await click('[data-tool=drop]');await set(page,'size',52);
  const at=(x,y)=>page.mouse.click(box.left+box.width*x,box.top+box.height*y);
  await over(.28,.6);await ready(page);
  await page.waitForSelector('#cursor.pipette:not([hidden]) svg:first-child',{visible:true});
  await page.evaluate(()=>{
    const art=document.querySelector('#art'),phase=document.querySelector('#phase');
    window.dropTimes=[];
    art.addEventListener('pointerdown',()=>window.dropTimes.push(performance.now()));
    const obs=new MutationObserver(()=>{
      if(phase.dataset.phase==='wet'){window.wetTime=performance.now();obs.disconnect()}
    });
    obs.observe(phase,{attributes:true,attributeFilter:['data-phase']});
  });
  await at(.28,.6);await at(.72,.6);
  await page.waitForFunction(()=>!!window.wetTime);
  const times=await page.evaluate(()=>[window.dropTimes[1]-window.dropTimes[0],window.wetTime-window.dropTimes[0]]);
  assert.ok(times[1]>=300,'no early impact on a second click '+times);
  await sleep(600);
  await finishSheet(page);const pair=await fingerprint(page);
  const greenAt=x=>page.$eval('#art',(el,x)=>{
    const gl=el.getContext('webgl2'),px=new Uint8Array(4);
    gl.readPixels(Math.round(el.width*x),Math.round(el.height*.4),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
    return px[1];
  },x);
  assert.ok(await greenAt(.28)<210&&await greenAt(.72)<210);
  await controls('#undo');await controls('#undo');
  assert.ok(await greenAt(.28)<210&&await greenAt(.72)>230,'undo keeps just the first landing');
  await controls('#undo');assert.equal(await fingerprint(page),clean);
  await controls('#redo');await controls('#redo');await controls('#redo');assert.equal(await fingerprint(page),pair);
  await sleep(800);
  const landings=(await last()).filter(d=>d.length===15);
  assert.equal(landings.length,12);
  await page.reload();await ready(page);
  assert.equal(await fingerprint(page),pair,'saved page contains only landed droplets');
  await controls('#clear');await over(.19,.6);await page.mouse.down();
  await over(.78,.6);await sleep(855);await page.mouse.up();await sleep(615);
  assert.ok(await greenAt(.19)<210&&await greenAt(.78)<210&&await greenAt(.5)>230,'held dropper refills without a trail');
  await controls('#undo');assert.equal(await fingerprint(page),clean);
  await at(.44,.55);
  await page.waitForSelector('#phase[data-phase=flight]');
  await controls('#undo');assert.equal(await fingerprint(page),clean);
  await sleep(580);assert.equal(await fingerprint(page),clean,'no delayed ink after undo');
  console.log('OK · resumed stroke, overlapping flights, true impact delay, held dropper and replay',times);

  // The same choice fixes the existing sheet and remains in effect on
  // subsequent marks. Observe the lifecycle in the browser, including
  // phases that may be shorter than a round trip on a slow test machine.
  await speed(page,12);
  assert.equal(await get(page,'#redo','disabled'),null,'changing speed on a blank sheet preserves redo');
  await page.evaluate(()=>{
    const phase=document.querySelector('#phase'),art=document.querySelector('#art');
    window.stages=[];
    function stage(name){window.stages.push([name,performance.now()])}
    art.addEventListener('pointerdown',()=>stage('down'),true);
    art.addEventListener('pointerup',()=>stage('up'),true);
    new MutationObserver(()=>{
      if(window.stages.at(-1)?.[0]!==phase.dataset.phase)stage(phase.dataset.phase);
    }).observe(phase,{attributes:true,attributeFilter:['data-phase']});
  });
  const settled=async()=>{
    await page.waitForFunction(()=>window.stages.at(-1)?.[0]==='dry',{timeout:5000});
    return page.evaluate(()=>window.stages.splice(0));
  };
  const timesByTool={};
  for(const tool of ['nib','brush','drop']){
    await click('[data-tool='+tool+']');
    await over(.25,.55);await page.mouse.down();
    if(tool!=='drop'){
      await over(.54,.55);await sleep(210);
      assert.equal(await get(page,'#phase','data-phase'),'wet','a loaded tip stays wet until lift');
    }
    await page.mouse.up();
    const events=await settled();
    const ts=Object.fromEntries(events),ms=ts.dry-ts.up;
    assert.ok(ms>0&&ms<(tool==='drop'?1800:1000),JSON.stringify(events));
    if(tool==='drop'){
      assert.ok(ts.flight>=ts.down&&ts.wet-ts.down>=300,'a flying drop still travels in real time');
      assert.ok(ts.dry-ts.wet>=145,'all the impact rings reach the sheet before drying');
    }
    assert.equal(await read(page,'#speed [aria-pressed=true]'),'Instant');
    const baked=await fingerprint(page);
    assert.notEqual(baked,clean);
    await controls('#undo');assert.equal(await fingerprint(page),clean,'the automatic finish is part of the stroke');
    await controls('#redo');assert.equal(await fingerprint(page),baked);
    await controls('#undo');await page.evaluate(()=>{window.stages.length=0});
    timesByTool[tool]=Math.round(ms);
  }
  console.log('OK · Instant after lift, elapsed milliseconds including drop flight',timesByTool);
});

await test(async page=>{
  await page.setViewport({width:1260,height:830,deviceScaleFactor:1});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(url);await ready(page);
  await page.click('#clear');await ready(page);
  await page.click('[data-tool=nib]');await page.click('[data-nib="4"]');
  await page.click('[data-speed="1"]');
  const box=await bounds(page),session=await page.createCDPSession();
  const draw=(type,t)=>session.send('Input.dispatchMouseEvent',{
    type,pointerType:'pen',button:'left',buttons:type==='mouseReleased'?0:1,
    x:box.left+box.width*(.16+.68*t),y:box.top+box.height*.45,
    force:type==='mouseReleased'?0:t<.5?.15:.88,tiltX:t<.5?0:54,tiltY:t<.5?54:0
  });
  await draw('mousePressed',0);
  for(let j=1;j<=30;j++)await draw('mouseMoved',j/30);
  await draw('mouseReleased',1);
  await finishSheet(page);
  const ink=await fingerprint(page);
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)??'{}').page?.commands?.at(-1)==='dry',{},key);
  const strokes=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).page.commands.flatMap(c=>c.marks??[]),key);
  assert.ok(strokes.length>150);
  const widthAt=t=>{
    const d=strokes.find(d=>d[0]>1200*t);
    return 2*d[2]*Math.hypot(Math.cos(d[3]),d[6]*Math.sin(d[3]));
  };
  const thin=widthAt(.35),wide=widthAt(.74);
  assert.ok(wide>thin*1.9&&thin>1,'pen pressure and tilt reach the recorded geometry');
  await page.reload();await ready(page);
  assert.equal(await get(page,'[data-speed="1"]','aria-pressed'),'true');
  assert.equal(await fingerprint(page),ink,'tilted nib replays without the original device');
  console.log('OK · stylus pressure, tilt and saved speed',thin,wide);
});

await test(async page=>{
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(url+'?preview');await ready(page);
  const tap=async selector=>{await page.tap(selector);await ready(page)};
  await tap('#clear');const blank=await fingerprint(page);
  await tap('[data-tool=brush]');
  const box=await bounds(page);
  const point=(x,y,id)=>({x:box.left+x*box.width,y:box.top+y*box.height,id,radiusX:5,radiusY:5,force:.58});
  const session=await page.createCDPSession();
  const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',[point(.15,.34,0),point(.79,.55,1)]);
  for(let i=0;i<14;i++)await touch('touchMove',[point(.15+.039*i,.36,0),point(.79-.039*i,.63,1)]);
  await touch('touchEnd',[]);
  await finishSheet(page);const ink=await fingerprint(page);assert.notEqual(ink,blank);
  await tap('#undo');await tap('#undo');assert.equal(await fingerprint(page),blank);
  await tap('#redo');await tap('#redo');assert.equal(await fingerprint(page),ink);
  await tap('#plus');await tap('#zoom');
  assert.equal(await get(page,'#art','data-mode'),'pan');
  const beforePan=await fingerprint(page);
  await touch('touchStart',[point(.4,.5,0)]);
  await touch('touchMove',[point(.7,.5,0)]);
  await touch('touchEnd',[]);
  assert.notEqual(await fingerprint(page),beforePan);
  await tap('#minus');
  assert.equal(await get(page,'#art','data-mode'),'paint');
  assert.equal(await fingerprint(page),ink,'moving the sheet must not add ink');
  await tap('[data-tool=water]');await tap('#art');
  await tap('#speed-step');
  await tap('#dismiss');
  assert.equal(await get(page,'#phase','data-phase'),'wet','opening the menu does not finish a wash');
  for(const [rate,label] of [[1,'Slow'],[5,'Fast'],[12,'Instant']]){
    await speed(page,rate);
    assert.equal(await read(page,'#speed-step span'),label);
    assert.equal(await get(page,'#phase','data-phase'),rate===12?'dry':'wet');
  }
  assert.equal(await page.$('#pause'),null);
  await page.waitForSelector('#phase[data-phase="dry"]',{timeout:24000});
  await speed(page,5);
  await tap('#studies');await tap('[data-plate=archive]');await finishSheet(page);
  const archive=await fingerprint(page);
  await page.touchscreen.tap(box.left+box.width*.23,box.top+box.height*.13);
  assert.equal(await read(page,'#ink-name'),'Rouge Hématite');
  assert.equal(await fingerprint(page),archive);
  await tap('#blend');await tap('#methods');
  await tap('#studies');await tap('[data-plate=meeting]');await tap('[data-id=kon]');
  await finishSheet(page);const before=await fingerprint(page);
  await tap('#studies');await tap('#help');await tap('#dismiss');
  assert.equal(await fingerprint(page),before);
  await tap('#stock');await tap('[data-stock="1"]');
  await tap('#back');await tap('#back-flag');
  await tap('#focus');await tap('#focus');
  await tap('[data-tool=nib]');
  await page.$eval('#nibs',el=>el.scrollIntoView({block:'nearest'}));
  const track=await page.$eval('#size',el=>el.getBoundingClientRect().toJSON());
  for(const [fraction,grade] of [[.1,'EF'],[.3,'F'],[.5,'M'],[.7,'B'],[.9,'Flex']]){
    await page.touchscreen.tap(track.x+7+(track.width-14)*fraction,track.y+track.height/2);
    assert.equal(await read(page,'#nibs [aria-pressed=true]'),grade);
  }
  await remoteFree(page);
  // Check essential actions at phone, tablet, landscape and laptop sizes.
  for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[661,890],[688,890],[768,1024],[844,390],[1024,768],[1031,720],[1280,720],[1440,900]]){
    await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:1});await ready(page);
    const failures=await page.evaluate(()=>{
      const active=['#clear','#lettering','#ink-tests','#save','#art','#undo','#redo','#studies','#speed','#focus','#plus','#minus','[data-tool=nib]','[data-tool=water]'];
      const errs=[];
      const art=document.querySelector('#art').getBoundingClientRect();
      const frame=document.querySelector('#page-frame').getBoundingClientRect();
      if(art.width!==frame.width||art.height!==frame.height)errs.push(['paper size']);
      if(document.querySelector('#pan')||!document.querySelector('button#zoom[aria-pressed]')||!document.querySelector('.board-top .tools')||document.querySelector('.tools span'))errs.push(['toolbar']);
      for(const sel of active){
        const el=document.querySelector(sel),r=el.getBoundingClientRect();
        if(r.width<12||r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)errs.push([sel,r.left,r.top,r.width,r.height]);
        const visible=document.elementFromPoint(r.left+r.width*.5,r.top+r.height*.5);
        if(!el.contains(visible))errs.push([sel,'overlap',visible?.id,visible?.className]);
      }
      const desk=document.querySelector('#desk');
      if(desk.scrollWidth>desk.clientWidth+1)errs.push(['panel overflow',desk.scrollWidth-desk.clientWidth]);
      return errs;
    });
    assert.deepEqual(failures,[],width+'×'+height+' '+JSON.stringify(failures));
  }
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  console.log('OK · simultaneous touch, undo, natural drying, touch selection, 12 viewport sizes');
});

// Open a draft from the previous version. The old clock had stopped over
// wet ink. Preserve the unmodified first stroke and match only new marks.
await test(async page=>{
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  const fill={recipe:[{id:'kon',parts:1}],powder:'original',amount:1};
  const old={
    settings:{fill,solid:'kon',blend:[...fill.recipe,{id:'yama',parts:1}],
      sizes:{nib:48,brush:42,drop:63,water:70},tool:'brush',nib:2,flow:100,dilute:21,
      speed:1,ruling:2,light:[-.34,.36],paused:true},
    page:{plate:'blank',sample:fill,second:'yama',paper:0,commands:[
      {fill,marks:[[340,450,45,0,.93,1,.79,1,0,0,12,34,.21]]},
      {wait:2,speed:1,x:.6,y:-.4}
    ]}
  };
  const init=await page.evaluateOnNewDocument((id,data)=>localStorage.setItem(id,JSON.stringify(data)),key,old);
  await page.goto(url);await ready(page);await page.removeScriptToEvaluateOnNewDocument(init.identifier);
  assert.equal(await get(page,'#phase','data-phase'),'wet');
  assert.equal(await get(page,'[data-speed="1"]','aria-pressed'),'true');
  assert.equal(await read(page,'#mica-name'),'Silver');
  const first=await fingerprint(page);await sleep(350);
  assert.notEqual(await fingerprint(page),first,'previously stopped ink is active on load');
  await page.click('#art');await finishSheet(page);
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).page.commands.at(-1)==='dry',{},key);
  const data=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.ok(!('paused' in data.settings)&&!('light' in data.settings));assert.equal(data.settings.sizes.nib,50);
  assert.deepEqual(data.page.commands[1],old.page.commands[1],'replay keeps previously recorded forces');
  const ticks=data.page.commands.slice(2).filter(c=>c.wait);
  assert.ok(ticks.length&&ticks.every(t=>!('x' in t)&&!('y' in t)),'new ticks record only time');
  assert.ok(!('nib' in data.settings),'legacy controls are reduced to one width');
  const passes=data.page.commands.filter(c=>c.marks);
  assert.deepEqual(passes[0],old.page.commands[0]);
  assert.equal(passes[1].fill.powder,'auto');
  assert.equal(data.settings.fill.powder,'auto');
  const baked=await fingerprint(page);
  await page.click('#mica');await page.click('[data-metal=original]');await page.click('#apply-mica');
  await sleep(790);await page.reload();await ready(page);
  assert.equal(await read(page,'#mica-name'),'None · Original');
  assert.equal(await fingerprint(page),baked,'finish changes apply only to the next stroke');
  console.log('OK · legacy wet ink resumes, old marks preserved, automatic and manual mica persist');
});
