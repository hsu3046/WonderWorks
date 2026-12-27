// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Photograph the same live meshes for the picker and the tracking magnifiers.
import {launch} from './camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser=await launch()
try{
  const page=await browser.newPage()
  const failures=[]
  page.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
  page.on('pageerror',e=>failures.push(e.message))
  await page.goto('http://127.0.0.1:'+Number(process.argv[2]||4238)+'/tools/still.html')
  // Wait for Vite's entry modules to settle before rendering the full sheet.
  await page.waitForNetworkIdle({idleTime:650})
  const plates=await page.evaluate(async()=>{
    const {renderPlates}=await import('/tools/still.ts')
    return renderPlates()
  })
  assert.deepEqual(failures,[])
  await mkdir('public/items',{recursive:true})
  for(const [name,uri] of Object.entries(plates)) {
    const bytes=Buffer.from(uri.split(',')[1],'base64')
    assert.ok(bytes.length>500)
    await writeFile('public/items/'+name+'.webp',bytes)
    console.log(name,bytes.length)
  }
}finally{await browser.close()}
