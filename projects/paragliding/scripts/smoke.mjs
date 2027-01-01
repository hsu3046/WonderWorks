// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Play the built page through ordinary browser input. The manual clock
// only skips the long glide to an approach or a water landing.
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {launch,ready} from './browser.mjs';
const url='http://127.0.0.1:'+Number(process.env.PORT||5173)+'/';
const out=resolve(process.argv[2]||await mkdtemp(join(tmpdir(),'highline-qa-')));
const select=process.argv[3]||'all';
await mkdir(out,{recursive:true});
const downloads=await mkdtemp(join(out,'photos-'));
const errors=[];
const browser=await launch();
const observe=async(width,height,touch=false)=>{
  const p=await browser.newPage();
  await p.setViewport({width,height,deviceScaleFactor:1,hasTouch:touch,isMobile:touch});
  await p.evaluateOnNewDocument(()=>{
    window.drawCount=0;
    const proto=WebGL2RenderingContext.prototype;
    window.surfaces=[];
    const reserve=proto.texStorage2D;
    proto.texStorage2D=function(target,levels,format,w,h){
      window.surfaces.push([w,h]);
      return reserve.call(this,target,levels,format,w,h);
    };
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
      const draw=proto[name];
      proto[name]=function(...args){window.drawCount++;return draw.apply(this,args)};
    }
    if(window.AudioContext)window.AudioContext=class extends AudioContext {
      constructor(...args){super(...args);window.lastContext=this}
    };
  });
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,270))});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('requestfailed',r=>errors.push(r.url().slice(0,180)));
  return p;
};
const shot=(p,name)=>p.screenshot({path:join(out,name+'.png')});
const state=p=>p.evaluate(()=>document.body.dataset.state);
const press=(p,code)=>p.keyboard.press(code);
const idle=async p=>{
  // A deliberate final still replaces the adaptive playback frame. Let
  // that draw finish, even on a software renderer under heavy load.
  await p.evaluate(()=>document.hidden?null:new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
  await delay(470);
  const check=()=>p.evaluate(()=>[drawCount,highline.flight().time,lastContext?.state]);
  const a=await check();
  await delay(690);
  const b=await check();
  assert.deepEqual(a,b,'A paused or hidden scene changed');
  assert.equal(a[2],'suspended');
};
const chartSite=async(p,n)=>{
  await p.click('#map');
  await p.click('#places button:nth-child('+n+')');
  assert.equal(await state(p),'ready');
  assert.equal(await p.evaluate(()=>highline.flight().course),n-1);
};

async function desktop(){
  const p=await observe(1280,800);
  const cdp=await p.createCDPSession();
  await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
  await ready(p,url+'?manual');
  assert.equal(await state(p),'ready');
  assert.ok(await p.$eval('#sound + #fullscreen',b=>b.offsetWidth>=44));
  assert.equal(await p.evaluate(()=>document.querySelectorAll('[id]').length===new Set([...document.querySelectorAll('[id]')].map(n=>n.id)).size),true);
  assert.equal(await p.evaluate(()=>document.querySelector('#sound').getAttribute('aria-pressed')),'false');
  const rate=()=>p.$eval('#rates [aria-pressed="true"]',b=>b.dataset.rate);
  assert.equal(await rate(),'2');
  for(const expected of ['4','1','2']){
    await press(p,'KeyX');
    assert.equal(await rate(),expected);
  }
  await shot(p,'ready');
  await p.click('#go');
  const audible=()=>p.$eval('#sound',n=>n.getAttribute('aria-pressed'));
  assert.equal(await audible(),'false');
  await press(p,'KeyQ');
  await p.waitForFunction(()=>window.lastContext?.state==='running');
  assert.equal(await audible(),'true');
  await press(p,'KeyM');
  await press(p,'KeyQ');
  assert.equal(await audible(),'false');
  await p.click('#sound');
  await p.waitForFunction(()=>window.lastContext?.state==='running');
  await p.keyboard.down('ArrowRight');
  await p.waitForFunction(()=>highline.flight().roll>.22);
  await p.keyboard.up('ArrowRight');
  await press(p,'Digit1');
  assert.equal(await p.evaluate(()=>highline.view.first),true);
  await shot(p,'first');
  await press(p,'Space');
  assert.equal(await state(p),'paused');
  await idle(p);
  const time=await p.evaluate(()=>highline.flight().time);
  await p.click('#guide');
  await p.waitForSelector('#helpPanel[open]');
  await p.click('#rates [data-rate="4"]');
  await p.click('#suns [data-sun="2"]');
  await p.click('#calm');
  await p.click('#beeps');
  await shot(p,'guide');
  await p.click('#helpPanel .close');
  assert.equal(await state(p),'paused');
  assert.equal(await p.evaluate(()=>highline.view.reduced),true);
  assert.equal(await p.evaluate(()=>highline.flight().time),time);
  await press(p,'Digit3');
  await p.mouse.move(716,401);
  await p.mouse.down();
  await p.mouse.move(866,332,{steps:3});
  await p.mouse.up();
  await p.mouse.wheel({deltaY:-128});
  await p.waitForFunction(()=>Math.abs(highline.view.yaw)>.14&&highline.view.zoom>1.1);
  await shot(p,'paused');
  await p.click('#photo');
  for(let n=0;n<80&&!(await readdir(downloads)).some(f=>f.endsWith('.png'));n++)await delay(100);
  const files=(await readdir(downloads)).filter(f=>f.endsWith('.png'));
  assert.equal(files.length,1);
  const image=await readFile(join(downloads,files[0]));
  assert.equal(image.toString('ascii',1,4),'PNG');
  assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20)],[1280,800]);
  await p.mouse.click(640,300,{count:2});
  assert.equal(await p.evaluate(()=>highline.view.zoom),1);
  await press(p,'KeyH');
  assert.ok(await p.evaluate(()=>document.getElementById('hud').hidden));
  await p.mouse.click(648,382);
  assert.ok(await p.evaluate(()=>!document.getElementById('hud').hidden));
  await press(p,'Space');
  assert.equal(await state(p),'playing');
  await p.waitForFunction(t=>highline.flight().time>t+1.4,{},time);
  await press(p,'KeyG');
  await p.waitForSelector('#atlas[open]');
  await idle(p);
  await press(p,'Escape');
  await p.waitForFunction(()=>!document.querySelector('dialog[open]')&&lastContext.state==='running');
  const cover=await browser.newPage();
  await cover.bringToFront();
  assert.equal(await p.evaluate(()=>document.hidden),true);
  await idle(p);
  await cover.close();
  await p.bringToFront();
  await p.waitForFunction(()=>lastContext.state==='running');
  await p.click('#hold');
  await press(p,'KeyM');
  await press(p,'KeyL');
  assert.equal(await p.$eval('#suns [aria-pressed=true]',b=>b.dataset.sun),'0');
  await p.click('#locations');
  await p.click('#starts [data-run="1"]');
  await shot(p,'chart');
  await p.click('#places button:nth-child(2)');
  assert.equal(await p.evaluate(()=>highline.flight().onFoot),true);
  await press(p,'Space');
  await p.waitForFunction(()=>!highline.flight().onFoot&&highline.flight().clearance>4);
  await p.click('#hold');
  await press(p,'KeyR');
  assert.equal(await p.evaluate(()=>highline.flight().onFoot),true);
  await chartSite(p,4);
  await p.evaluate(()=>highline.go(122));
  assert.ok(await p.evaluate(()=>highline.flight().landTime>0&&document.getElementById('end').hidden));
  await p.evaluate(()=>highline.go(5));
  assert.ok(await p.evaluate(()=>highline.flight().groundTravel>20&&highline.flight().groundspeed>1&&document.getElementById('end').hidden));
  await p.evaluate(()=>highline.go(5));
  assert.equal(await state(p),'ended');
  assert.equal(await p.evaluate(()=>highline.flight().end),'landed');
  await delay(1250);
  await shot(p,'landed');
  assert.equal(await p.$$eval('#end button',buttons=>buttons.length),1);
  await p.click('#again');
  await p.waitForSelector('#atlas[open]');
  await press(p,'Escape');
  assert.equal(await state(p),'ended');
  await p.focus('#again');
  await press(p,'Enter');
  await p.waitForSelector('#atlas[open]');
  await p.click('#mapPins button:nth-child(5)');
  await p.evaluate(()=>highline.go(130));
  assert.equal(await p.evaluate(()=>highline.flight().end),'lake');
  await p.click('#again');
  await p.waitForSelector('#atlas[open]');
  await p.click('#places button:nth-child(5)');
  assert.equal(await state(p),'ready');
  await p.evaluate(()=>highline.go(130));
  await press(p,'KeyR');
  assert.deepEqual(await p.evaluate(()=>[highline.flight().site,highline.flight().time,highline.flight().end]),[4,0,null]);
  await press(p,'ArrowLeft');
  await p.waitForFunction(()=>highline.flight().roll<-.008);
  await press(p,'Space');
  await press(p,'KeyG');
  assert.equal(await p.$$eval('#mapPins button',a=>a.length),6);
  assert.equal(await p.$$eval('#places button',a=>a.length),6);
  assert.equal(await p.$eval('#places button:nth-child(6) em',n=>n.textContent),'585 m');
  await p.click('#places button:nth-child(6)');
  assert.equal(await state(p),'ready');
  const entry=()=>p.evaluate(()=>[highline.flight().byFerry,highline.flight().elapsed,
    document.getElementById('duration').textContent,document.getElementById('rateTag').hidden,
    document.querySelector('#suns [aria-pressed=true]').dataset.sun]);
  assert.deepEqual(await entry(),[true,0,'00:00',true,'2']);
  await shot(p,'sunset');
  await p.evaluate(()=>highline.go(16));
  assert.equal(await p.$eval('#duration',n=>n.textContent),'00:16');
  await p.evaluate(()=>highline.go(5.5));
  assert.ok(await p.evaluate(()=>highline.flight().settling&&document.getElementById('end').hidden));
  await shot(p,'contact');
  await p.evaluate(()=>highline.go(8));
  assert.equal(await state(p),'ended');
  await delay(1250);
  await shot(p,'water-log');
  assert.match(await p.$eval('#finalTime',n=>n.textContent),/^00:(19|20|21)$/);
  await p.click('#again');
  await p.waitForSelector('#atlas[open]');
  await p.click('#places button:nth-child(6)');
  assert.deepEqual(await entry(),[true,0,'00:00',true,'2']);
  await chartSite(p,5);
  assert.equal(await p.evaluate(()=>highline.flight().byFerry),false);
  await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
  // A long run creates several separate mesh pools. Check the inactive
  // levels as well as the ones visible when the page is actually closed.
  assert.deepEqual(await p.evaluate(()=>{
    highline.world.dispose();
    const {geometries,textures}=highline.renderer.info.memory;
    return [geometries,textures];
  }),[0,0]);
  await p.close();
  console.log('Desktop playback, running takeoff, cameras, sound, stillness, map, landing, reset, sunset, photo and GPU cleanup passed');
}

