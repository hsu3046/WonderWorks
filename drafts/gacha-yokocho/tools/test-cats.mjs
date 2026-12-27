// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {launch,audit,out,url} from './browser.mjs'
import {catalog} from '../src/catalog.ts'
import {pathToFileURL} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
const browser=await launch()
const href=process.argv[2]?pathToFileURL(process.argv[2]).href:url+'tools/cats.html'
const names=catalog.find(x=>x.id==='cat').items
try{
 const p=await browser.newPage(),errors=audit(p)
 p.setDefaultTimeout(14000)
 if(href.startsWith('file:')){
  await p.setOfflineMode(true)
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,80))})
 }
 await p.setViewport({width:1220,height:870,deviceScaleFactor:1})
 await p.goto(href);await p.waitForSelector('html[data-ready]')
 const frame=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
 const shot=async file=>{await frame();return p.screenshot({path:out+'/'+file+'.jpg',quality:95})}
 const front=await shot('Nekobin')
 const buttons=await p.$$('nav button')
 assert.equal(buttons.length,names.length)
 let old=front
 for(let i=0;i<5;i++){
  await buttons[i].click();await frame()
  assert.equal(await p.$eval('#title',e=>e.textContent),names[i])
  assert.equal(await p.$$eval('nav [aria-pressed=true]',els=>els.length),1)
  const item=await shot('cat-view-'+i)
  assert(!Buffer.from(old).equals(Buffer.from(item)))
  old=item
 }
 await p.keyboard.press('3')
 await p.mouse.move(634,366);await p.mouse.down();await p.mouse.move(850,442,{steps:8});await p.mouse.up()
 const turned=await shot('cat-turned')
 assert(!Buffer.from(front).equals(Buffer.from(turned)))
 await p.mouse.wheel({deltaY:-124});await wait(84)
 const detail=await shot('cat-zoom')
 assert(!Buffer.from(turned).equals(Buffer.from(detail)))
 await p.click('#reset')
 await p.click('#toggle');const a=await shot('cat-auto');await wait(430);const b=await p.screenshot({type:'jpeg',quality:95})
 assert(!Buffer.from(a).equals(Buffer.from(b)))
 await p.click('#toggle')
 await p.click('#reset')
 for(const [width,height]of [[390,844],[320,568],[667,375],[568,320],[768,1024]]){
  await p.setViewport({width,height,hasTouch:true,deviceScaleFactor:1})
  await wait(114);await p.tap('nav button:nth-child(3)');await frame()
  const metrics=await p.evaluate(()=>{
    const controls=[...document.querySelectorAll('button,h1')].map(x=>x.getBoundingClientRect())
    return {inside:controls.every(r=>r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1),gl:document.querySelector('canvas').getContext('webgl2').getError()}
  })
  assert.deepEqual(metrics,{inside:true,gl:0})
  await shot('cats-'+width)
 }
 assert.deepEqual(errors,[])
 console.log('5 cat models · drag, zoom, spin and reset · 6 viewport sizes ·',href.startsWith('file:')?'offline':'dev')
}finally{await browser.close()}
