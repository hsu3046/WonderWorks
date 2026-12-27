// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Run the actual shop and its ray picker on both embedded and served assets.
import {launch,audit,url,out} from './browser.mjs'
import {catalog} from '../src/catalog.ts'
import {casework,samples,spawn} from '../src/layout.ts'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
const browser=await launch()
try{
 for(const phone of [false,true]){
  const p=await browser.newPage(),errors=audit(p)
  if(url.startsWith('file:')){
    await p.setOfflineMode(true)
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,70))})
  }
  await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
  const [width,height]=phone?[390,844]:[1440,960]
  await p.setViewport({width,height,deviceScaleFactor:phone?2:1,hasTouch:phone,isMobile:phone})
  await p.evaluateOnNewDocument(()=>{
    const prototype=CanvasRenderingContext2D.prototype,render=prototype.fillText
    window.lettering=[]
    prototype.fillText=function(label,...other){
      window.lettering.push(String(label));return render.call(this,label,...other)
    }
  })
  const camera=new PerspectiveCamera(phone?81:63,width/height,.012,24)
  let seen=0,plates=0
  for(const view of ['street','entrance','collection','pickup']){
    const link=new URL(url);link.searchParams.set('view',view)
    await p.goto(link.href,{waitUntil:'domcontentloaded'})
    await p.waitForSelector('html[data-ready]',{timeout:25000})
    await p.waitForSelector('body[data-mode="walk"]')
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    await p.screenshot({path:out+'/'+view+(phone?'-phone':'')+'.jpg',quality:96})
    const {text,mode,error,amount,count}=await p.evaluate(()=>{
      const gl=document.getElementById('world').getContext('webgl2')
      return {text:window.lettering,mode:document.body.dataset.mode,error:gl.getError(),
        amount:document.getElementById('balance').textContent,count:document.getElementById('owned').textContent}
    })
    assert.equal(mode,'walk');assert.equal(error,0)
    assert.deepEqual(text.filter(s=>/^[¥￥]\s*\d+/.test(s)),[])
    for(const {line} of samples)assert(text.includes(catalog[line].headline))
    if(view==='street'||view==='entrance')continue
    const side=view==='collection'?1:-1
    const dist=Math.max(.87,.568/(camera.aspect*Math.tan(camera.fov*Math.PI/360)))
    camera.position.set(side*casework.center,spawn.y,Math.max(2.17,casework.glass-dist))
    camera.rotation.set(-.005,Math.PI,0,'YXZ');camera.updateMatrixWorld()
    for(const bay of samples.filter(s=>side*s.x>0)){
      const targets=[...bay.toys.map(t=>[t.x,t.y+.33*t.length,t.z]),[bay.x,bay.y+.001,bay.z-.012]]
      for(const [index,at] of targets.entries()){
        const v=new Vector3(...at).project(camera)
        const x=Math.round((1+v.x)*width/2),y=Math.round((1-v.y)*height/2)
        assert(x>0&&x<width&&y>0&&y<height)
        if(phone)await p.touchscreen.tap(x,y)
        else await p.mouse.click(x,y)
        const data=await p.evaluate(()=>({
          name:document.querySelector('dialog[open] #heading')?.textContent,
          price:document.querySelector('dialog[open] .detailPrice')?.textContent,
          active:!!document.querySelector('dialog[open] #shopHere')
        }))
        const series=catalog[bay.line]
        assert.equal(data.name,series.ko,[view,series.id,index,x,y,JSON.stringify(data)].join(' '))
        assert(data.active&&data.price.startsWith(series.price+'엔'))
        if(index===targets.length-1)plates++
        else seen++
        await p.evaluate(()=>document.getElementById('close').click())
      }
    }
    assert.equal(await p.$eval('#balance',e=>e.textContent),amount)
    assert.equal(await p.$eval('#owned',e=>e.textContent),count)
  }
  assert.equal(seen,91);assert.equal(plates,18)
  assert.deepEqual(errors,[])
  console.log({width,height,seen,plates,errors})
  await p.close()
 }
}finally{await browser.close()}
