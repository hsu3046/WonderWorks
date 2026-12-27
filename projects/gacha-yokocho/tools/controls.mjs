// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {launch,audit,url,out} from './browser.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
const browser=await launch()
const p=await browser.newPage(),errors=audit(p)
const saveKey='wonderworks.gacha-yokocho.draft.v1'
const state=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey)
const phase=v=>p.waitForFunction(v=>document.body.dataset.mode===v,{},v)
const click=async s=>{await p.waitForSelector(s,{visible:true});await p.click(s)}
const shot=async name=>{await p.screenshot({path:out+'/check-'+name+'.jpg',quality:95})}
const visible=s=>p.waitForSelector(s,{visible:true})
const label=s=>p.$eval(s,node=>node.textContent.trim())
const centre=s=>p.$eval(s,node=>{const b=node.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2,b.width]})
const reload=async()=>{await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('html[data-ready]')}
const external=[]
p.on('request',req=>{if(/^https?:/.test(req.url())&&!req.url().startsWith(new URL(url).origin))external.push(req.url().slice(0,90))})
const resize=async(width,height)=>{await p.setViewport({width,height});await wait(110)}
const focus=async i=>{await click('#book');await click('[data-line="'+i+'"]');await click('#shopHere');await phase('focus')}
const ready=async n=>{for(let i=0;i<n;i++)await click('#insert');await wait(110)}
const untilClick=async n=>p.waitForFunction(n=>document.getElementById('action').textContent.endsWith(n+' / 6'),{},n)
try{
 p.setDefaultTimeout(15000)
 if(url.startsWith('file:'))await p.setOfflineMode(true)
 await resize(1200,800)
 await p.goto(url,{waitUntil:'domcontentloaded'});await phase('walk')
 await p.keyboard.down('w');await wait(240);await p.keyboard.up('w')
 await p.mouse.move(1133,464);assert.equal(await p.$('#point'),null)
 await p.mouse.click(1104,435)
 await phase('focus')
 await click('#pause');await click('#help');await click('#close')
 assert.equal(await p.$eval('#paused',e=>e.hidden),false)
 await click('#resume');await click('#back');await phase('walk')
 await focus(0)
 assert.equal(await p.$('#prev,#next'),null)
 assert(await p.$eval('#action',e=>e.hidden&&!e.textContent))
 assert.equal(await p.$eval('#buttons',e=>e.getBoundingClientRect().height),0)
 await click('#turn');await wait(210);assert.equal(await label('#balance'),'× 10')
 await ready(4)
 const sizeList=[[320,568],[360,740],[390,844],[430,932],[568,320],[667,375],[844,390],[768,1024],[1024,768],[1180,550],[1620,1000],[1200,800]]
 for(const [w,h] of sizeList){
   await resize(w,h)
   const [x,y,d]=await centre('#turn'),span=Math.max(.82,.391*h/w,Math.min(1.29,620/h)*.82),m=h/span*.63/(.63-.0012)
   const deviation=Math.max(Math.abs(x-(w/2-.005*m)),Math.abs(y-(h/2+.104*m)),Math.abs(d-.133*m))
   assert(deviation<.1,'guide deviation '+deviation+' px')
   const overlaps=await p.evaluate(()=>{
     const elements=['back','wallet','product','turn','push','action','refund','sound','help','pause'].map(k=>document.getElementById(k))
     return elements.flatMap(e=>{
       const r=e.getBoundingClientRect()
       if(!r.width||!r.height)return []
       const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
       return top&&e.contains(top)?[]:[e.id+'/'+top?.closest('button')?.id]
     })
   })
   if([320,568,667,844,1180].includes(w))await shot('size-'+w+'x'+h)
   console.log('screen',w,h,'max guide error px',deviation.toFixed(3),overlaps)
   assert.deepEqual(overlaps,[])
 }
 const [x,y,d]=await centre('#turn')
 await p.mouse.move(x,y)
 await p.mouse.wheel({deltaY:100});await untilClick(1)
 await p.mouse.wheel({deltaY:-100});await untilClick(2)
 await click('#turn');await untilClick(3)
 await shot('three');assert.equal(await state(),null)
 await click('#push');await wait(190)
 assert.equal(await label('#balance'),'× 10')
 await ready(4)
 for(let i=0;i<6;i++)await p.mouse.wheel({deltaY:100})
 await visible('#take')
 await wait(90)
 const first=await state()
 assert.equal(first.coins,6);assert(first.pending)
 await reload();await visible('#take')
 assert.deepEqual(await state(),first)
 await click('#take');await phase('capsule')
 await p.keyboard.press('e');await phase('prize');await wait(150)
 assert.equal((await state()).empty,1)
 await click('#action');await phase('focus')
 await ready(4)
 const radius=d*.379
 const coord=a=>[x+Math.cos(a)*radius,y+Math.sin(a)*radius]
 const drag=async n=>{
    await p.mouse.move(...coord(0));await p.mouse.down()
    for(let i=1;i<=Math.abs(n);i++)await p.mouse.move(...coord(Math.sign(n)*i*Math.PI/18))
    await p.mouse.up()
 }
 await drag(-12);await wait(250);await untilClick(0)
 await drag(18);await untilClick(3)
 await drag(18);await visible('#take')
 await wait(100);assert.equal((await state()).coins,2)
 await click('#action');await click('#action');await phase('prize');await wait(75)
 const second=await state()
 assert.equal(second.empty,2)
 assert.equal(Object.values(second.counts).reduce((a,b)=>a+b,0),2)
 assert.equal(Object.values(second.used)[0],2)
 await click('#action');await phase('focus')
 await click('#insert');await click('#insert');await click('#insert')
 await phase('exchange')
 await click('#action');await phase('focus')
 assert.equal(await label('#balance'),'× 12')
 await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 for(let i=0;i<9;i++)await p.keyboard.press('e')
 await untilClick(5)
 assert.equal((await state()).coins,12)
 await p.keyboard.press('e');await visible('#take');await wait(90)
 assert.equal((await state()).coins,8)
 await click('#action');await click('#action');await phase('prize')
 assert.deepEqual(errors,[]);assert.deepEqual(external,[])
 console.log('PASS wheel, drag, reversal, refund, reload, pause, direct tap, keyboard, exchange, reduced motion')
}catch(e){
 console.error(e,errors)
 console.log(await p.evaluate(()=>[document.body.dataset.mode,document.querySelector('#action')?.textContent,document.querySelector('#hint')?.textContent]))
 await shot('failed');process.exitCode=1
}finally{await browser.close()}
