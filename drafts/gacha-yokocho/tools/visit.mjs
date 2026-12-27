import{launch,url,audit,out}from'./browser.mjs'
const b=await launch()
try{
 const p=await b.newPage()
 audit(p)
 await p.setViewport({width:1320,height:840})
 await p.goto(url+'tools/visit.html')
 await p.waitForFunction('!!window.draw',{timeout:18000})
 for(const [name,args] of Object.entries({aisle:[],display:[1.33,1.596,2.349,Math.PI,-.071],entrance:[.08,1.393,1.86,Math.PI,-.031],close:[7,.58],angle:[-.18,1.214,1,.756,-.247],shop:[.25,1.413,3.055,-.214,-.141],back:[.25,1.371,-2.214,.924,-.153]})){
   console.log(name,await p.evaluate(args=>window.draw(...args),args))
   await p.screenshot({path:out+'/'+name+'.jpg',quality:95})
 }
}finally{await b.close()}
