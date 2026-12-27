// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import{launch,audit,url}from'./browser.mjs'
import{writeFile}from'node:fs/promises'
const b=await launch()
try{
 const p=await b.newPage(),errors=audit(p)
 await p.goto(url+'tools/print.html')
 await p.waitForFunction('!!window.photos')
 for(const fn of process.argv.slice(2)){
  const data=await p.evaluate(fn=>window[fn](),fn)
  if(errors.length)throw Error(errors.join(','))
  const output='public/'+fn+'.webp', bytes=Buffer.from(data.split(',')[1],'base64')
  await writeFile(output,bytes);console.log(output,bytes.length)
 }
}finally{await b.close()}
