// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {statSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [prev,curr,out]=process.argv.slice(2)
assert(out,'node tools/check_startup.mjs previous.html current.html output.json')
const workspace=resolve(process.env.SKYLINE_CAPTURE_KIT??'../../projects/golden-temple')
const require=createRequire(pathToFileURL(resolve(workspace,'package.json')))
const chrome=process.env.CHROME_PATH||(await import(pathToFileURL(resolve(workspace,'tools/lib/chrome.mjs')))).findChrome()
const {default:puppeteer}=await import(require.resolve('puppeteer-core'))
const browser=await puppeteer.launch({executablePath:chrome,args:['--enable-gpu','--mute-audio','--disable-background-networking']})
try{
  const report={browser:await browser.version(),width:1280,height:800,results:[],errors:[]}
  // Alternate order, with a new page for each sample. No dev server or cache busters.
  for(const n of [0,1,1,0,0,1,1,0]){
    const path=resolve(n?curr:prev),page=await browser.newPage()
    page.on('pageerror',e=>report.errors.push(e.message))
    await page.setViewport({width:report.width,height:report.height})
    await page.evaluateOnNewDocument(()=>{
      const observer=new MutationObserver(()=>{
        if(document.body?.dataset.state==='ready'){
          window.readyAt=performance.now();observer.disconnect()
        }
      })
      observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-state']})
    })
    await page.goto(pathToFileURL(path).href,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.readyAt||document.body.dataset.state==='failed',{timeout:60000})
    const sample=await page.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const canvas=document.querySelector('#viewport')
      return {readyMs:window.readyAt,domMs:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
        buffer:[canvas.width,canvas.height],buildings:document.body.dataset.models?.split(',').length}
    })
    assert.equal(sample.buildings,20)
    assert.ok(sample.readyMs>0)
    const entry={source:n?'current':'previous',bytes:statSync(path).size,...sample}
    report.results.push(entry)
    console.log(entry.source,entry.bytes,'bytes',Math.round(sample.readyMs),'ms')
    await page.close()
  }
  assert.deepEqual(report.errors,[])
  writeFileSync(out,JSON.stringify(report,null,2)+'\n')
}finally{await browser.close()}
