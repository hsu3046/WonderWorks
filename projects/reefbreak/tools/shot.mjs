// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {existsSync,mkdirSync} from 'node:fs'
const library=new URL('../../../projects/golden-temple/',import.meta.url)
const inRepo=existsSync(new URL('tools/lib/chrome.mjs',library))
const require=createRequire(inRepo?new URL('package.json',library):import.meta.url)
const {default:puppeteer}=await import(require.resolve('puppeteer-core'))
const findChrome=inRepo?(await import(new URL('tools/lib/chrome.mjs',library))).findChrome:()=>{
  if(process.env.CHROME)return process.env.CHROME
  throw Error('Set CHROME to the location of a Chromium browser.')
}
export const output=resolve(process.env.OUT||(inRepo?'../../docs/validation/reefbreak':'validation'))
mkdirSync(resolve(output,'shots'),{recursive:true})
export async function browser() {
  return puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu','--disable-background-networking','--mute-audio','--window-size=1460,940',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
}
export const root=process.env.URL||'http://127.0.0.1:4296/'
export const path=file=>resolve(output,'shots',file)
export async function open(browser,params='',width=1360,height=830,touch=false){
 const page=await browser.newPage()
 page.on('pageerror',e=>console.log('PAGE',e.message))
 page.on('console',e=>{if (e.type()!=='debug')console.log(e.type(),e.text().slice(0,1350))})
 page.on('requestfailed',r=>console.log('FAILED',r.url().slice(0,115)))
 await page.setViewport({width,height,deviceScaleFactor:1,hasTouch:touch,isMobile:touch})
 await page.goto(root+params,{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>document.documentElement.dataset.ready,{timeout:30000})
 return page
}
if(import.meta.main){
 const run=await browser()
 try{
  for(const spec of process.argv.slice(2)){
    const [name,query,w,h]=spec.split(':')
    const page=await open(run,'?manual&'+(query||''),+w||1360,+h||830,+w<600)
    const result=await page.evaluate(()=>{
      const gl=document.querySelector('canvas').getContext('webgl2')
      return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),window.sim?.b?.u]
    })
    console.log(name,result)
    await page.screenshot({path:path(name+'.png')})
    await page.close()
  }
 }finally{await run.close()}
}
