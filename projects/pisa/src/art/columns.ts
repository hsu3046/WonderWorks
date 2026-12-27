// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Plaza,arch,around,half,sides,tau} from './kit.ts'

// Bases and foliate capitals share a local profile. A plain shaft has an
// entasis and, on a few restored columns, a metal compression collar.
export function pillar(p:Plaza,lo:number,hi:number,r:number,stone='marble',order=1,collar=false){
  const foot=lo+1.62*r,neck=hi-2.66*r,n=order===2?20:order?14:9
  p.box('pearl',0,lo,0,3.16*r,.63*r,3.16*r)
  const segment=(key:string,y:number,t:number,a:number,b=a)=>p.column(key,0,0,y,t,r*a,r*b,n)
  segment('clean',lo+.61*r,lo+.93*r,1.47,1.49)
  segment('marble',lo+.93*r,foot,1.49,1.)
  segment(stone,foot,neck,1,.92)
  if(collar){
    const h=foot+(neck-foot)*.37
    segment('iron',h,h+.06,1.003)
    segment('iron',h+.17,h+.23,1.003)
  }
  segment('warm',neck,neck+.23*r,1.08)
  segment('clean',neck+.22*r,hi-.59*r,.98,1.48)
  p.box('warm',0,hi-.65*r,0,3*r,.28*r,3*r)
  p.box('clean',0,hi-.38*r,0,3.37*r,.39*r,3.37*r)
  if(!order)return
  for(let j=0;j<8;j++){
    const m=around(p,j*tau/8,r)
    const key=j%2?'pearl':'marble'
    const a=m.p(0,neck+.21*r,-.08*r),b=m.p(.32*r,hi-.99*r,.44*r)
    const c=m.p(0,hi-.74*r,.61*r),d=m.p(-.32*r,hi-.99*r,.44*r)
    const mid=m.p(0,hi-1.33*r,.54*r)
    p.mesh.triangle(key,a,b,mid);p.mesh.triangle('clean',a,mid,d)
    p.mesh.triangle(key,mid,b,c);p.mesh.triangle('clean',d,mid,c)
    if(order===2){
      for(const sign of sides){
        const f=m.p(sign*.29*r,hi-.75*r,.55*r)
        p.mesh.beam('warm',mid,f,.097*r,5,.165*r)
      }
    }
  }
  if(order===2)for(let j=0;j<4;j++){
    const side=around(p,j*half,r*1.25)
    for(const sign of sides){
      const a=side.p(sign*1.11*r,hi-.85*r,-.47*r),b=side.p(sign*1.11*r,hi-.85*r,.49*r)
      p.mesh.beam('marble',a,b,.37*r,10,.4*r)
      p.mesh.beam('warm',b,side.p(sign*1.11*r,hi-.85*r,.54*r),.29*r,10,.18*r)
    }
  }
}
export function archivolt(p:Plaza,h:number,r:number,z:number,detail=1){
  // Three nested mouldings and a shadow groove above the spring stone.
  const n=detail>1?22:12
  arch(p,h,r,r*1.11,z,.17,'clean',n)
  arch(p,h,r*1.105,r*1.18,z-.046,.115,'warm',n)
  arch(p,h,r*1.18,r*1.255,z+.018,.15,'marble',n)
  if(detail>1)arch(p,h,r*1.256,r*1.287,z+.042,.135,'clean',n)
}
export function balustrade(p:Plaza,r:number,y:number,h:number,n:number){
  for(let j=0;j<n;j++){
    const a=around(p,j*tau/n,r),b=around(p,(j+1)*tau/n,r)
    a.column('iron',0,0,y,y+h+.05,.033,.029,8)
    a.column('bronze',0,0,y,y+.113,.068,.053,8)
    a.column('iron',0,0,y+h+.049,y+h+.102,.052,.032,8)
    for(const j of [.22,.59,1])p.mesh.beam('iron',a.p(0,y+j*h,0),b.p(0,y+j*h,0),j===1?.038:.021,6)
    for(let j=1;j<5;j++){
      const t=j/5
      const low=a.p(0,y,0).lerp(b.p(0,y,0),t)
      p.mesh.beam('iron',low,low.clone().setY(y+h),.009,4)
    }
  }
}
