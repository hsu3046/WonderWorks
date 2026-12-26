// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Small planted islands only on paved terraces. The horizon remains uninterrupted.
import {Vector3 as V} from 'three'
import {Plaza,oval,court} from './plaza'

export function palm(place:Plaza,y:number,height:number,seed:number){
  const {mesh:s}=place
  const radius=height*.032
  const at=(t:number)=>place.p(.046*height*t*t,t*height+y,.043*height*Math.sin(1.8*t))
  const count=Math.round(height*3.2)
  for(let i=0;i<count;i++){
    const a=i/count,b=(i+1)/count,r=radius*(1.26-.48*a+.26*a**8)
    s.beam('bark',at(a),at(b),r,7,r*1.087)
  }
  const tip=at(1)
  for(let i=0;i<17;i++){
    const angle=seed*1.793+i*2.4
    const length=height*(.52+.13*Math.sin(seed*2+i*3.18))
    const a=.61+.32*Math.cos(angle+seed)
    const droop=i/16
    const axis=new V(Math.sin(angle),0,Math.cos(angle)),across=new V(axis.z,0,-axis.x)
    const leaf=(t:number)=>{
      const v=axis.clone().multiplyScalar(length*t*(.49+.63*droop))
      v.y=length*(t*(1.42-.63*droop)-t*t*(.45+1.03*droop))
      return v.add(tip)
    }
    const key=i%4===0?'leafSun':'leaf'
    for(let j=0;j<9;j++){
      const p=leaf(j/9),q=leaf((j+1)/9)
      const low=length*.076*Math.sin(Math.PI*j/9),high=length*.076*Math.sin(Math.PI*(j+1)/9)
      for(const side of [-1,1]){
        const l=p.clone().addScaledVector(across,side*low).addScaledVector(axis,low*.77)
        const r=q.clone().addScaledVector(across,side*high).addScaledVector(axis,high*.77)
        l.y-=low*a;r.y-=high*a
        s.quad(key,p,l,r,q)
        if(j<8&&j>0){
          const out=l.clone().addScaledVector(across,side*low*.91).addScaledVector(axis,low*.35)
          out.y-=low*.98
          s.triangle(i%2?'leaf':'leafSun',out,p.clone().lerp(l,.44),q.clone().lerp(r,.46))
        }
      }
    }
  }
}
export function planter(p:Plaza,y:number,w=9,trees=0,seed=1){
  p.solid('kerb',court(w,3.16,.4),y,y+.63)
  p.solid('bedrock',court(w+.19,3.31,.4),y+.62,y+.79)
  p.solid('soil',court(w-.51,2.72,.42),y+.78,y+.83)
  if(trees===1)palm(p,y+.818,6.97+seed%3,seed)
  if(trees===2)for(const sign of [-1,1])palm(p.at((w*.5-1.81)*sign,0),y+.825,6.77+1.23*(1+sign),seed+sign*2)
  for(let j=0;j<Math.floor(w*.94);j++){
    const size=.52+.27*Math.sin(seed+j*2.56)
    const row=p.at((j+.5)/Math.floor(w*.94)*(w-1.7)-w*.5+.85,.54*Math.sin(j*4.48))
    row.solid(j%2?'leafSun':'leaf',oval(.67,.55,7),y+.82,y+.82+size,oval(.23,.24,7))
    for(let k=0;k<8;k++){
      const a=k*2.4+j,b=(.89+.11*Math.sin(j+k))*size
      row.mesh.triangle(k%3===0?'leafSun':'leaf',
        row.p(0,y+.827,0),row.p(.49*Math.sin(a-.46),y+.95+b*.61,.49*Math.cos(a-.46)),
        row.p(.82*Math.sin(a),y+.92+b,.82*Math.cos(a)))
    }
  }
}
