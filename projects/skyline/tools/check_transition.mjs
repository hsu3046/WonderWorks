// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const [port,output]=process.argv.slice(2)
assert.ok(Number(port)&&output,'node tools/check_transition.mjs DEV_PORT OUTPUT')
const workspace=resolve(process.env.SKYLINE_CAPTURE_KIT??'../../projects/golden-temple')
const require=createRequire(pathToFileURL(resolve(workspace,'package.json')))
const chrome=process.env.CHROME_PATH||(await import(pathToFileURL(resolve(workspace,'tools/lib/chrome.mjs')))).findChrome()
const {default:puppeteer}=await import(require.resolve('puppeteer-core'))
const browser=await puppeteer.launch({executablePath:chrome,args:['--enable-gpu','--mute-audio','--disable-background-networking']})
const dir=resolve(output),issues=[]
mkdirSync(dir,{recursive:true})
try{
 const p=await browser.newPage()
 p.setDefaultTimeout(60000)
 p.on('pageerror',e=>issues.push(e.message));p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL warning|그래픽 버퍼|이 기기에서 야간/.test(m.text())){console.log(m.text().slice(0,260));issues.push(m.text().slice(0,260))}})
 await p.setViewport({width:1224,height:744})
 await p.goto('http://127.0.0.1:'+Number(port)+'/?light=0')
 await p.waitForFunction(()=>document.body.dataset.state==='ready')
 await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}])
 const result=await p.evaluate(async()=>{
  const {studio:w}=await import(performance.getEntriesByType('resource').find(e=>e.name.includes('/src/main.ts')).name)
  const {dissolve:f,renderer:r,desert:d,rig}=w
  const gl=r.getContext()
  const tick=()=>new Promise(ok=>requestAnimationFrame(ok))
  const stats=[],captures={}
  const step=(index)=>document.querySelector('[data-phase="'+index+'"]').click()
  const check=async(label,index,drag=false,interrupt=false)=>{
   await tick();await tick()
   const start=performance.now(),values=[],sample=new Uint8Array(4*16)
   let dpos=0,flags=0,mid=0,left=0
   step(index)
   if(!f.moving)throw Error('No fade started')
   let last=-1
   while(f.moving){
    await tick()
    const t=f.elapsed
    if(t-last>.105||t>2.24||!f.moving){
     // Force an identically posed draw to read outside the RAF canvas lifetime.
     f.draw(r,d,rig.current,w.phase,w.phaseIndex,0)
     gl.readPixels(135,w.canvas.height-110,4,4,gl.RGBA,gl.UNSIGNED_BYTE,sample)
     const mean=sample.reduce((s,v,i)=>s+((i&3)===3?0:v/48),0)
     values.push([+t.toFixed(3),+mean.toFixed(1),w.phaseIndex,d.phases.size,+f.current.x.toFixed(4),+f.current.y.toFixed(4),+f.current.z.toFixed(4)])
     last=t
     if(!mid&&t>.97){mid=1;captures[label]=w.canvas.toDataURL().split(',')[1]}
    }
    if(drag&&t>.12&&t<1.95){rig.drag(-1,.13,false);w.manual();dpos++}
    if(interrupt&&t>.45&&flags<2){
     step(++flags===1?2:1);last=-1
    }
    if(performance.now()-start>17000)throw Error('Fade stalled')
   }
   const now=performance.now()
   while(rig.moving)await tick()
   stats.push({label,elapsed:Math.round(now-start),framesMoved:dpos,values,textureCount:r.info.memory.textures,phases:d.phases.size,freed:f.images.size,final:d.index,desired:w.phaseIndex,error:gl.getError()})
  }
  await check('still',2)
  await check('turn',0,true)
  await check('interrupt',1,true,true)
  await check('return',2,true)
  return {stats,captures}
 })
 for(const [name,base] of Object.entries(result.captures))writeFileSync(dir+'/'+name+'.png',Buffer.from(base,'base64'))
 await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 await p.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
 const reduced=await p.evaluate(async()=>{
   const {studio:w}=await import(performance.getEntriesByType('resource').find(e=>e.name.includes('/src/main.ts')).name)
   document.querySelector('[data-phase="0"]').click()
   return {moving:w.dissolve.moving,current:w.desert.index,target:w.phaseIndex}
 })
 assert.deepEqual(reduced,{moving:false,current:0,target:0})
 const luminance=result.stats[0].values.map(a=>a[1])
 assert.ok(luminance.length>5&&luminance[0]>luminance.at(-1)+60)
 assert.ok(luminance.slice(1).every((value,i)=>value<=luminance[i]+2))
 console.log('reduced motion',reduced,'issues',issues)
 writeFileSync(dir+'/stats.json',JSON.stringify({stats:result.stats,reduced,issues},null,2))
 for(const s of result.stats){
  console.log(s.label,s.elapsed,s.framesMoved,s.textureCount,s.final,s.values.length)
  assert.equal(s.phases+s.freed+s.error,0)
  assert.equal(s.final,s.desired)
  assert.ok(s.elapsed>2060&&s.elapsed<12000)
  if(s.label!=='still')assert.ok(s.framesMoved>0)
 }
 assert.deepEqual(issues,[])
}finally{await browser.close()}
