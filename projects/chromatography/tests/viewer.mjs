// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {testSheets} from '../src/testSheets.ts';
import {test,base} from './browser.mjs';

const offline=process.env.INK_ARTIFACT;
const url=offline?pathToFileURL(resolve(offline)).href:base;
const photo=page=>page.waitForSelector('#test-view.is-photo img',{visible:true});
const closed=page=>page.waitForSelector('#test-viewer',{hidden:true});
const text=(page,target)=>page.$eval(target,el=>el.textContent);
const bounds=(page,target)=>page.$eval(target,el=>el.getBoundingClientRect().toJSON());
const clickFile=(page,file)=>page.click('[data-test-file="'+file+'"]');
const ready=page=>page.waitForSelector('body[data-ready] #scene[data-ww-mode=live]:not([inert])');
async function snapshot(page){
  await ready(page);
  return page.evaluate(async()=>{
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const canvas=document.querySelector('#art'),gl=canvas.getContext('webgl2');
    const {width:w,height:h}=canvas,pixels=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(gl.getError()!==gl.NO_ERROR)throw Error('Cannot read the sheet');
    let hash=17;
    for(let k=0;k<pixels.length;k+=13)hash=(Math.imul(hash,31)+pixels[k])>>>0;
    return {hash,view:document.querySelector('#zoom').textContent,back:document.querySelector('#back').ariaPressed,
      undo:document.querySelector('#undo').disabled,redo:document.querySelector('#redo').disabled};
  });
}
async function recording(page){
  await page.waitForFunction(()=>document.querySelector('#test-view video')?.currentTime>0);
  return page.$eval('#test-view video',v=>[v.duration,v.controls,v.muted,v.playsInline]);
}
async function noNetwork(page){
  if(offline)assert.deepEqual(await page.evaluate(()=>performance.getEntriesByType('resource')
    .filter(entry=>/^(https?|file):/.test(entry.name)).map(entry=>entry.name.slice(0,100))),[]);
}

await test(async page=>{
  const requests=[];
  page.on('request',r=>{
    if(['image','media'].includes(r.resourceType())&&/\/(plates|assets)\/[^?]+\.(jpg|webp|mp4)/.test(r.url()))requests.push(r.url());
  });
  await page.goto(url);await ready(page);
  await page.click('[data-speed="12"]');
  await page.click('#back');await page.click('#plus');
  const before=await snapshot(page);
  assert.equal(before.view,'140%');assert.equal(before.back,'true');
  assert.equal(requests.length,0,'studio should not request gallery plates on startup');
  await page.click('#ink-tests');await photo(page);
  assert.equal(await text(page,'#test-name'),'Writing on paper');
  assert.equal(await page.$$eval('[data-test-file]',els=>els.length),27);
  assert.doesNotMatch(await page.$eval('#test-viewer',el=>el.innerText),/[가-힣]/);
  if(!offline)assert.equal(requests.filter(name=>!name.includes('Test-strip')).length,1,'only the selected sheet is fetched');
  const initial=await bounds(page,'#test-view img');
  await page.click('#test-plus');
  const bigger=await bounds(page,'#test-view img');
  assert.ok(bigger.width>initial.width*1.45);
  const cx=initial.x+initial.width/2,cy=initial.y+initial.height/2;
  await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx+28,cy+34,{steps:5});await page.mouse.up();
  assert.ok((await bounds(page,'#test-view img')).y>bigger.y+24);
  await page.keyboard.press('0');
  await page.mouse.wheel({deltaY:-120});
  await page.waitForFunction(()=>document.querySelector('#test-fit').textContent!=='100%');
  await page.click('#test-fit');
  await page.keyboard.press('ArrowRight');await photo(page);
  assert.equal(await text(page,'#test-name'),testSheets[1].title);
  await page.keyboard.press('ArrowLeft');await photo(page);
  assert.equal(await text(page,'#test-position'),'01 / 27');
  for(const sheet of testSheets){
    await clickFile(page,sheet.file);await photo(page);
    const [w,h,alt]=await page.$eval('#test-view img',img=>[img.naturalWidth,img.naturalHeight,img.alt]);
    assert.ok(w>=1100&&h>=720&&alt.includes(sheet.title),sheet.file);
    if(sheet.seconds){
      await page.click('#test-play');
      assert.deepEqual(await recording(page),[sheet.seconds,true,true,true]);
      await page.click('#test-play');await photo(page);
      assert.equal(await page.$('#test-view video'),null);
    }
  }
  await page.click('#test-videos');await recording(page);
  assert.equal(await page.$$eval('[data-test-file]',els=>els.length),6);
  await page.click('#test-next');await recording(page);
  assert.equal(await text(page,'#test-position'),'02 / 06');
  await page.keyboard.press('Escape');await closed(page);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'ink-tests');
  assert.deepEqual(await snapshot(page),before,'gallery leaves the sheet, view and undo stack intact');
  await page.click('#studies');
  for(const opener of ['help','source']){
    await page.click('#'+opener);
    assert.equal(await page.$('#browse-tests,#notes,#begin,.study-actions'),null);
    await page.click('.dialog-head button[aria-label="Studies"]');
    assert.equal(await page.evaluate(()=>document.activeElement.id),opener);
  }
  await page.click('#dismiss');
  await noNetwork(page);
  console.log('OK · 27 full-size images, 6 playable films, lazy loading, zoom, drag, focus return and intact reverse at 140%');
});

await test(async page=>{
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.goto(url);await ready(page);
  await page.tap('#ink-tests');await photo(page);
  const box=await bounds(page,'#test-view');
  const session=await page.createCDPSession();
  const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
  const point=(x,id=0)=>({x:box.x+x*box.width,y:box.y+box.height*.5,id});
  await touch('touchStart',[point(.4),point(.6,1)]);
  await touch('touchMove',[point(.22),point(.78,1)]);
  await touch('touchEnd',[]);
  await page.waitForSelector('#test-view.enlarged');
  assert.ok(parseInt(await text(page,'#test-fit'))>170);
  await page.tap('#test-fit');
  await touch('touchStart',[point(.76)]);
  await touch('touchMove',[point(.25)]);
  await touch('touchEnd',[]);
  await page.waitForFunction(()=>document.querySelector('#test-position').textContent.startsWith('02'));
  await page.tap('#test-next');await photo(page);
  await page.tap('#test-expand');
  assert.equal(await page.$eval('.test-catalogue',el=>el.clientHeight),0);
  await page.tap('#test-expand');
  for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[660,890],[768,1024],[820,1180],[844,390],[1024,768],[1440,900]]){
    await page.setViewport({width,height,isMobile:true,hasTouch:true});
    const errors=await page.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const results=[];
      for(const id of ['#test-close','#test-play','#test-plus','#test-prev','#test-next','#test-expand','#test-all','#test-view img']){
        const el=document.querySelector(id),r=el.getBoundingClientRect();
        if(r.width<20||r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)results.push([id,r.toJSON()]);
        if(id!=='#test-view img'&&!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))results.push([id,'covered']);
      }
      const list=document.querySelector('.test-list');
      if(list.clientHeight<72||list.scrollWidth>list.clientWidth+1)results.push(['list',list.clientHeight,list.scrollWidth-list.clientWidth]);
      return results;
    });
    assert.deepEqual(errors,[],width+'×'+height+' '+JSON.stringify(errors));
  }
  await page.tap('#test-close');await closed(page);
  await noNetwork(page);
  console.log('OK · touch pinch, swipe, expanded view and 10 gallery layouts');
});