async function landscape(){
  const p=await observe(1200,800);
  await ready(p,url+'?manual&profile&clean');
  const cases=[[0,0],[0,5,true],[0,23],[0,1,true,true],[1,12],[2,15,true],[3,55],[3,114,true],[4,93]];
  const frames=await p.evaluate(async cases=>{
    const h=highline;
    // Compare the survey, vegetation, rock and village draws, excluding
    // the separate harness, shadow camera, mirror and post-process passes.
    const original=renderer.renderBufferDirect;
    let seen=[];
    renderer.renderBufferDirect=function(camera,scene,g,m,object,...args){
      if(camera===h.view.world&&!m.transparent){
        seen.push([object.id,g.id,g.index?.count||0,g.instanceCount??object.count??0]);
      }
      return original.apply(this,[camera,scene,g,m,object,...args]);
    };
    const rows=[];
    for(const [site,seconds,first,run] of cases){
      h.reset(site,!!run);
      h.view.first=!!first;
      h.integrate(seconds,{turn:0,bar:0});
      await new Promise(ok=>requestAnimationFrame(ok));
      const row=[];
      for(const play of [false,true,false]){
        // Force adaptation on hardware as well as software renderers.
        for(let n=0;n<(play?126:1);n++)h.world.adapt(1/20,play);
        seen=[];
        h.world.draw(h.flight(),0);
        row.push([renderer.domElement.width,seen.slice().sort((a,b)=>a[0]-b[0])]);
      }
      rows.push(row);
    }
    renderer.renderBufferDirect=original;
    return rows;
  },cases);
  for(const [[full,a],[small,b],[restored,c]] of frames){
    assert.ok(a.length>0&&small<full&&restored===full);
    assert.deepEqual(a,b);
    assert.deepEqual(b,c);
  }
  await p.close();
  console.log('Landscape geometry persisted through playback and pause at',frames.length,'locations');
}

