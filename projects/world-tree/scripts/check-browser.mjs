// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Run against the dev URL, a built preview or a portable file:// URL. No network is
// allowed in the portable-file case. None of these probes are present in the work itself.
import {browser,monitor} from './camera.mjs';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
const [url='http://127.0.0.1:4209/',folder=resolve(tmpdir(),'world-tree-qa'),scope='all']=process.argv.slice(2);
const offline=url.startsWith('file:');
await mkdir(folder,{recursive:true});
const b=await browser();
async function load({mobile=false,reduce=false,mode='',js=true}={}){
  const page=await b.newPage(), errors=monitor(page);
  if(offline){
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('External '+r.url())});
    await page.setOfflineMode(true);
  }
  await page.setViewport(mobile?{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}:
    {width:1180,height:740,deviceScaleFactor:1});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:reduce?'reduce':'no-preference'}]);
  await page.setJavaScriptEnabled(js);
  await page.evaluateOnNewDocument(()=>{
    const orig=WebGL2RenderingContext.prototype.drawElements;
    window.calls=0;
    WebGL2RenderingContext.prototype.drawElements=function(...args){window.calls++;return orig.apply(this,args)};
    const source=AudioBufferSourceNode.prototype.start;
    window.stems=[];
    const connect=AudioBufferSourceNode.prototype.connect;
    AudioBufferSourceNode.prototype.connect=function(...args){
      if(this.buffer?.duration>143)window.songLevel=args[0].gain;
      return connect.apply(this,args);
    };
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer)window.stems.push([this.buffer.duration,this.loop,this.loopStart,this.loopEnd,args[1]]);
      return source.apply(this,args);
    };
    const compressor=AudioContext.prototype.createDynamicsCompressor;
    AudioContext.prototype.createDynamicsCompressor=function(){
      const last=compressor.call(this);
      const analyser=this.createAnalyser();
      analyser.fftSize=4096;
      const buffer=new Float32Array(analyser.fftSize);
      last.connect(analyser);
      const bus=this.createMediaStreamDestination();
      last.connect(bus);
      const recorder=new MediaRecorder(bus.stream,{mimeType:'audio/webm;codecs=opus'});
      const pages=[];
      recorder.ondataavailable=e=>pages.push(e.data);
      recorder.start();
      window.mix={context:this,level(){
        analyser.getFloatTimeDomainData(buffer);
        return Math.max(...buffer.map(v=>Math.abs(v)));
      },finish(){
        return new Promise(resolve=>{
          recorder.onstop=()=>{
            const read=new FileReader();
            read.onload=()=>resolve(read.result.split(',')[1]);
            read.readAsDataURL(new Blob(pages));
          };
          recorder.stop();
        });
      }};
      return last;
    };
  });
  await page.goto(url+mode,{waitUntil:'domcontentloaded',timeout:60000});
  if(js)await page.waitForFunction(()=>document.body.dataset.mode,{timeout:30000});
  if(!mode&&js)assert.equal(await page.evaluate(()=>document.body.dataset.mode),'live',errors.join('\n'));
  const capture=name=>page.screenshot({path:resolve(folder,name+'.png')});
  const pressed=key=>page.$eval(key,el=>el.getAttribute('aria-pressed')==='true');
  const running=async state=>{
    await wait(140);
    const start=await page.evaluate(()=>window.calls);
    await wait(210);
    const end=await page.evaluate(()=>window.calls);
    assert.equal(end>start,state,'drawing '+start+' to '+end);
  };
  const key=code=>page.keyboard.press(code);
  const finish=async()=>{await page.close();assert.deepEqual(errors,[])};
  return {page,finish,pressed,key,capture,running};
}
async function live(){
  const {page:p,finish,pressed,capture,key,running}=await load();
  assert.equal(await pressed('#sound'),false);
  assert.equal(await p.evaluate(()=>!!window.mix),false);
  await running(true);await capture('live');
  const state=()=>p.evaluate(()=>[mix.context.state,mix.level()]);
  await key('Space');await running(false);
  await key('m');await wait(460);
  assert.equal((await state())[0],'suspended');
  await key('Space');await running(true);
  await wait(470);
  const [active,level]=await state();
  assert.equal(active,'running');assert.ok(level>.001&&level<.98);
  await p.waitForFunction(()=>stems.some(([d,loop])=>loop&&d>143)&&stems.some(([d])=>d>8.9&&d<9.1));
  const tracks=()=>p.evaluate(()=>stems.filter(([d])=>d>8));
  const carols=(await tracks()).filter(([d])=>d>143);
  assert.equal(carols.length,1);assert.equal(carols[0][3]-carols[0][2],140);
  assert.ok(await pressed('#music'));await key('n');assert.equal(await pressed('#music'),false);
  await wait(540);assert.ok((await state())[1]>.0002);
  await p.click('#music');assert.ok(await pressed('#music'));await wait(620);
  const stemsAtStart=(await tracks()).length;
  await p.mouse.click(590,366);await wait(230);
  assert.equal((await tracks()).length,stemsAtStart+1);
  console.log('Ambient peak',level,'after tap',await state());
  await key('Enter');await wait(970);
  await p.click('#mode');
  await p.click('[data-view="3"]');await key('Space');
  assert.ok(await pressed('#pause'));assert.ok(await pressed('[data-view="3"]'));
  await running(false);
  assert.equal((await state())[0],'suspended');
  await p.click('#guide');
  assert.ok(await p.$eval('#notes',el=>el.open));await capture('guide');
  await key('Escape');await running(false);assert.ok(await pressed('#pause'));
  await p.click('[data-view="2"]');await capture('rest');
  await key('Space');await running(true);await wait(450);
  assert.equal((await state())[0],'running');
  await key('?');await running(false);await wait(210);assert.equal((await state())[0],'suspended');
  await p.click('#close');await running(true);
  await wait(400);assert.equal((await state())[0],'running');
  await key('n');await wait(670);
  assert.ok(await p.evaluate(()=>songLevel.value<.012));
  await key('m');await wait(320);
  assert.equal((await state())[0],'suspended');
  await key('n');await wait(640);
  assert.ok(await pressed('#sound')&&await pressed('#music'));
  assert.ok(await p.evaluate(()=>songLevel.value>.19),'Restoring N must reopen the existing gain');
  const songs=(await tracks()).filter(([d])=>d>143);
  assert.equal(songs.length,1,'Pause, focus and score mute must not restart the music');
  console.log('OK carol, separate music switch and bell cues',await tracks());
  await key('m');await wait(430);
  assert.equal((await state())[0],'suspended');
  const audio=await p.evaluate(()=>mix.finish());
  await writeFile(resolve(folder,'sound.webm'),Buffer.from(audio,'base64'));
  console.log('OK pause → sound → play, click → Space, guide, quiet and resume');
  await key('t');await wait(200);assert.ok(await pressed('#tour'));
  await p.mouse.move(582,390);await p.mouse.down();await p.mouse.move(490,318,{steps:4});await p.mouse.up();
  assert.equal(await pressed('#tour'),false);
  await p.mouse.wheel({deltaY:-210});await key('ArrowLeft');await key('-');
  await key('Space');
  for(let i=1;i<=5;i++){
    await key(String(i));assert.ok(await pressed('[data-view="'+i+'"]'));
    await wait(150);await capture('view'+i);
  }
  await key('r');assert.equal(await p.$eval('#distance',el=>el.valueAsNumber),0);
  assert.equal(await p.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getError()),0);
  if(await p.evaluate(()=>document.fullscreenEnabled)){
    await key('f');await p.waitForFunction(()=>!!document.fullscreenElement,{timeout:4000});
    await key('f');await p.waitForFunction(()=>!document.fullscreenElement);
    console.log('OK fullscreen toggle');
  }
  await key('Space');await running(true);
  const other=await b.newPage();
  await other.bringToFront();await wait(140);
  if(await p.evaluate(()=>document.hidden)){await running(false);console.log('OK background tab rests')}
  await other.close();await p.bringToFront();await running(true);
  await finish();console.log('OK 5 views, drag cancellation, wheel and keys');
}
async function handheld(){
  const {page:p,finish,pressed,capture,running}=await load({mobile:true,reduce:true});
  assert.ok(await pressed('#pause'));await running(false);
  await capture('phone');
  await p.tap('#landing-3');await wait(170);await capture('phone-roots');
  assert.equal(await p.$eval('#distance',el=>el.valueAsNumber),10000);
  await p.tap('#landing-0');
  await p.tap('#step');await wait(1960);
  await p.tap('#tracks');await wait(160);
  assert.ok(await pressed('#tracks'));assert.ok(!await pressed('#step'));
  await capture('phone-tracks');
  await p.tap('#tracks');assert.ok(await pressed('#step'));
  await p.tap('#pause');await running(false);await p.tap('#landing-0');
  await p.tap('#watch');assert.ok(await pressed('#watch'));await wait(150);await capture('phone-owl');
  for(const [shot,name] of [['fox','붉은여우'],['squirrel','솔방울을 든 청설모'],['hare','겨울털 산토끼']]){
    await p.tap('#next');
    assert.equal(await p.$eval('#species',el=>el.textContent),name);
    await wait(150);await capture('phone-'+shot);
  }
  await p.tap('#mode');assert.ok(!await pressed('#watch'));
  await p.tap('#mode');
  await p.tap('[data-view="3"]');assert.ok(await pressed('[data-view="3"]'));await wait(110);
  await capture('phone-carving');
  const session=await p.createCDPSession();
  const send=(type,coords=[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints:coords.map(([x,y],id)=>({x,y,id}))});
  const changes=await p.evaluate(()=>window.calls);
  await send('touchStart',[[150,380],[240,400]]);
  await send('touchMove',[[99,360],[291,420]]);
  await send('touchEnd');await wait(170);
  assert.ok(await p.evaluate(()=>window.calls)>changes);await capture('phone-pinch');
  await p.tap('#guide');await capture('phone-guide');await p.tap('#close');await running(false);
  await p.tap('#tour');await running(true);assert.ok(await pressed('#tour'));
  await send('touchStart',[[155,400]]);await send('touchMove',[[95,450]]);
  await send('touchCancel');assert.equal(await pressed('#tour'),false);
  await p.touchscreen.tap(192,370);await p.tap('#pause');await running(false);
  for(const [width,height] of [[320,568],[844,390],[430,932]]){
    await p.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:2});
    await wait(250);
    assert.ok(await p.evaluate(()=>{
      const r=document.querySelector('#dock').getBoundingClientRect();
      return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight&&document.documentElement.scrollWidth===innerWidth;
    }));
    await capture('screen-'+width);
    await p.tap('#mode');await wait(90);
    assert.ok(await p.evaluate(()=>{
      const r=document.querySelector('#dock').getBoundingClientRect();
      return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight&&document.documentElement.scrollWidth===innerWidth;
    }));
    await capture('walk-'+width);
    await p.tap('#mode');
  }
  await finish();console.log('OK reduced motion, touch, pinch, guide, tour, rotation & 320px');
}
async function walk(){
  const {page:p,finish,pressed,key,capture,running}=await load();
  const metres=()=>p.$eval('#distance',el=>el.valueAsNumber);
  const sight=()=>p.$eval('#species',el=>el.textContent);
  assert.ok(await pressed('#step'));await wait(2540);assert.ok(await metres()>0);
  await key('v');await wait(1150);assert.ok(await pressed('#tracks'));assert.ok(!await pressed('#step'));
  const looking=await metres();await capture('bootprints');await wait(140);assert.equal(await metres(),looking);
  await p.keyboard.down('w');await wait(410);await p.keyboard.up('w');
  const backward=await metres();
  assert.ok(backward<looking-5,'W should walk towards the old prints after turning around');
  await p.keyboard.down('s');await wait(410);await p.keyboard.up('s');
  assert.ok(await metres()>backward+5,'S should back away from the old prints');
  await key('Escape');await wait(440);assert.ok(!await pressed('#tracks'));
  assert.ok(await pressed('#step'));assert.ok(await metres()>looking);
  await p.mouse.move(422,311);await p.mouse.down();await p.mouse.move(560,425,{steps:6});await p.mouse.up();
  assert.equal(await pressed('#step'),false);
  const stopped=await metres();await wait(210);assert.equal(await metres(),stopped);
  await running(true);
  await key('r');await p.keyboard.down('w');await wait(670);await p.keyboard.up('w');
  const at=await metres();assert.ok(at>5);
  await p.keyboard.down('s');await wait(360);await p.keyboard.up('s');assert.ok(await metres()<at);
  // Browser key repeats are not the movement clock. A release of the other
  // device (including the end of a pointer drag) must leave W held.
  await p.focus('#distance');
  await p.keyboard.down('w');await wait(110);
  assert.equal(await p.evaluate(()=>document.activeElement.id),'world');
  // Keep the horizontal turn short. After 90° a held W can legitimately
  // decrease the trail odometer. The independent half turn is tested above.
  const forward=async()=>{
    await p.waitForFunction(d=>document.querySelector('#distance').valueAsNumber>d+5,
      {timeout:5000},await metres());
  };
  await p.keyboard.down('ArrowLeft');await forward();await p.keyboard.up('ArrowLeft');
  await p.keyboard.down('ArrowUp');await p.keyboard.down('d');await forward();
  await p.keyboard.up('d');await forward();
  await p.keyboard.up('ArrowUp');await forward();
  await p.mouse.move(301,231);await p.mouse.down();await p.mouse.move(460,298,{steps:5});await p.mouse.up();
  await forward();
  await p.keyboard.down('ArrowLeft');
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
  const afterBlur=await metres();await wait(230);assert.equal(await metres(),afterBlur);
  await p.keyboard.up('w');await p.keyboard.up('ArrowLeft');
  await p.mouse.wheel({deltaY:428});await wait(460);assert.ok(await metres()>at);
  await p.click('#landing-1');await capture('clearing');
  const creek=await metres();assert.ok(creek>1600&&creek<2500);
  await key('g');await wait(470);assert.ok(await metres()>creek);
  await key('End');await wait(190);await capture('up');
  assert.equal(await metres(),10000);assert.equal(await pressed('#step'),false);
  await key('g');await wait(400);assert.ok(await metres()<110);
  await key('r');await key('b');assert.equal(await sight(),'눈올빼미');
  for(let i=0;i<9;i++){
    if(i===2)assert.equal(await sight(),'솔방울을 든 청설모');
    if(i===3)assert.equal(await sight(),'겨울털 산토끼');
    await wait(115);await capture('sight-'+i);
    await key(i<3?'b':'ArrowRight');
  }
  assert.equal(await sight(),'눈올빼미');
  await p.click('#previous');assert.equal(await sight(),'흰 사슴');
  const deer=await metres();
  await key('Escape');assert.equal(await pressed('#watch'),false);
  assert.equal(await metres(),deer);
  await key('3');await key('g');await wait(300);assert.ok(await metres()>deer);
  await key('Space');await running(false);
  await p.$eval('#distance',el=>{el.value='5123';el.dispatchEvent(new Event('input',{bubbles:true}))});
  assert.equal(await metres(),5123);
  await p.click('#step');await running(true);assert.ok(await metres()>5123);
  await finish();
  console.log('OK walk, pause, free look, manual movement, 9 wildlife viewpoints, slide, skip and resume');
}
async function zenith(){
  const page=await b.newPage(),errors=monitor(page);
  if(offline)await page.setOfflineMode(true);
  await page.setViewport({width:707,height:441});
  await page.goto(url+'?still',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.draw,{timeout:45000});
  const bad=await page.evaluate(()=>{
    const ctx=document.createElement('canvas').getContext('2d');
    window.draw(132.031,130);
    ctx.drawImage(document.querySelector('canvas'),270,50,160,160,0,0,160,160);
    const rgba=ctx.getImageData(5,5,150,140).data;
    return rgba.filter((v,i)=>i%4===0&&v<5&&rgba[i+1]<10&&rgba[i+2]<18).length;
  });
  await page.close();assert.deepEqual(errors,[]);
  assert.ok(bad<500,'non-finite bloom near zenith, dark pixels '+bad);
  console.log('OK 707 × 441 zenith, dark pixels',bad);
}
async function noscript(){
  const {page:p,finish,capture}=await load({js:false});
  assert.equal(await p.evaluate(()=>document.body.dataset.ready),undefined);
  const check=await p.evaluate(()=>{
    const v=document.querySelector('video');
    return [v.controls,v.clientWidth>0,!!document.querySelector('#world').clientWidth,!!document.querySelector('#load').clientWidth];
  });
  assert.deepEqual(check,[true,true,false,false]);
  await capture('without-script');
  await p.focus('video');await p.keyboard.press('Space');
  await wait(1100);
  const motion=await p.evaluate(()=>document.querySelector('video').currentTime);
  assert.ok(motion>0,'Native play works without scripting');
  await capture('without-script-playing');await finish();
  console.log('OK native movie without JavaScript');
}
async function unsupported(){
  const p=await b.newPage(),errors=monitor(p);
  if(offline)await p.setOfflineMode(true);
  await p.setViewport({width:844,height:390,hasTouch:true,isMobile:true});
  await p.evaluateOnNewDocument(()=>{
    const orig=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(mode,...args){
      return mode==='webgl2'?null:orig.call(this,mode,...args);
    };
  });
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>document.body.dataset.mode==='recording');
  await p.waitForFunction(()=>document.querySelector('video').readyState>=1);
  await p.screenshot({path:resolve(folder,'not-supported.png')});
  const state=await p.evaluate(()=>{
    const movie=document.querySelector('video'), b=document.getElementById('reload');
    return [document.querySelector('#reason').innerText.includes('WebGL 2'),movie.getBoundingClientRect().top>=0,
      b.getBoundingClientRect().bottom<=innerHeight,movie.duration];
  });
  await p.close();assert.deepEqual(errors,[]);
  assert.deepEqual(state,[true,true,true,30]);
  console.log('OK unsupported graphics in landscape');
}
async function playback(mode){
  const {page:p,finish,capture}=await load({mode});
  if(!mode)await p.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await p.waitForFunction(()=>document.body.dataset.mode==='recording');
  assert.ok(await p.$eval('#reason',el=>el.innerText.includes('녹화')||el.innerText.includes('무음')));
  await p.waitForFunction(()=>document.querySelector('video').readyState>=1);
  const video=await p.evaluate(async()=>{
    const v=document.querySelector('video');await v.play();
    return [v.duration,v.videoWidth,v.videoHeight,v.muted];
  });
  assert.deepEqual(video,[30,1200,800,true]);
  await p.waitForFunction(()=>document.querySelector('video').currentTime>.2);
  await capture('recording'+(mode?'-requested':'-context-loss'));
  await finish();console.log('OK recording',mode||'after context loss',video);
}
try{
  if(['all','walk','ui'].includes(scope)){await walk();await zenith()}
  if(['all','live','ui'].includes(scope))await live();
  if(['all','mobile','ui'].includes(scope))await handheld();
  if(['all','fallback'].includes(scope)){await playback('?renderer=recording');await playback('')}
  if(['all','plain'].includes(scope)){await noscript();await unsupported()}
}finally{await b.close()}
