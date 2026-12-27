// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Pin a single outcome in this temporary browser profile to verify the Tripo asset
// through a real purchase, then switch to the touch viewport and reopen the album.
import {launch,audit,url,out} from './browser.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
const b=await launch()
try{
 const p=await b.newPage(),errors=audit(p)
 if(url.startsWith('file:'))await p.setOfflineMode(true)
 p.setDefaultTimeout(14000)
 await p.setViewport({width:1220,height:850})
 await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await p.goto(url);await p.waitForSelector('html[data-ready]')
 const click=async s=>{await p.waitForSelector(s,{visible:true});await p.click(s)}
 const shot=async name=>{await wait(220);await p.screenshot({path:out+'/Tabby-'+name+'.jpg',quality:97})}
 const mode=value=>p.waitForFunction(m=>document.body.dataset.mode===m,{},value)
 await click('#book');await click('[data-line="1"]');await shot('line');await click('#shopHere');await mode('focus')
 await shot('machine')
 assert(await p.evaluate(()=>!document.querySelector('#prev,#next')&&document.querySelector('#action').hidden&&document.querySelector('#insert').classList.contains('active')))
 for(let i=0;i<3;i++)await click('#insert')
 await p.waitForFunction(()=>document.querySelector('#turn').classList.contains('active'))
 const rect=await p.$eval('#turn',e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})
 await p.mouse.move(...rect)
 for(let i=0;i<3;i++){await p.mouse.click(...rect);await wait(100)}
 await shot('ratchet')
 await p.evaluate(()=>{window.originalRandom=Math.random;Math.random=()=>.454})
 for(let i=0;i<3;i++){await p.mouse.wheel({deltaY:120});await wait(115)}
 await p.waitForSelector('#take',{visible:true});await shot('tray')
 await p.evaluate(()=>{Math.random=window.originalRandom})
 await click('#take');await mode('capsule');await shot('capsule')
 await click('#action');await mode('prize');await shot('draw')
 assert.equal(await p.$eval('#itemName',el=>el.textContent),'치즈 태비')
 await click('#back');await mode('walk')
 await p.setViewport({width:390,height:844,hasTouch:true,isMobile:true,deviceScaleFactor:2})
 await p.reload();await p.waitForSelector('html[data-ready]');await mode('walk')
 await click('#book');await click('[data-line="1"]')
 assert.equal(await p.$$eval('.variant:enabled',els=>els.length),1)
 await p.tap('.variant[data-v="2"]');await mode('prize')
 assert.equal(await p.$eval('#itemName',el=>el.textContent),'치즈 태비')
 assert.equal(await p.$eval('#badge',el=>el.textContent),'1개 보유')
 await shot('revisit')
 const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('wonderworks.gacha-yokocho.draft.v1')))
 assert.equal(saved.counts['cat-2'],1);assert.equal(saved.coins,7);assert(!saved.pending)
 assert.deepEqual(errors,[])
 console.log('Tabby purchase OK, 3 clicks and 3 wheel strokes, 7 coins, saved cat-2 = 1')
}finally{await b.close()}
