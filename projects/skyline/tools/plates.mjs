// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Re-render the 20 catalogue icons from the active local dev server.
import {createRequire} from 'node:module'
import {writeFile, mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [port,output]=process.argv.slice(2)
assert.ok(Number(port),'Local dev server port required')
const workspace=resolve(process.env.SKYLINE_CAPTURE_KIT??'../../projects/golden-temple')
const require=createRequire(pathToFileURL(resolve(workspace,'package.json')))
const chrome=process.env.CHROME_PATH||(await import(pathToFileURL(resolve(workspace,'tools/lib/chrome.mjs')))).findChrome()
const {default:puppeteer}=await import(require.resolve('puppeteer-core'))
const browser=await puppeteer.launch({executablePath:chrome,args:['--enable-gpu','--mute-audio','--disable-background-networking']})
try{
const tab=await browser.newPage(),errors=[]
tab.on('pageerror',e=>errors.push(e.message))
tab.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,360))})
await tab.goto('http://127.0.0.1:'+Number(port)+'/')
await tab.waitForFunction(()=>document.body.dataset.state==='ready')
const thumbs=await tab.evaluate(async()=>{
 const {atlas}=await import('/src/atlas.ts')
 const {Model}=await import('/src/landmark.ts')
 const {surfaces}=await import('/src/finishes.ts')
 const {Desert}=await import('/src/desert.ts')
 const {skyAssets}=await import('/src/heavens.ts')
 const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/three.js?')).name
 const T=await import(url)
 const r=new T.WebGLRenderer({antialias:true,alpha:true})
 r.setSize(240,360)
 const map=await new T.TextureLoader().loadAsync('./sand.jpg')
 const d=new Desert(r,map,await surfaces(),await skyAssets()),camera=new T.OrthographicCamera(-1,1,1,-1,.1,4000)
 d.climate(0)
 // Render the normal shadow and contact passes. Layer 1 omits the sky and sand
 // only from the final alpha plate, leaving layer 0 intact for depth cameras.
 camera.layers.set(1)
 d.fields.sun.value.set(-.63,.48,.69).normalize()
 const out={},abort=new AbortController()
 for(const b of atlas){
  const item=await new Model(b,d).load(abort.signal)
  item.group.traverse(m=>m.layers.enable(1))
  d.scene.add(item.group)
  d.layout([[0,item.size.x,item.size.z]],0,item.size.x,b.height)
  const size=Math.max(b.height*1.04,Math.max(item.size.x,item.size.z)*1.82)
  camera.top=size*.5;camera.bottom=-camera.top;camera.right=size/3;camera.left=-camera.right
  camera.position.set(.09*size,b.height*.5+.03*size,size)
  camera.lookAt(0,b.height*.5,0);camera.updateProjectionMatrix()
  d.draw(camera,0)
  const canvas=document.createElement('canvas');canvas.width=120;canvas.height=180;const ctx=canvas.getContext('2d')
  ctx.drawImage(r.domElement,0,0,120,180)
  const rgba=ctx.getImageData(0,0,120,180).data
  let covered=0
  for(let i=3;i<rgba.length;i+=4)if(rgba[i]>96)covered++
  if(covered<90||covered>20000)throw Error('Invalid plate coverage for '+b.id+': '+covered)
  out[b.id]=canvas.toDataURL('image/png').split(',')[1]
  item.dispose()
 }
 d.dispose();r.dispose()
 return out
})
assert.deepEqual(errors,[])
assert.equal(Object.keys(thumbs).length,20)
assert.equal(new Set(Object.values(thumbs)).size,20)
const dir=resolve(output||'public/plates')
await mkdir(dir,{recursive:true})
for(const [id,src] of Object.entries(thumbs))await writeFile(resolve(dir,id+'.png'),Buffer.from(src,'base64'))
console.log(Object.keys(thumbs).length)
} finally {await browser.close()}
