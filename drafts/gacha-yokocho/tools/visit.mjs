import{launch,url,audit,out}from'./browser.mjs'
import{writeFile}from'node:fs/promises'
const b=await launch()
try{
 const p=await b.newPage()
 const errors=audit(p),glass=process.argv.includes('--glass')
 await p.setViewport(glass?{width:960,height:600}:{width:1320,height:840})
 await p.goto(url+'tools/visit.html')
 await p.waitForFunction('!!window.draw',{timeout:18000})
 if(glass){
   const data=await p.evaluate(()=>{
     window.draw(0,1.34,3.94,0,0,102)
     return document.querySelector('canvas').toDataURL('image/webp',.73)
   })
   if(errors.length||!data.startsWith('data:image/webp;'))throw Error('Invalid reflection capture '+errors.join(' '))
   await writeFile('public/glass.webp',Buffer.from(data.split(',')[1],'base64'))
 }else for(const [name,args] of Object.entries({aisle:[],display:[1.431,1.34,2.743,Math.PI,-.005],entrance:[0,1.34,1.266,Math.PI,0],close:[7,.58],angle:[-.18,1.214,1,.756,-.247],shop:[.25,1.413,3.055,-.214,-.141],back:[.25,1.371,-2.214,.924,-.153]})){
   console.log(name,await p.evaluate(args=>window.draw(...args),args))
   await p.screenshot({path:out+'/'+name+'.jpg',quality:95})
 }
}finally{await b.close()}
