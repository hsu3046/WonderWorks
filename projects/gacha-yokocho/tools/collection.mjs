// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {catalog,total} from '../src/catalog.ts'
import {launch,url,out,audit} from './browser.mjs'
const b=await launch()
try{
 const p=await b.newPage(),errors=audit(p)
 const inventory=Object.fromEntries(catalog.flatMap(l=>l.items.map((_,j)=>[l.id+'-'+j,1])))
 const offline=url.startsWith('file:')
 if(offline)await p.setOfflineMode(true)
 p.on('request',r=>{if(offline&&/^https?:/.test(r.url()))errors.push(r.url().slice(0,95))})
 await p.evaluateOnNewDocument(counts=>{
   localStorage.setItem('wonderworks.gacha-yokocho.draft.v1',JSON.stringify({counts,coins:10}))
   window.tris=window.tabby=0
   const proto=WebGL2RenderingContext.prototype,original=proto.drawArrays
   const indexed=proto.drawElements
   proto.drawElements=function(mode,count,type,offset){
     if(mode===this.TRIANGLES){
       window.tris+=count/3
       if(count===32000*3)window.tabby++
     }
     return indexed.call(this,mode,count,type,offset)
   }
   proto.drawArrays=function(mode,first,count){
     if(mode===this.TRIANGLES)window.tris+=count/3
     return original.call(this,mode,first,count)
   }
 },inventory)
 await p.setViewport({width:390,height:844})
 await p.goto(url,{waitUntil:'domcontentloaded'})
 await p.waitForSelector('html[data-ready]')
 const rows=await p.evaluate(async lines=>{
   const wait=()=>new Promise(resolve=>requestAnimationFrame(resolve)),report=[]
   const by=id=>document.getElementById(id),click=sel=>document.querySelector(sel).click()
   click('#book')
   for(const [i,line]of lines.entries()){
     for(const [j,name] of line.items.entries()){
       click('[data-line="'+i+'"]')
       if(document.querySelector('#body a').href!==line.url)throw Error('Wrong official link '+line.id)
       click('.variant[data-v="'+j+'"]')
       await wait();window.tris=window.tabby=0;await wait();await wait()
       const v={id:line.id,index:j,name:by('itemName').textContent,triangles:window.tris,action:by('light').hidden?'':by('light').textContent}
       if(v.name!==name||document.body.dataset.mode!=='prize'||v.triangles<100)throw Error('Missing geometry '+JSON.stringify(v))
       if(line.id==='cat'&&!window.tabby)throw Error('Kitten is missing its detailed GLB mesh')
       if(v.action){click('#light');await wait()}
       if(by('world').getContext('webgl2').getError())throw Error('GL error '+v.id)
       report.push(v);click('#back')
     }
   }
   return report
 },catalog)
 await writeFile(out+'/collection.json',JSON.stringify(rows,null,2))
 assert.equal(rows.length,total)
 console.log('Live 3D miniatures',rows.length,'with extra actions',rows.filter(r=>r.action).length)
 assert.deepEqual(errors,[])
}finally{await b.close()}
