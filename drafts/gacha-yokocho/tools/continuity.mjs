// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {launch,url,audit,out} from './browser.mjs'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const b=await launch(),tag=process.argv[2]??'verified'
try{
  const page=await b.newPage(),errors=audit(page)
  await page.setViewport({width:1200,height:800,deviceScaleFactor:1})
  await page.goto(url+'tools/visit.html')
  await page.waitForFunction('!!window.draw')
  // The two camera positions straddle the old 2.1 m culling boundary by
  // only 0.2 mm. Substantial colour changes inside the hopper are visible pops.
  const report=await page.evaluate(async()=>{
    const {machines}=await import('/src/layout.ts')
    const screen=document.querySelector('canvas'),shadow=document.createElement('canvas')
    shadow.width=screen.width;shadow.height=screen.height
    const ctx=shadow.getContext('2d',{willReadFrequently:true})
    const sample=(m,d,slope)=>{
      const yaw=m.yaw+slope
      const diag=[m.x+d*Math.sin(yaw),m.y+.3,m.z+d*Math.cos(yaw),yaw,.075]
      const [calls,tris]=window.draw(...diag)
      ctx.drawImage(screen,0,0)
      return {pixels:ctx.getImageData(515,319,170,152).data,calls,tris}
    }
    const diffs=[]
    for(const id of [10,16,22,28,34,37,43,49,55,61,67,73]){
      const m=machines[id],slope=m.bank?1.09:-1.09
      const a=sample(m,2.0999,slope),near=window.bin(id),b=sample(m,2.1001,slope),far=window.bin(id)
      if(near!==m.capacity||far!==near)throw Error('Missing stack '+id)
      for(const [left,dist] of [[1,2.4],[0,1.8],[m.capacity,2.8]]){
        window.bin(id,left)
        sample(m,dist,slope)
        if(window.bin(id)!==left)throw Error('Stock mismatch at '+id+' / '+left)
      }
      let changed=0
      for(let i=0;i<a.pixels.length;i+=4){
        if(Math.max(...[0,1,2].map(k=>Math.abs(a.pixels[i+k]-b.pixels[i+k])))>62)changed++
      }
      diffs.push({id,changed,triangles:b.tris,calls:b.calls})
    }
    return diffs
  })
  await writeFile(out+'/stock-'+tag+'.json',JSON.stringify(report,null,2))
  for(const [name,args] of Object.entries({aisle:[-.09,1.34,1.88,-.035,-.094],window:[-.14,1.27,1.413,-.826,-.163],counter:[.25,1.371,-2.214,.924,-.153],frieze:[.52,1.48,-1.862,.1,.265]})){
    await page.evaluate(pos=>window.draw(...pos),args)
    await page.screenshot({path:out+'/stock-'+tag+'-'+name+'.jpg',quality:96})
  }
  assert.deepEqual(errors,[])
  console.log('Pixels changing >62 in a 170x152 crop per machine',report.map(x=>x.changed),'max',Math.max(...report.map(x=>x.changed)))
  assert(report.every(x=>x.changed<32),'Capsule visibility changed abruptly')
}finally{await b.close()}
