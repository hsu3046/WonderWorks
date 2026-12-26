// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Check the album from disk, including its original images, keyboard and swipes.
import {createRequire} from 'node:module'
import {dirname,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const [input,output]=process.argv.slice(2)
assert(input&&output,'node tools/check_gallery.mjs PATH_TO_INDEX_HTML QA_OUTPUT')
const base=pathToFileURL(resolve(input)).href
const dir=dirname(resolve(input))
const {photos}=JSON.parse(readFileSync(resolve(dir,'photos.json'),'utf8'))
assert.equal(photos.length,18)
for(const photo of photos){
  const bytes=readFileSync(resolve(dir,photo.src))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),photo.sha256,photo.id)
  if(photo.view){
    assert.match(photo.view,/^\.\.\/Skyline\.html\?scene=[0-9]&/)
  }
}
mkdirSync(output,{recursive:true})
const workspace=resolve(process.env.SKYLINE_CAPTURE_KIT??'../../projects/golden-temple')
const require=createRequire(pathToFileURL(resolve(workspace,'package.json')))
const chrome=process.env.CHROME_PATH||(await import(pathToFileURL(resolve(workspace,'tools/lib/chrome.mjs')))).findChrome()
const {default:puppeteer}=await import(require.resolve('puppeteer-core'))
const browser=await puppeteer.launch({executablePath:chrome,args:['--disable-gpu','--disable-background-networking','--mute-audio']})
const errors=[],external=[],images=[],screens=[]
try{
  const p=await browser.newPage()
  p.setDefaultTimeout(14000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260))})
  await p.setRequestInterception(true)
  p.on('request',r=>{
    if(/^https?:/.test(r.url())){external.push(r.url());void r.abort()}
    else void r.continue()
  })
  const wait=async id=>{
    await p.waitForFunction(id=>{
      const photo=document.querySelector('#picture img')
      return location.hash==='#'+id&&photo&&photo.naturalWidth>0&&
        document.getElementById('picture').getAttribute('aria-busy')==='false'&&photo.alt===document.querySelector('h1').textContent
    },{},id)
    const entry=photos.find(a=>a.id===id)
    const result=await p.evaluate(()=>{
      const el=s=>document.querySelector(s),photo=el('#picture img')
      return [el('h1').textContent,el('#original').getAttribute('href'),el('#explore').getAttribute('href'),
        photo.naturalWidth,photo.naturalHeight,photo.getAttribute('src'),
        ...[...document.querySelectorAll('[aria-current=true]')].map(t=>t.dataset.id)]
    })
    assert.deepEqual(result,[entry.title,entry.src,entry.view,entry.width,entry.height,entry.src,id])
  }
  async function screen(name) {
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const dims=await p.evaluate(()=>{
      const inBounds=s=>{
        const el=document.querySelector(s),r=el.getBoundingClientRect()
        return !el.offsetWidth||(r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1)
      }
      const clippedTiles=Array.from(document.querySelectorAll('.tile')).filter(t=>t.offsetWidth&&
        (t.scrollHeight>t.clientHeight+1||t.scrollWidth>t.clientWidth+1)).map(t=>t.dataset.id)
      return {width:innerWidth,height:innerHeight,clippedTiles,
        overflow:document.scrollingElement.scrollWidth>innerWidth||document.scrollingElement.scrollHeight>innerHeight,
        outside:['header','#toggle','#explore','#picture','#prev','#next','#original','#count','h1','#rail','[aria-current=true]'].filter(s=>!inBounds(s))}
    })
    assert.equal(dims.overflow,false,name)
    assert.deepEqual(dims.outside,[],name)
    assert.deepEqual(dims.clippedTiles,[],name)
    screens.push({name,...dims})
    await p.screenshot({path:resolve(output,name+'.png')})
  }
  await p.setViewport({width:1440,height:900})
  await p.goto(base,{waitUntil:'load'})
  await wait('Q')
  assert.equal(await p.$$eval('.tile img',imgs=>imgs.filter(i=>i.complete&&i.naturalWidth>0).length),18)
  await screen('desktop')
  for(const {id} of photos){
    await wait(id)
    images.push(id)
    await p.keyboard.press('ArrowRight')
  }
  await wait('Q')
  await p.keyboard.press('End')
  await wait('M')
  await screen('last')
  await p.keyboard.press('Home')
  await wait('Q')
  await p.click('#toggle')
  await screen('grid')
  await p.click('[data-id=I]')
  await wait('I')
  assert.equal(await p.$eval('#toggle',b=>b.getAttribute('aria-pressed')),'false')
  await p.click('#toggle')
  await p.keyboard.press('Escape')
  await p.click('#next')
  await wait('B')
  await p.click('#prev')
  await wait('I')
  await p.evaluate(()=>{for(let k=0;k<15;k++)document.getElementById('next').click()})
  await wait(photos[(7+15)%18].id)
  await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true})
  await p.goto(base+'#Q')
  await wait('Q')
  await screen('phone')
  const client=await p.createCDPSession()
  const touch=(type,x)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:295}]:[]})
  await touch('touchStart',320)
  for(let x=300;x>65;x-=25)await touch('touchMove',x)
  await touch('touchEnd')
  await wait('O')
  await p.tap('#toggle')
  await screen('phone-grid')
  await p.tap('[data-id=I]')
  await wait('I')
  await p.setViewport({width:320,height:568,isMobile:true,hasTouch:true})
  await screen('compact')
  await p.setViewport({width:852,height:393,isMobile:true,isLandscape:true,hasTouch:true})
  await screen('landscape')
  assert.deepEqual(errors,[])
  assert.deepEqual(external,[])
  const report={browser:await browser.version(),images,hashLinks:true,keyboard:true,swipe:true,rapidChange:true,screens,external,errors}
  writeFileSync(resolve(output,'gallery-check.json'),JSON.stringify(report,null,2)+'\n')
  console.log('PASS',images.length,'originals,',screens.length,'layouts, offline, keyboard, touch, deep links and rapid changes')
}finally{
  await browser.close()
}
