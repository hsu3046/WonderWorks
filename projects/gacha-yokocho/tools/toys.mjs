// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {launch,url,out,audit} from './browser.mjs'
import {catalog} from '../src/catalog.ts'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const browser=await launch(),p=await browser.newPage(),errors=audit(p)
const counts=Object.fromEntries(catalog.flatMap(l=>l.items.map((_,j)=>[l.id+'-'+j,1])))
const key='wonderworks.gacha-yokocho.draft.v1'
const phase=v=>p.waitForFunction(v=>document.body.dataset.mode===v,{},v)
const click=async s=>{await p.waitForSelector(s,{visible:true});await p.click(s)}
const shot=async name=>p.screenshot({path:out+'/toy-'+name+'.jpg',quality:94})
const label=()=>p.$eval('#light',e=>e.textContent)
const open=async (id,v)=>{
  await click('[data-line="'+catalog.findIndex(l=>l.id===id)+'"]')
  await click('button[data-v="'+v+'"]')
  await phase('prize')
}
try{
 p.setDefaultTimeout(11500)
 await p.evaluateOnNewDocument((key,counts)=>localStorage.setItem(key,JSON.stringify({counts,coins:10})),key,counts)
 if(url.startsWith('file:'))await p.setOfflineMode(true)
 await p.setViewport({width:1130,height:824})
 await p.goto(url,{waitUntil:'domcontentloaded'});await phase('walk')
 await click('#sound');await click('#book')
 await p.type('#find','喫茶')
 assert.equal((await p.$$('[data-line]')).length,2)
 await click('#close');await click('#book')
 for(const [id,v,delay] of [['station',1,278],['vintage',4,1270],['retro',1,776],['button',0,87],['quiz',1,126],['quiz',4,90],['bug',3,690],['cone',1,267],['deep',1,241],['bread',3,243],['cat',4,40],['bird',2,0],['guitar',2,30],['camera',3,30],['soda',2,130],['fish',5,60]]){
   const name=id+'-'+v
   await open(id,v);await wait(96)
   const active=await p.$eval('#light',e=>!e.hidden)
   if(active){
     const text=await label()
     if(id==='bug'||id==='retro')await shot(name+'-before')
     if(id==='retro')await p.mouse.click(565,412)
     else if(id==='cone')await p.keyboard.press('f')
     else await click('#light')
     await wait(delay);await shot(name)
     console.log(name,text,'->',await label())
     if(['retro','bug','cone','deep','bread','vintage'].includes(id))assert.notEqual(text,await label())
     if(id==='vintage'){
       for(let j=0;j<5;j++){await click('#light');await wait(1220)}
       assert.equal(await label(),'다시 채우기');await shot('empty')
       await click('#light');assert.equal(await label(),'미니 뽑기 6')
     }
     if(id==='quiz'&&v===4){
       await p.setViewport({width:320,height:568});await wait(316);await click('#wrong')
       await shot('quiz-narrow');await p.setViewport({width:1130,height:824})
     }
   }else{assert(['cat','bird','guitar','camera','soda','fish'].includes(id));await shot(name)}
   await click('#back')
 }
 assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).coins,key),10)
 assert.deepEqual(errors,[])
 console.log('Toy controls OK')
}catch(e){console.error(e,errors);await shot('error');process.exitCode=1}finally{await browser.close()}
