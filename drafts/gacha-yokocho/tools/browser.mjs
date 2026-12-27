// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
const kit=resolve(process.env.WW_KIT??'../../projects/golden-temple')
const require=createRequire(pathToFileURL(resolve(kit,'package.json')))
const {default:puppeteer}=await import(require.resolve('puppeteer-core'))
const executablePath=process.env.CHROME_PATH||(await import(pathToFileURL(resolve(kit,'tools/lib/chrome.mjs')))).findChrome()
export const out=resolve(process.env.WW_OUT??'../../docs/validation/gacha-yokocho')
export const url=process.env.WW_URL??'http://127.0.0.1:4226/'
export async function launch(args=[]){
  await mkdir(out,{recursive:true})
  return puppeteer.launch({executablePath,args:['--enable-gpu','--mute-audio','--disable-background-networking',...args]})
}
export function audit(page){
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
  page.on('console',m=>{
    if(['error','warn','warning'].includes(m.type())){console.log(m.type(),m.text().slice(0,360));if(m.type()==='error')errors.push(m.text())}
  })
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  return errors
}