async function handset(){
  const p=await observe(390,844,true);
  await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await ready(p,url+'?manual&site=4&sun=2');
  assert.equal(await p.evaluate(()=>highline.view.reduced),true);
  const allocation=await p.evaluate(()=>surfaces.filter(([w,h])=>w===h&&w>=2048).map(size=>size[0]));
  assert.equal(await p.$eval('#rates [aria-pressed="true"]',b=>b.dataset.rate),'1');
  assert.equal(allocation.filter(w=>w===2560).length,2);
  assert.ok(allocation.includes(2048)&&!allocation.includes(4096));
  await shot(p,'phone');
  await p.tap('#go');
  const box=await (await p.$('#stick')).boundingBox();
  assert.ok(box.width>90&&box.y>360);
  const finger=await p.touchscreen.touchStart(box.x+box.width/2,box.y+box.height/2);
  await finger.move(box.x+box.width*.89,box.y+box.height*.13);
  await p.waitForFunction(()=>highline.flight().steer>.19&&highline.flight().bar>.17);
  const look=await p.touchscreen.touchStart(301,412);
  await look.move(239,366);
  await p.waitForFunction(()=>highline.view.yaw>.1);
  await shot(p,'steer');
  await look.end();
  await finger.end();
  await p.waitForFunction(()=>Math.abs(highline.flight().steer)<.12);
  await p.tap('#hold');
  assert.equal(await state(p),'paused');
  const a=await p.touchscreen.touchStart(110,415);
  const b=await p.touchscreen.touchStart(214,415);
  await b.move(272,414);
  await b.end();await a.end();
  await p.waitForFunction(()=>highline.view.zoom>1.1);
  await p.evaluate(()=>highline.view.reset());
  await p.tap('#guide');
  await p.tap('#minimal');
  assert.ok(await p.evaluate(()=>document.querySelector('#hud').hidden));
  await p.touchscreen.tap(180,392);
  assert.ok(await p.evaluate(()=>!document.querySelector('#hud').hidden));
  assert.ok(await p.evaluate(()=>document.querySelector('#toast').hidden));
  await p.tap('#guide');
  await p.tap('#views [data-first="1"]');
  await p.tap('#helpPanel .close');
  assert.equal(await p.evaluate(()=>highline.view.first),true);
  await p.setViewport({width:844,height:390,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  assert.ok(await p.$eval('#sound + #fullscreen',b=>b.offsetWidth>=44));
  await p.waitForFunction(()=>highline.view.world.aspect>2);
  assert.equal(await state(p),'paused');
  await shot(p,'landscape');
  await p.tap('#map');
  await shot(p,'phone-atlas');
  await p.tap('#mapPins button:nth-child(6)');
  assert.ok(await p.evaluate(()=>highline.flight().byFerry));
  await p.close();
  console.log('Emulated touch, simultaneous steering and look, pinch, rotation and reduced motion passed');
}

async function fallback(){
  const p=await browser.newPage();
  await p.setViewport({width:920,height:638});
  const fault=await p.evaluateOnNewDocument(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type==='webgl2'?null:get.call(this,type,...args);
    };
  });
  await p.goto(url);
  await p.waitForFunction(()=>document.body.dataset.state==='unsupported'&&document.querySelector('video').currentTime>.15);
  await shot(p,'fallback');
  const cover=await browser.newPage();
  await cover.bringToFront();
  await p.waitForFunction(()=>document.hidden&&document.querySelector('video').paused,{polling:50});
  await cover.close();
  await p.bringToFront();
  await p.waitForFunction(()=>!document.hidden&&!document.querySelector('video').paused);
  await p.setViewport({width:844,height:390,hasTouch:true});
  await p.waitForSelector('#fallback:not([hidden])');
  await shot(p,'fallback-landscape');
  assert.ok(await p.$eval('#reload',b=>b.getBoundingClientRect().bottom<=window.innerHeight));
  await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await p.reload();
  await p.waitForSelector('#fallback:not([hidden])');
  assert.ok(await p.evaluate(()=>document.querySelector('video').paused));
  await p.removeScriptToEvaluateOnNewDocument(fault.identifier);
  await p.setRequestInterception(true);
  p.on('request',r=>r.url().includes('terrain')&&r.url().includes('.bin')?r.abort():r.continue());
  await p.goto(url);
  await p.waitForSelector('#fallback:not([hidden])');
  assert.match(await p.$eval('#errorText',e=>e.textContent),/비행 데이터/);
  await p.setRequestInterception(false);
  p.removeAllListeners('request');
  await ready(p,url+'?manual');
  await p.evaluate(()=>highline.renderer.getContext().getExtension('WEBGL_lose_context').loseContext());
  await p.waitForSelector('#fallback:not([hidden])');
  assert.match(await p.$eval('#errorText',e=>e.textContent),/그래픽 장치/);
  await p.close();
  console.log('WebGL unavailable, missing terrain, reduced motion movie and graphics device loss passed');
}
try{
  for(const test of [desktop,handset,fallback,landscape]){
    if(select==='all'||select===test.name)await test();
  }
  assert.deepEqual(errors,[]);
  console.log('Files',out);
}catch(error){
  for(const p of await browser.pages())if(p.url().startsWith(url)){
    const info=await p.evaluate(()=>[document.body.dataset.state,document.activeElement?.id,
      document.querySelector('dialog[open]')?.id,window.lastContext?.state,window.highline?.flight().time]).catch(()=>[]);
    console.error(info);
    await shot(p,'failed').catch(()=>{});
  }
  if(errors.length)console.error(errors);
  throw error;
}finally{await browser.close()}
