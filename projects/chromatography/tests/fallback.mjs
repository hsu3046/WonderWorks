// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {test,base} from './browser.mjs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
const url=process.env.INK_ARTIFACT?pathToFileURL(process.env.INK_ARTIFACT).href:base;
const source=new URL('../public/preview.mp4',import.meta.url);
const bytes=await readFile(source);
const meta=JSON.parse(execFileSync('ffprobe',['-loglevel','error','-show_streams','-of','json',decodeURI(source.pathname)]));
assert.equal(meta.streams.length,1);
const {width,height,codec_name,pix_fmt,avg_frame_rate,nb_frames,duration}=meta.streams[0];
assert.deepEqual([width,height,codec_name,pix_fmt,avg_frame_rate,+nb_frames,+duration],[1200,800,'h264','yuv420p','30/1',900,30]);
assert.ok(bytes.indexOf('moov')>0&&bytes.indexOf('moov')<bytes.indexOf('mdat'));
if(process.env.INK_ARTIFACT){
  const content=await readFile(process.env.INK_ARTIFACT,'utf8');
  assert.ok(content.includes('data:video/mp4;base64,'+bytes.toString('base64')));
}
async function playback(page){
  await page.waitForSelector('#film video',{visible:true});
  const info=await page.$eval('video',async el=>{
    el.muted=true;
    await el.play();
    await new Promise(r=>el.requestVideoFrameCallback(r));
    el.pause();
    const seek=t=>new Promise(resolve=>{
      el.addEventListener('seeked',()=>resolve(),{once:true});el.currentTime=t;
    });
    const canvas=document.createElement('canvas');canvas.width=72;canvas.height=48;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const dark=[];
    for(const t of [.01,7.83,14.18,22.72,29.94]){
      await seek(t);ctx.drawImage(el,0,0,72,48);
      const pixels=ctx.getImageData(0,0,72,48).data;
      dark.push(pixels.filter((v,i)=>i%4===0&&v<170).length);
    }
    return {w:el.videoWidth,h:el.videoHeight,seconds:el.duration,dark};
  });
  assert.ok(info.dark.every(n=>n>250));assert.deepEqual([info.w,info.h,info.seconds],[1200,800,30]);
  console.log('OK · recording and five seeks',info);
}
await test(async page=>{
  await page.goto(url+'?renderer=recording');
  await playback(page);
  await page.click('#retry');await page.waitForSelector('body[data-ready] #scene[data-ww-mode="live"]');
  console.log('OK · recording to live');
});
await test(async page=>{
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.goto(url);await playback(page);
  assert.ok(await page.$eval('video',el=>{
    const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;
  }));
  await page.tap('#recorded-tests');
  await page.waitForSelector('#test-view.is-photo img',{visible:true});
  assert.equal(await page.$eval('#test-name',el=>el.textContent),'Writing on paper');
  await page.tap('#test-close');
  assert.ok(await page.$eval('#film video',el=>el.paused));
  console.log('OK · gallery available without WebGL on a small screen');
},['--disable-webgl']);
if(process.env.INK_ARTIFACT){
  await test(async page=>{
    await page.setJavaScriptEnabled(false);await page.goto(url);
    await page.waitForSelector('#film video',{visible:true});
    assert.ok(await page.$eval('video',el=>el.controls&&el.getBoundingClientRect().width>640));
    assert.ok(await page.$eval('#loading',el=>getComputedStyle(el).display==='none'));
    console.log('OK · readable native video with JavaScript disabled');
  });
}
