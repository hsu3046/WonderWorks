// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Run against the gallery dev server with node scripts/check-sculpture.mjs PORT.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';

const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu','--mute-audio']});
try{
 const page=await browser.newPage();
 await page.setViewport({width:1280,height:860});
 await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);
 // Measure only the user-controlled group. The knot and planets move even at rest.
 await page.evaluateOnNewDocument(()=>{
  window.__THREE_DEVTOOLS__=new EventTarget();
  window.__THREE_DEVTOOLS__.addEventListener('observe',({detail})=>{
   if(detail.isScene)window.scenes.push(detail);
  });
  window.scenes=[];
 });
 await page.goto('http://127.0.0.1:'+Number(process.argv[2]||4175)+'/');
 await page.waitForSelector('#sculpture[data-engine]:not([aria-busy])',{visible:true});
 const {x,y}=await page.$eval('#sculpture',canvas=>{
  const rect=canvas.getBoundingClientRect();
  window.pose=scenes.flatMap(scene=>scene.children).find(child=>child.isGroup).quaternion;
  canvas.addEventListener('pointerdown',event=>window.dragId=event.pointerId);
  window.addEventListener('pointerup',()=>window.released=pose.clone(),true);
  return {x:Math.round(rect.left+160),y:Math.round(rect.top+rect.height/2)};
 });
 // CDP can release at a new position without first sending a move there.
 const client=await page.createCDPSession();
 const mouse=(type,dx)=>client.send('Input.dispatchMouseEvent',{
  type,x:x+dx,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:type==='mouseMoved'?0:1,
 });
 for(const scenario of ['release only','capture lost','short reversal']){
  await page.focus('#sculpture');
  await page.keyboard.press('Home');
  await page.evaluate(()=>window.released=null);
  await mouse('mousePressed',0);
  if(scenario==='capture lost'){
   await mouse('mouseMoved',-12);
   await page.$eval('#sculpture',el=>el.releasePointerCapture(window.dragId));
   await mouse('mouseMoved',-190);
  }
  if(scenario==='short reversal')await mouse('mouseMoved',-280);
  await mouse('mouseReleased',-240);
  assert.ok(await page.evaluate(()=>released?.y<-.6),scenario+' must include the release coordinate');
  await page.waitForFunction(()=>pose.angleTo(released)>.35,{timeout:2000});
  assert.ok(await page.evaluate(()=>pose.clone().multiply(released.clone().invert()).y<0),scenario+' reversed');
  assert.equal(await page.$eval('#sculpture',el=>el.classList.contains('dragging')),false);
  console.log('Sculpture passed:',scenario);
 }
}finally{await browser.close()}
