// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Check the actual Web Audio output. Browser automation mutes the device, not the graph.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readdirSync,writeFileSync} from 'node:fs';
import {openPage,sleep} from './browser.mjs';
const target=process.argv[2]??'dist/Plush-Parlor.html';
const web=/^https?:/.test(target),phone=process.argv.includes('--phone');
const url=web?target:pathToFileURL(resolve(target)).href;
const count=readdirSync(new URL('../public/sounds/',import.meta.url)).filter(f=>/\.(mp3|m4a)$/.test(f)).length;
const before=`
window.audioTest={requests:0,decoded:0,loops:[],contexts:0,oneShots:0,presses:0};
const stats=window.audioTest;
// The 500 → 280 Hz button strike accompanies both recorded and synthesized clicks.
const ramp=AudioParam.prototype.exponentialRampToValueAtTime;
AudioParam.prototype.exponentialRampToValueAtTime=function(value,end){
  if(value===280)stats.presses++;
  return ramp.call(this,value,end);
};
const fetchAsset=window.fetch;
window.fetch=(url,...args)=>{
  if(typeof url==='string'&&(url.startsWith('data:audio/')||url.includes('/sounds/')))stats.requests++;
  return fetchAsset(url,...args);
};
const decode=BaseAudioContext.prototype.decodeAudioData;
BaseAudioContext.prototype.decodeAudioData=async function(...args){
  const data=await decode.apply(this,args);stats.decoded++;return data;
};
const start=AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start=function(...args){
  if(this.buffer&&this.loop&&this.loopEnd)stats.loops.push([this.loopStart,this.loopEnd,this.buffer.duration]);
  if(this.buffer&&!this.loop)stats.oneShots++;
  return start.apply(this,args);
};
const connect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(dest,...args){
  const result=connect.call(this,dest,...args);
  if(dest===this.context.destination){
    stats.contexts++;
    const meter=this.context.createAnalyser(),wave=new Float32Array(meter.fftSize);
    connect.call(this,meter);
    window.soundClock=this.context;
    window.rms=()=>{
      meter.getFloatTimeDomainData(wave);
      return Math.sqrt(wave.reduce((sum,v)=>sum+v*v,0)/wave.length);
    };
  }
  return result;
};`;
// Reading the test meters must never count as a user activation.
const p=await openPage('about:blank',{width:phone?390:1280,height:phone?844:800,touch:phone,userGesture:false,before,limit:110});
const network=[];
p.on('Network.requestWillBeSent',({request})=>{if(/^https?:/.test(request.url))network.push(request.url.slice(-68));});
try{
  if(!web){
    await p.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    await p.send('Network.setBlockedURLs',{urls:['http://*','https://*']});
  }
  await p.send('Page.navigate',{url:url+'?test&preview'});
  await p.waitFor('!!window.game?.loop&&document.body.dataset.wwMode==="live"');
  assert.deepEqual(await p.evaluate("[audioTest.contexts,audioTest.requests,document.getElementById('sound').ariaPressed]"),[0,0,'false']);
  if(phone){
    const point=await p.evaluate(()=>{
      const r=document.getElementById('right').getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2};
    });
    await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await p.waitFor('game.machine.held');
    await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else await p.key('ArrowRight',.18);
  await p.waitFor('audioTest.decoded==='+count+'&&audioTest.loops.length===3&&rms()>.002',15);
  assert.deepEqual(await p.evaluate("[document.getElementById('sound').ariaPressed,game.machine.phase,audioTest.presses]"),['true','back',1]);
  const running='soundClock.state==="running"&&!game.loop.held';
  const frozen='soundClock.state==="suspended"';
  const stats=await p.evaluate('audioTest');
  assert.deepEqual(stats.loops.sort((a,b)=>a[1]-b[1]).map(([a,b,len])=>[a,b,Math.round(len)]),[[0,5,5],[0,25,25],[.5,90.5,91]]);
  const volumes=async (music,arcade,cabinet,first=false)=>{
    await p.click('#settings');await p.waitFor('game.loop.held&&'+frozen);
    if(first){
      await p.click('.mix summary');
      await p.evaluate("document.querySelector('.mix').scrollIntoView({block:'center'})");
      await sleep(120);
      const file=process.argv.find(v=>v.startsWith('--shot='));
      if(file)writeFileSync(file.slice(7),await p.screenshot());
    }
    const data=await p.evaluate(values=>[...document.querySelectorAll('.mix input')].map((el,i)=>{
      const rect=el.getBoundingClientRect();el.value=values[i];
      el.dispatchEvent(new Event('input',{bubbles:true}));
      return [el.nextElementSibling.textContent,rect.x>=0&&rect.right<=innerWidth&&rect.width>=70];
    }),[music,arcade,cabinet]);
    assert.deepEqual(data,[[music+'%',true],[arcade+'%',true],[cabinet+'%',true]]);
    await p.click('#guide .close');await p.waitFor(running);
    await sleep(850);
    return p.evaluate('rms()');
  };
  const quiet=await volumes(0,0,0,true);
  assert.ok(quiet<.0005,'Independent mix did not mute');
  const hall=await volumes(0,80,0);
  assert.ok(hall>.001,'Arcade ambience missing');
  const music=await volumes(70,0,0);
  assert.ok(music>.001,'Music missing');
  const idle=await volumes(0,0,85);
  assert.ok(idle<.0005,'Motor audible at rest');
  await p.send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowUp',code:'ArrowUp'});
  await p.waitFor('game.machine.held&&rms()>.002',3);
  const motor=await p.evaluate('rms()');
  await p.send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowUp',code:'ArrowUp'});
  await volumes(70,80,85);
  await p.key('p');await p.waitFor(frozen);
  const paused=await p.evaluate('soundClock.currentTime');
  await sleep(340);assert.equal(await p.evaluate('soundClock.currentTime'),paused);
  await p.key('p');await p.waitFor(running);
  await p.key('m');await p.waitFor(frozen);
  await p.click('#side');await p.key('r');
  assert.deepEqual(await p.evaluate("[document.getElementById('sound').ariaPressed,soundClock.state]"),['false','suspended']);
  await p.key('m');await p.waitFor(running+'&&rms()>.002');
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
  await p.waitFor('game.loop.held&&'+frozen);
  await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
  await p.waitFor(running+'&&rms()>.002');
  await p.evaluate(()=>{for(let i=0;i<6;i++)document.getElementById('sound').click();});
  await sleep(490);
  assert.ok(await p.evaluate(running+'&&rms()>.002'));
  const final=await p.evaluate('audioTest');
  assert.equal(final.contexts,1);assert.equal(final.decoded,count);assert.equal(final.requests,count);
  assert.equal(final.loops.length,3);
  if(!web)assert.deepEqual(network,[]);
  assert.deepEqual(p.problems,[]);
  console.log({web,phone,quiet,hall,music,idle,motor,final,network:network.length});
}catch(error){console.error('Browser issues',p.problems.slice(0,3),await p.evaluate('audioTest'));throw error;}
finally{p.close();}
