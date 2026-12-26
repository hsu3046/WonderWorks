// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three'
import {Structure,ring} from './structure'

// NPS register elevations. The fort footprint and the joints of the masonry
// are estimated from photographs and are independent of the scanned figure.
export function pedestal(s:Structure){
  const fort=(i:number,y:number,shrink:number)=>ring((i%2?28.2:39.5)-shrink,y,i,22,Math.PI)
  for(let j=0;j<22;j++){
    const seg=(y:number,d:number)=>[fort(j,y,d),fort(j+1,y,d)] as const
    for(const [lo,hi,inset,d] of [[0,6.6,0,.81],[6.6,6.95,.64,.64],[6.95,7.31,.81,.81]]){
      const [a,b]=seg(lo,inset),[c,e]=seg(hi,d)
      s.quad('ashlar',a,b,e,c)
      s.quad('granite',c,e,fort(j+1,hi,9.14),fort(j,hi,9.14))
    }
    for(let k=0;k<=10;k++){
      const [a,b]=seg(.53*k+.34,.06*k-.015)
      s.beam('granite',a,b,.038,4)
    }
    const [u,v]=seg(7.31,9.14)
    s.quad('basalt',u,v,v.clone().setY(5),u.clone().setY(5))
    s.quad('stone',u.clone().setY(5),v.clone().setY(5),new V(0,5,0),new V(0,5,0))
    s.beam('bronze',fort(j,7.66,1.15),fort(j+1,7.66,1.15),.047)
    for(let i=0;i<12;i++){
      const p=fort(j,7.31,1.15).lerp(fort(j+1,7.31,1.15),i/12)
      s.beam('bronze',p,p.clone().setY(7.68),.032,4)
    }
  }
  // The 65 ft foundation, then Hunt's 89 ft pedestal including its viewing gallery.
  const block=(h:number,t:number,w:number,b=w,key='ashlar')=>s.prism(key,h,t,0,0,w,w,b,b)
  block(0,6.3,28)
  block(6.3,8.84,27.4,26.55)
  block(8.84,9.33,26.76)
  block(9.33,19.81,26.4,21.2)
  block(19.81,20.52,22.35)
  block(20.52,22.28,21.19,19.6)
  block(22.28,22.88,19.93)
  block(22.88,24.62,18.93,18.2)
  block(24.62,25.1,18.82)
  block(25.1,30.06,17.63,16.87)
  block(30.06,31.14,17.36)
  block(31.14,38.25,15.19,14.76,'granite')
  block(38.25,39.63,16.55,17.84)
  block(39.63,40.08,18.22)
  block(40.08,41.55,16.88)
  block(41.55,42.02,17.39)
  block(42.02,45.92,13.86,13.11)
  block(45.92,46.94,13.37)
  block(46.94,47.14,12.11,11.9,'copper')
  for(let f=0;f<4;f++){
    const turn=f*Math.PI*.5
    const at=(x:number,h:number,z:number)=>new V(x,h,z).applyAxisAngle(new V(0,1,0),turn)
    const tile=(x:number,h:number,z:number,w:number,dy:number,depth:number,key:string)=>{
      const p=at(x,h,z)
      s.prism(key,h,h+dy,p.x,p.z,f%2?depth:w,f%2?w:depth)
    }
    for(let i=0;i<16;i++){
      const y=9.49+.647*i,r=13.21-.249*(y-9.33)
      s.beam('granite',at(-r,y,r),at(r,y,r),.036,4)
    }
    for(let j=-1;j<=1;j++){
      const x=j*3.48
      tile(x,31.26,7.65,2.62,5.73,.18,'basalt')
      tile(x,31.32,7.76,2.17,5.35,.08,'pewter')
      tile(x,31.32,7.82,1.86,3.54,.08,'darkglass')
      tile(x,34.3,7.94,2.44,.12,.28,'stone')
      tile(x,37.08,7.78,2.52,.82,.36,'limestone')
    }
    for(let j=0;j<4;j++){
      const x=(j-1.5)*3.48
      tile(x,31.18,7.9,1.07,6.65,1.1,'ashlar')
      for(const y of [31.18,37.8])tile(x,y,7.95,1.53,.46,1.16,'limestone')
    }
    for(let j=-1;j<=1;j+=2){
      for(let k=0;k<10;k++)tile(6.88*j,31.15+.708*k,7.8,1.86,.691,k%2===0?1.08:.98,'ashlar')
      tile(6.9*j,42.01,7.72,.42,.78,.6,'stone')
    }
    tile(0,42.14,6.957,1.18,2.26,.2,'basalt')
    for(let j=-5;j<=5;j++){
      tile(j*1.52,42,8.2,.12,.85,.13,'pewter')
      tile(j*1.48,40.68,8.51,.51,.49,.24,'limestone')
    }
    tile(0,42.83,8.2,16.58,.095,.13,'steel')
    if(f%2===0){
      tile(0,6.65,13.5,4.55,4.35,.31,'limestone')
      tile(0,6.65,13.69,3.23,3.62,.15,'bronze')
      for(let j=0;j<15;j++)tile(0,5.1+j*.13,19.97-j*.406,6.5,.18,.46,'limestone')
    }
  }
}

