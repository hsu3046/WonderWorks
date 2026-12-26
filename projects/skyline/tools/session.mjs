// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Development-only entry point. Vite serves exactly the selected source tree.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import {createServer} from 'vite'
import assert from 'node:assert/strict'

export async function run(check){
  const [output,root='.']=process.argv.slice(2)
  assert(output,'Provide a fresh report directory')
  const dir=resolve(output)
  mkdirSync(dir,{recursive:true})
  const workspace=resolve(process.env.SKYLINE_CAPTURE_KIT??'../../projects/golden-temple')
  const require=createRequire(pathToFileURL(resolve(workspace,'package.json')))
  const chrome=process.env.CHROME_PATH||(await import(pathToFileURL(resolve(workspace,'tools/lib/chrome.mjs')))).findChrome()
  const {default:puppeteer}=await import(require.resolve('puppeteer-core'))
  const errors=[]
  const browser=await puppeteer.launch({executablePath:chrome,args:['--enable-gpu','--mute-audio','--disable-background-networking']})
  const server=await createServer({root:resolve(root),server:{host:'127.0.0.1',port:4283,hmr:false,watch:null}})
  try{
    await server.listen()
    const base='http://127.0.0.1:'+server.httpServer.address().port+'/'
    const page=await browser.newPage()
    page.setDefaultTimeout(65000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL warning|그래픽 버퍼|야간 조명의 빛 번짐/.test(m.text()))errors.push(m.text().slice(0,350))})
    const open=async(q='')=>{
      await page.goto(base+q,{waitUntil:'domcontentloaded'})
      await page.waitForFunction(()=>['ready','failed','error'].includes(document.body.dataset.state))
      assert.equal(await page.evaluate(()=>document.body.dataset.state),'ready',errors.join('\n'))
      await page.evaluate(async()=>{
        const src=performance.getEntriesByType('resource').find(e=>e.name.includes('/src/main.ts')).name
        window.testScene=(await import(src)).studio
      })
    }
    const file=name=>resolve(dir,name)

    const idle=()=>page.evaluate(async()=>{
      const w=window.testScene,tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      await tick();await tick()
      while(w.pending||w.rig.moving||w.dissolve.moving||w.busy)await tick()
    })
    await check({page,browser,errors,open,idle,file})
  }finally{
    await browser.close()
    await server.close()
  }
}
