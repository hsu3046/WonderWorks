// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Independent geometry check. Intersect 216 points of the mounted deck with
// the actual indexed ocean triangles, including the pressure wake.
import {browser,open} from './shot.mjs'
import assert from 'node:assert/strict'
const run=await browser()
try{
 const page=await open(run,'?manual',760,474)
 const errors=[]
 page.on('pageerror',error=>errors.push(String(error)))
 page.on('console',m=>{
   if(m.type()==='error'||(m.type()==='warn'&&m.text().includes('WebGL')))errors.push(m.text().slice(0,200))
 })
 const sample=async (course,mode,seconds)=>{
   await page.evaluate(({course})=>{
     if(sim.playing){document.querySelector('#pause').click();document.querySelector('#shore').click()}
     document.querySelector('#dots').children[course].click()
     document.querySelector('#free').click();document.querySelector('#start').click()
     window.probe=()=>{
       const {b,rider,sea}=sim, {cols,rows}=sea
       const points=sea.geometry.attributes.position.array
       const board=rider.player.children[0], p=board.geometry.attributes.position
       const vec=board.position.clone()
       const testDeck=(x,z)=>{
         let row=80
         while(row>0&&points[3*row*cols+2]<z)row--
         while(row<rows-2&&points[3*(row+1)*cols+2]>z)row++
         const first=row*cols*3, last=first+cols*3
         const t=(z-points[first+2])/(points[last+2]-points[first+2])
         let u=points[first]*(1-t)+points[last]*t
         let v=points[first+1]*(1-t)+points[last+1]*t
         for(let k=first;k<last-3;k+=3){
           const f=k+3*cols
           const tx=points[k+3]*(1-t)+points[f]*t,ty=points[k+4]*(1-t)+points[f+1]*t
           const nx=points[k+3]*(1-t)+points[f+3]*t,ny=points[k+4]*(1-t)+points[f+4]*t
           if((u>x)!==(tx>x))return v+(ty-v)*(x-u)/(tx-u)
           if((tx>x)!==(nx>x))return ty+(ny-ty)*(x-tx)/(nx-tx)
           u=nx;v=ny
         }
         throw Error('Board left the mesh')
       }
       let low=99,mid=99,tip=99
       for(let j=0;j<=92;j+=4)for(const i of [0,3,5,7,9,31,33,35,37]){
         vec.fromBufferAttribute(p,j*40+i).applyMatrix4(board.matrixWorld)
         const d=vec.y-testDeck(vec.x,vec.z)
         if(i===0)mid=Math.min(mid,d)
         if(j<18)tip=Math.min(tip,d)
         low=Math.min(low,d)
       }
       return [low,mid,tip,b.time,b.hop,b.u,b.wave.shape,b.airtime,b.wet,b.speed,b.plunge]
     }
   },{course})
   const results=[]
   for(let i=0;i<seconds;i++){
     const rows=await page.evaluate(({i,mode})=>{
       const rows=[]
       const set=(key,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code:key}))
       for(let j=0;j<10;j++){
         const n=10*i+j
         const b=sim.b
         if(!n){window.dir=1;set('KeyW',true)}
         if(mode==='carve'){
            if(b.u>.64)window.dir=-1
            if(b.u<.11)window.dir=1
            set('KeyA',window.dir<0);set('KeyD',window.dir>0)
            set('KeyS',b.inside)
         }else{
            set('KeyA',n%55>=29&&n%55<41)
            set('KeyD',n%55>=43&&n%55<49)
            set('KeyS',b.inside||b.airtime>0)
            set('Space',n%28===5)
         }
         sim.measure(12)
         if(!sim.b.wipe)rows.push(window.probe())
       }
       return rows
     },{i,mode})
     results.push(...rows)
   }
   // Report the actual water on deck separately from any unexplained
   // penetration in excess of the spring displacement after an impact.
   const print=rows=>{
     const margin=row=>row[0]+row[10]
     const rounded=row=>row?.map(v=>+v.toFixed(3))
     const wettest=rounded(rows.sort((a,b)=>a[0]-b[0])[0])
     const worst=rounded(rows.sort((a,b)=>margin(a)-margin(b))[0])
     return {n:rows.length,over5mm:rows.filter(r=>r[0]<-.005).length,excess:rows.filter(r=>margin(r)<-.005).length,
       tip:rows.filter(r=>r[2]<-.005).length,mid:rows.filter(r=>r[1]<-.005).length,wettest,worst}
   }
   const ground=print(results.filter(r=>!r[7])),jump=print(results.filter(r=>r[7]))
   console.log(course,mode,JSON.stringify({ground,jump}))
   return {ground,jump}
 }
 let cases=0,submerged=0,air=0,airSubmerged=0,excess=0
 for(const spot of [2,3,0,1])for(const type of ['carve','air']){
   const {ground,jump}=await sample(spot,type,+(process.argv[2]||17))
   cases+=ground.n;submerged+=ground.over5mm;air+=jump.n;airSubmerged+=jump.over5mm;excess+=ground.excess+jump.excess
 }
 console.log({cases,submerged,air,airSubmerged,excess})
 assert.equal(excess,0)
 assert.equal(airSubmerged,0)
 assert.deepEqual(errors,[])
}finally{await run.close()}
