// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Structure,Plaza,build,rim,around,sides,tau,half} from './kit.ts'
import {Paving} from './paving.ts'
import {slab} from '../placement.ts'

function fence(p:Plaza,n:number,span:number){
  const h=.47
  for(let i=0;i<=n;i++){
    const x=span*(i/n-.5)
    p.column('iron',x,0,-.012,h+.087,.038,.03,6)
    p.box('grey',x,-.015,0,.203,.131,.203)
    if(i===n)break
    for(let j=0;j<7;j++){
      const line=(k:number)=>p.p(x+k*span/n/7,h-.113*Math.sin(k*Math.PI/7),0)
      p.mesh.beam('dark',line(j),line(j+1),.017,4)
    }
  }
}
function catino(p:Plaza){
  // The excavated ring exposes the base. The ground shader and this rim
  // meet at the same radius, including where several footpaths overlap.
  p.mesh.shell('cobble',-1.84,-1.387,10.992,10.992,120)
  rim(p,-1.405,11.068,1.421,.438,'wall',144)
  rim(p,-.067,11.142,.16,.69,'warm',144)
  rim(p,.073,11.225,.116,.769,'marble',144)
  for(let i=0;i<128;i++){
    const a=around(p,tau*i/128,10.822),b=around(p,tau*(i+1)/128,10.822)
    if(i>60&&i<68)continue
    if(i%2===0){
      a.column('iron',0,0,.182,.994,.025,.023,7)
      a.column('bronze',0,0,.982,1.05,.042,.036,7)
    }
    for(const y of [.343,.664,.977])p.mesh.beam('iron',a.p(0,y,0),b.p(0,y,0),.021,5)
    if(i%4===0)a.box('pearl',0,.108,0,.591,.188,.875)
  }
  for(let j=0;j<8;j++){
    const m=p.at(0,-8.08-.374*j)
    m.box('marble',0,-1.39,0,3.54,1.337+j*.037,.395)
    for(const sign of sides)m.box('ash',sign*1.818,-1.33,0,.164,1.44+j*.032,.431)
  }
  for(const sign of sides){
    const v=(i:number)=>p.p(sign*1.781,.943+i*.036,-8.079-.374*i)
    for(const i of [0,4,8])p.mesh.beam('iron',v(i),v(i).setY(0),.033)
    p.mesh.beam('iron',v(0),v(8),.045)
  }
}
export function grounds(){
  const s=new Structure(),p=new Plaza(s)
  const floor=new Structure(),tiles=new Paving()
  new Plaza(floor).box('lawn',0,-.48,0,4100,.388,4100)
  catino(p)
  // The metrology strip covers all experimental landing points at y=0.
  const {left,right,front,back}=slab
  tiles.rect(p.at((left+right)/2,(front+back)/2),right-left,front-back,0)
  tiles.path(p.at(-6.78,7.53,.613),19.432,64.81,-.021)
  tiles.path(p.at(-22.16,-31),10.62,80.53,-.028)
  tiles.path(p.at(-4,-31,-.183),6.477,73.7,-.033)
  tiles.path(p.at(22,-5,half+.291),7.144,58.84,-.038)
  tiles.path(p.at(4.7,31.755,-.368),9.883,34.72,-.016)
  tiles.path(p.at(-94.17,34.7,half),13.52,287.2,-.025,'cobble')
  tiles.path(p.at(-56,14,.011),6.75,50.21,-.036)
  tiles.path(p.at(-162.75,-43,half),5.893,145.13,-.038)
  tiles.path(p.at(-139,-5.55),5.782,77.424,-.033)
  tiles.path(p.at(-139,-65.67),5.786,43.385,-.032)
  tiles.path(p.at(-200,-23.755),4.28,121.874,-.03)
  tiles.path(p.at(-102.1,-83.065,half),9.76,191.432,-.036)
  tiles.path(p.at(-25,-59.75,.25),6.225,51.2,-.021)
  tiles.path(p.at(-58.61,-43),32.7,76.4,-.011)
  tiles.path(p.at(-74.62,-43),101.5,41.16,-.019)
  tiles.circle(p.at(-173,-43),19.39,.021,96)
  rim(p.at(-173,-43),.015,19.571,.055,.338,'pearl',100)
  tiles.circle(p,12.167,-.017,128)
  tiles.build(floor)
  rim(p,-.033,12.19,.072,.144,'marble',128)
  for(const x of [-98,-178])fence(p.at(x,27.48),22,71.8)
  fence(p.at(-13,15.52,-.54),8,23.168)
  fence(p.at(17,3.136,.224),7,14.227)
  fence(p.at(11.13,16.197,half-.31),5,11.51)
  for(const sign of sides){
    fence(p.at(-55.98+sign*3.65,15.198,half),8,24.12)
    fence(p.at(-139+sign*3.178,-9.844,half),20,34.42)
  }
  // Tuscan stone bollards and lanterns along the perimeter.
  for(let k=0;k<33;k++){
    const x=-209.94+k*6.352
    if(k%5===0){
      p.column('iron',x,29.97,0,4.76,.076,.039)
      p.column('iron',x,29.97,.01,.72,.132,.122)
      p.column('brass',x,29.97,4.745,5.146,.134,.232,6)
      p.column('iron',x,29.97,5.146,5.432,.303,.043,6)
    }else{
      p.column('grey',x,29.97,0,.649,.194,.181,8)
      p.column('pearl',x,29.97,.64,.776,.2,.112,8)
    }
  }
  return [build(floor),build(s)] as const
}
