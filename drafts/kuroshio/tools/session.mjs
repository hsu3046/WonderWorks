// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Run on the repository checkout with its local Chrome runner.
import assert from 'node:assert/strict';
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as wait} from 'node:timers/promises';
import {preview} from 'vite';
import {launch,base,out} from './look.mjs';

const server=process.argv.includes('--built')?await preview({
  root:resolve(import.meta.dirname,'..'),preview:{host:'127.0.0.1',port:4241,strictPort:true},base:'./'
}):null;
const portable=process.argv.includes('--portable');
const url=portable?pathToFileURL(resolve(import.meta.dirname,'../../../local-assets/kuroshio/Kuroshio.html')).href:
  server?.resolvedUrls.local[0]??base;
const {browser,page,errors}=await launch();
const visit=(params='test')=>page.goto(url+'?'+params,{waitUntil:'load'});
const waitCanvas=()=>page.waitForSelector('#scene canvas',{timeout:25000});
const pose=()=>page.evaluate(()=>JSON.parse(document.querySelector('canvas').dataset.pose));
const snap=name=>page.screenshot({path:out+'/'+(portable?'portable-':'')+name+'.jpg',quality:95});
const key=k=>page.keyboard.press(k);
const report=[];
const pass=step=>{report.push(step);console.log(step)};
const seen=new Set(),warnings=[],messages=[];
page.on('request',r=>seen.add(r.url()));
page.on('console',entry=>{if(entry.type()==='warning')warnings.push(entry.text())});
page.on('requestfailed',r=>{if(!r.url().endsWith('.mp4'))messages.push([r.url(),r.failure()?.errorText])});
page.setDefaultTimeout(8500);
try {
  const cdp=await page.createCDPSession();
  if(portable)await page.setOfflineMode(true);
  const downloadPath=out+'/photos-'+Date.now();
  await mkdir(downloadPath,{recursive:true});
  await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath});
  await page.evaluateOnNewDocument(()=>{
    const original=window.AudioContext;
    window.AudioContext=class extends original{
      constructor(...args){super(...args);window.testAudio=this}
      createDynamicsCompressor(){
        const output=super.createDynamicsCompressor();
        window.testMeter=this.createAnalyser();
        output.connect(window.testMeter);
        return output;
      }
      async decodeAudioData(data){
        const decoded=await super.decodeAudioData(data);
        (window.durations??=[]).push(decoded.duration);
        return decoded;
      }
    };
  });
  await page.setViewport({width:1440,height:850,deviceScaleFactor:1});
  await visit();await waitCanvas();
  await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.pose).time>.075);
  const live=await pose();
  assert.equal(live.paused,false);
  assert.equal(await page.$eval('#sound',b=>b.getAttribute('aria-pressed')),'false');
  assert.equal([...seen].some(s=>s.endsWith('.m4a')||s.endsWith('kuroshio.mp4')),false);
  if(portable){
    const count=await page.evaluate(()=>document.querySelectorAll('script[id$=".glb"][data-url]').length);
    assert.equal(count,16);
    assert.equal(await page.evaluate(()=>document.querySelectorAll('script[id$=".m4a"][data-url],script[id$=".mp4"][data-url]').length),0);
    assert.equal(await page.$eval('#photo use',u=>u.getBBox().width>5),true);
    pass('Direct file launch with the network disabled and all sixteen embedded models decoded');
  }else assert.equal([...seen].filter(s=>s.endsWith('.glb')).length,16);
  assert.equal(live.speed,.75);
  assert.deepEqual(await page.$$eval('.tools button',nodes=>nodes.map(n=>n.id)),['sound','photo','wide','settings-toggle']);
  assert.equal(await page.$('nav,#ww-guide #wide,#pause,#reset'),null);
  await snap('playing');
  pass('Desktop opens live with 16 bundled models and no media autoplay');
  const audioStarted=()=>page.waitForFunction(()=>window.testAudio?.state==='running'&&window.durations?.length===2);
  await page.keyboard.down('w');await page.keyboard.down('d');
  await wait(520);
  const forward=await pose();
  assert.ok(forward.eye.approach>.09&&forward.eye.x>.10);
  await page.keyboard.up('d');await page.keyboard.up('w');
  await audioStarted();
  await page.waitForFunction(()=>{
    const wave=new Float32Array(window.testMeter.fftSize);
    window.testMeter.getFloatTimeDomainData(wave);
    return wave.some(v=>Math.abs(v)>.025);
  });
  const lengths=await page.evaluate(()=>window.durations.sort((a,b)=>a-b));
  assert.ok(Math.abs(lengths[0]-53)<.06&&Math.abs(lengths[1]-134.5735)<.06);
  await page.keyboard.down('s');await page.keyboard.down('a');await wait(530);
  await page.keyboard.up('a');await page.keyboard.up('s');
  const backStep=await pose();
  assert.ok(backStep.eye.approach<forward.eye.approach&&backStep.eye.x<forward.eye.x);
  await key('r');
  pass('First key unlocks both tracks with measurable output, WASD supports held keys and diagonals');
  await key('Space');await wait(160);
  const held=await pose();
  assert.ok(held.paused);
  await wait(250);
  assert.deepEqual(await pose(),held);
  await page.click('#settings-toggle');
  await page.waitForSelector('#ww-guide[open]');
  await snap('settings');
  const fades=[];
  for(const target of [0,1,0]){
    await page.click('#crowd');
    await wait(420);
    const middle=await pose();
    assert.ok(middle.opacity>0&&middle.opacity<1&&middle.time===held.time);
    fades.push(middle.opacity.toFixed(2));
    await page.waitForFunction(target=>JSON.parse(document.querySelector('canvas').dataset.pose).opacity===target,{},target);
  }
  pass('Visitors fade in both directions in the open guide, midpoint samples '+fades.join(', '));
  await page.focus('#speed');await key('ArrowLeft');
  assert.equal(await page.$eval('output',n=>n.value),'0.5×');
  await key('Escape');await wait(180);
  const back=await pose();
  assert.ok(back.paused&&!back.crowd&&back.time===held.time);
  await snap('quiet');
  pass('Manual pause survives settings, speed changes, audience toggle and Escape');
  await page.mouse.move(944,484);await page.mouse.down();
  await page.mouse.move(693,570,{steps:12});
  await page.mouse.up();
  await page.mouse.wheel({deltaY:-170});
  await page.waitForFunction(()=>{
    const {eye}=JSON.parse(document.querySelector('canvas').dataset.pose);
    return eye.x>.23&&eye.y>.19&&eye.approach>.127;
  });
  const dragged=await pose();
  assert.equal(dragged.time,held.time);
  await key('4');
  await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.pose).eye.approach>.82);
  await snap('close-paused');
  await key('ArrowLeft');await key('+');await wait(400);
  const walked=await pose();
  assert.ok(walked.eye.x<.245&&walked.eye.approach>.88&&walked.paused);
  pass('Drag, wheel, position keys, arrow keys and zoom update the paused camera only');
  await page.click('#photo');
  for(let i=0;i<32&&!(await readdir(downloadPath)).some(n=>n.endsWith('.png'));i++)await wait(150);
  const file=(await readdir(downloadPath)).find(n=>n.endsWith('.png'));
  assert.ok(file,'expected PNG');
  const png=await readFile(downloadPath+'/'+file);
  assert.ok(png.length>80000&&png.readUInt32BE(16)===1440&&png.readUInt32BE(20)===850);
  pass('Camera downloads a full-size 1440 × 850 PNG without controls');
  await key('r');await wait(220);
  const reset=await pose();
  assert.equal(reset.speed,.75);
  assert.ok(reset.paused&&reset.crowd&&reset.time===0);
  assert.deepEqual(reset.eye,{x:0,y:0,approach:0});
  for(const [station,wanted] of [['4',0],['2',1]]){
    await key(station);
    await page.waitForFunction(opacity=>JSON.parse(document.querySelector('canvas').dataset.pose).opacity===opacity,{},wanted);
    const stop=await pose();
    assert.ok(stop.paused&&stop.crowd&&stop.time===0);
  }
  pass('Visitors disappear near the pane and return opaque while the fish are paused');
  if(await page.evaluate(()=>document.fullscreenEnabled)){
    for(const wanted of [true,false]){
      await page.click('#wide');
      await page.waitForFunction(full=>!!document.fullscreenElement===full&&!document.querySelector('dialog').open,{},wanted);
    }
    pass('Enter and leave fullscreen from the toolbar');
  }
  await key('Space');
  await page.waitForFunction(()=>!JSON.parse(document.querySelector('canvas').dataset.pose).paused);
  await audioStarted();
  await key('Space');
  await page.waitForFunction(()=>window.testAudio?.state==='suspended');
  assert.equal(await page.$eval('#sound',b=>b.getAttribute('aria-pressed')),'true');
  await key('Space');
  await page.waitForFunction(()=>window.testAudio?.state==='running');
  await key('/');
  await page.waitForSelector('#ww-guide[open]');
  await wait(400);
  await audioStarted();
  await page.mouse.click(12,622);
  await page.waitForFunction(()=>window.testAudio?.state==='running');
  pass('Reset, pause/resume, uninterrupted music under settings and backdrop close');
  const other=await browser.newPage();
  await other.bringToFront();await wait(520);
  assert.ok(await page.evaluate(()=>document.hidden));
  const hidden=await pose();
  await wait(210);
  assert.deepEqual(await pose(),hidden);
  await other.close();
  await page.bringToFront();
  await page.waitForFunction(()=>!document.hidden&&window.testAudio.state==='running');
  await wait(120);
  const visible=await pose();
  assert.ok(visible.frame>hidden.frame&&visible.time-hidden.time<.55);
  await key('m');
  await page.waitForFunction(()=>window.testAudio.state==='suspended');
  pass('Switching tabs suspends the clock, with no jump when returning');
  await page.mouse.move(71,151);
  await page.waitForSelector('#hud.idle');
  await wait(600);
  assert.equal(await page.$eval('#hud',n=>getComputedStyle(n).opacity),'0');
  await page.mouse.move(188,222);
  await page.waitForSelector('#hud:not(.idle)');
  await key('w');
  await page.mouse.click(624,365);
  assert.equal(await page.$eval('#sound',b=>b.getAttribute('aria-pressed')),'false');
  pass('Controls reappear and manual mute survives walking and clicks');
  for(const gesture of ['#settings-toggle','#sound','m','canvas']){
    await visit();await waitCanvas();
    if(gesture==='m')await key('m');else await page.click(gesture);
    await audioStarted();
    assert.equal(await page.$eval('#sound',b=>b.getAttribute('aria-pressed')),'true');
  }
  pass('Settings, speaker, M and a canvas click each start music on a fresh visit');
  // Hold a model request so M lands before the live controls are installed.
  const hold=await page.evaluateOnNewDocument(()=>{
    const fetchAsset=window.fetch;
    const ready=new Promise(resolve=>{window.releaseModels=resolve});
    window.fetch=async function(input,...args){
      const url=input.url??String(input);
      if(url.endsWith('.glb')||url.startsWith('blob:')){
        window.waitingForModel=true;
        await ready;
      }
      return fetchAsset.call(this,input,...args);
    };
  });
  await visit();
  await page.waitForFunction(()=>window.waitingForModel);
  assert.equal(await page.$('#scene canvas'),null);
  await key('m');
  assert.equal(await page.$eval('#sound',b=>b.getAttribute('aria-pressed')),'true');
  await page.evaluate(()=>window.releaseModels());
  await page.removeScriptToEvaluateOnNewDocument(hold.identifier);
  await waitCanvas();await audioStarted();
  await key('m');await key('w');
  assert.equal(await page.$eval('#sound',b=>b.getAttribute('aria-pressed')),'false');
  pass('M starts audio during model loading and toggles exactly once after arrival');
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await visit();await waitCanvas();
  await wait(230);
  const still=await pose();
  assert.ok(still.paused&&still.time>50&&still.time<51);
  await snap('phone-standing');
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  assert.equal(overflow,false);
  const tap=selector=>page.tap(selector);
  await tap('#settings-toggle');await page.waitForSelector('#ww-guide[open]');await snap('phone-guide');
  await tap('#close');await wait(120);

  const left=await pose();
  assert.ok(left.paused&&left.eye.x===0&&left.time===still.time);
  const send=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p.map(([x,y],id)=>({x,y,id}))});
  await send('touchStart',[[231,390]]);
  await send('touchMove',[[178,431]]);
  await send('touchEnd',[]);
  await wait(110);
  const pan=await pose();
  assert.ok(pan.eye.x>left.eye.x+.15&&pan.eye.y>left.eye.y+.07);
  await send('touchStart',[[146,392],[234,394]]);
  await send('touchMove',[[104,393],[277,395]]);
  await send('touchEnd',[]);
  await wait(155);
  const zoom=await pose();
  assert.ok(zoom.eye.approach>pan.eye.approach+.32&&zoom.time===still.time);
  await tap('canvas');await audioStarted();await wait(300);
  assert.ok((await pose()).time>still.time);
  await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await wait(320);await snap('rotated');
  assert.equal(await page.$eval('canvas',c=>c.width/c.height),844/390);
  pass('Reduced motion, taps, touch drag, pinch, keyboard-independent play and landscape rotation');
  if(process.argv.includes('--film')) {
    await page.setViewport({width:1200,height:800,deviceScaleFactor:1});
    await page.emulateMediaFeatures([]);
    for(const forced of [true,false]){
      if(!forced)await page.evaluateOnNewDocument(()=>{
        const context=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl2'?null:context.call(this,k,...args)};
      });
      await visit(forced?'renderer=recording':'');
      await page.waitForFunction(()=>document.querySelector('video').currentTime>.25);
      const media=await page.$eval('video',v=>[v.videoWidth,v.videoHeight,v.duration,v.muted,v.controls]);
      assert.deepEqual(media,[1200,800,30,true,true]);
      assert.equal(await page.$('#scene canvas'),null);
      await snap(forced?'fallback':'no-webgl');
      await key('m');
      await audioStarted();
      await page.waitForFunction(()=>document.querySelector('video').currentTime>.75);
    }
    pass('Labelled recording plays on request and when WebGL 2 is unavailable');
  }
  assert.deepEqual([...seen].filter(u=>u.startsWith('http')&&!u.startsWith(url)),[]);
  assert.deepEqual(errors,[]);
  assert.deepEqual(messages,[]);
  assert.deepEqual(warnings.filter(x=>!(/ReadPixels|WebGL 2 unavailable|The AudioContext was not allowed to start/.test(x))),[]);
  pass('No external requests, page errors, unexpected warnings or missing assets');
  await writeFile(out+(portable?'/portable-session.json':server?'/production-session.json':'/session.json'),JSON.stringify({report,downloadPath},null,2));
} catch(e){
  await snap('failed');
  console.error('State',await page.evaluate(()=>({guide:document.querySelector('dialog')?.open,active:document.activeElement.id,audio:window.testAudio?.state,canvas:document.querySelector('canvas')?.dataset.pose})),warnings,messages,errors);
  throw e;
} finally {
  await browser.close();
  await server?.close();
}
