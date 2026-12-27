import{launch,url,audit,out}from'./browser.mjs'
import{writeFile}from'node:fs/promises'
const b=await launch()
try{
 const p=await b.newPage(),errs=audit(p)
 await p.setViewport({width:1280,height:800})
 await p.evaluateOnNewDocument(()=>{
   const native=WebGL2RenderingContext.prototype.drawElementsInstanced
   window.wwStats={draws:0,tris:0}
   WebGL2RenderingContext.prototype.drawElementsInstanced=function(...args){
     window.wwStats.draws++
     window.wwStats.tris+=Math.round(args[1]*args[4]/3)
     return native.apply(this,args)
   }
 })
 const now=Date.now();await p.goto(url)
 await p.waitForSelector('html[data-ready]',{timeout:60000})
 console.log('first strict load',Date.now()-now)
 const info=await p.evaluate(async()=>{
   const c=document.querySelector('canvas'),gl=c.getContext('webgl2')
   const log={gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}
   const sample=async(count,step)=>{
     let times=[],pixels=[]
     window.wwStats.draws=window.wwStats.tris=0
     for(let i=0;i<count;i++){
      step(i)
      times.push(await new Promise(requestAnimationFrame));pixels.push(c.width)
     }
     const dt=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b),avg=(times.at(-1)-times[0])/(count-1)
     return{ms:avg,fps:Math.round(1e3/avg),median:dt[Math.floor(count*.5)],p95:dt[Math.floor(count*.95)],width:pixels.at(-1),instanced:Math.round(window.wwStats.tris/count),draws:Math.round(window.wwStats.draws/count)}
   }
   log.idle=await sample(32,()=>{})
   const key=(code,pressed)=>window.dispatchEvent(new KeyboardEvent(pressed?'keydown':'keyup',{code,bubbles:true}))
   key('ArrowRight',true)
   log.turn=await sample(120,()=>{})
   key('ArrowRight',false)
   key('KeyW',true)
   log.walk=await sample(92,i=>{if(i%23===0){key(i%2?'KeyD':'KeyA',false);key(i%2?'KeyA':'KeyD',true)}})
   key('KeyW',false);key('KeyD',false);key('KeyA',false)
   document.querySelector('#pause').click()
   log.pause=await sample(32,()=>{})
   return log
 })
 console.log(JSON.stringify(info),errs)
 await writeFile(out+'/timings-'+(process.argv[2]||'last')+'.json', JSON.stringify(info,null,2))
}finally{await b.close()}
