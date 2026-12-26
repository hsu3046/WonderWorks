// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// All dimensions are metres. Local +Z is outwards from an entrance.
import {Vector3 as V} from 'three'
import {Structure,tau} from './structure'

export type Plan=[number,number][]
const two=[-1,1] as const
export function oval(radius:number,depth=radius,count=48,phase=0):Plan{
  return Array.from({length:count},(_,i)=>{
    const t=phase+tau*i/count
    return [radius*Math.sin(t),depth*Math.cos(t)]
  })
}
export function court(w:number,d:number,c:number):Plan{
  const x=w/2,z=d/2
  return [[-x+c,z],[x-c,z],[x,z-c],[x,-z+c],[x-c,-z],[-x+c,-z],[-x,-z+c],[-x,z-c]]
}
export function expand(plan:Plan,margin:number):Plan{
  return plan.map(([x,z])=>{
    const r=Math.hypot(x,z)||1
    return [x*(1+margin/r),z*(1+margin/r)]
  })
}
export function medallion(radius:number,n:number,inset=.86,phase=0):Plan{
  return oval(radius,radius,2*n,phase).map(([x,z],i)=>i%2?[x*inset,z*inset]:[x,z])
}

// All connected pieces are collected into the building's material batches.
export class Plaza {
  private c:number
  private s:number
  constructor(readonly mesh:Structure,readonly x=0,readonly z=0,readonly yaw=0){
    this.c=Math.cos(yaw);this.s=Math.sin(yaw)
  }
  p(x:number,y:number,z:number){
    return new V(this.x+x*this.c+z*this.s,y,this.z-x*this.s+z*this.c)
  }
  at(x:number,z:number,yaw=0){
    const v=this.p(x,0,z)
    return new Plaza(this.mesh,v.x,v.z,this.yaw+yaw)
  }
  point(plan:Plan,i:number,h:number){
    const [x,z]=plan[i%plan.length]
    return this.p(x,h,z)
  }
  // Profiles are wound clockwise in XZ. The top is a fan for star-shaped plans.
  solid(key:string,plan:Plan,h:number,top:number,next=plan){
    const s=this.mesh
    for(let i=0;i<plan.length;i++){
      const a=this.point(plan,i,h),b=this.point(plan,i+1,h)
      const c=this.point(next,i+1,top),d=this.point(next,i,top)
      s.quad(key,a,b,c,d)
      s.triangle(key,this.p(0,top,0),d,c)
      s.triangle(key,this.p(0,h,0),b,a)
    }
  }
  band(key:string,outer:Plan,inner:Plan,y:number,top=y){
    for(let i=0;i<outer.length;i++){
      this.mesh.quad(key,this.point(outer,i,y),this.point(outer,i+1,y),this.point(inner,i+1,top),this.point(inner,i,top))
    }
  }
  box(key:string,x:number,y:number,z:number,w:number,h:number,d:number){
    const q=(i:number,top:boolean)=>this.p(x+(i===0||i===3?-1:1)*w*.5,y+(top?h:0),z+(i<2?1:-1)*d*.5)
    for(let i=0;i<4;i++)this.mesh.quad(key,q(i,false),q((i+1)%4,false),q((i+1)%4,true),q(i,true))
    this.mesh.quad(key,q(0,true),q(1,true),q(2,true),q(3,true))
    this.mesh.quad(key,q(3,false),q(2,false),q(1,false),q(0,false))
  }
  column(key:string,x:number,z:number,bottom:number,top:number,r:number,taper=r,n=10){
    this.mesh.beam(key,this.p(x,bottom,z),this.p(x,top,z),r,n,taper)
  }
  pave(plan:Plan,h:number,material='paving',border='kerb'){
    this.solid('bedrock',expand(plan,.36),0,h*.52,expand(plan,.17))
    this.solid(border,expand(plan,.22),h*.52-.008,h-.117,plan)
    this.solid(material,plan,h-.124,h,expand(plan,-.05))
    this.band(border,expand(plan,-.04),expand(plan,-.87),h-.01,h+.026)
    this.band('bedrock',expand(plan,-1.04),expand(plan,-1.19),h+.012)
  }
  // Rise and nosing are explicitly modelled, including the tapering cheek walls.
  steps(w:number,from:number,to:number,stone='kerb',rails=false,run=.398){
    const n=Math.max(2,Math.ceil((to-from)/.165)),dh=(to-from)/n
    for(let i=0;i<n;i++){
      this.box(stone,0,from,(i-.55)*run,w,(n-i)*dh,run+.006)
      this.box('paving',0,to-i*dh-.058,(i-.5)*run,w+.019,.057,run+.047)
    }
    const length=(n-.7)*run
    for(const sign of two){
      const x=sign*(w/2+.28)
      this.mesh.beam(stone,this.p(x,to+.047,-.31),this.p(x,from+.19,length+.05),.181,4)
      for(let i=0;i<n;i++)this.box(stone,x,from,(i-.55)*run,.5,(n-i)*dh+.09,run+.004)
      if(rails){
        const edge=x-sign*.62
        for(let j=0;j<3;j++){
          const h=(to-from)*(1-j*.5)+from
          this.column('silver',edge,(j*.5*length)-.2,Math.max(from,h-.12),h+.95,.036)
        }
        this.mesh.beam('silver',this.p(edge,to+.95,-.23),this.p(edge,from+.95,length),.047,6)
      }
    }
  }
  lights(span:number,z:number,y:number,count:number,skip=0){
    for(let i=0;i<count;i++){
      const x=span*(i/(count-1)-.5)
      if(Math.abs(x)<skip)continue
      this.column('steel',x,z,y,y+.69,.128,.11,8)
      this.column('sconce',x,z,y+.69,y+.809,.111,.11,8)
      this.column('steel',x,z,y+.805,y+.89,.112,.076,8)
    }
  }
  windows(plan:Plan,y:number,top:number,pitch=2.1,frame='silver',key='lobby',depth=.095){
    for(let i=0;i<plan.length;i++){
      const a=this.point(plan,i,y),b=this.point(plan,i+1,y)
      const n=Math.max(1,Math.round(a.distanceTo(b)/pitch))
      this.mesh.quad(key,a,b,b.clone().setY(top),a.clone().setY(top))
      for(let j=0;j<n;j++){
        const p=a.clone().lerp(b,j/n)
        this.mesh.beam(frame,p,p.clone().setY(top),j===0?depth*1.65:depth,6)
      }
      for(const h of [y+.24,top-.37])this.mesh.beam(frame,a.clone().setY(h),b.clone().setY(h),depth*1.4,5)
    }
  }
  // Recessed entrance with a two-storey curtain wall and cantilevered roof.
  entry(w:number,y:number,h:number,depth:number,frame='silver',style:'wing'|'pier'|'cable'|'fin'='pier'){
    const hw=w*.5,canopy=y+Math.min(h*.66,6.7)
    // Return the portal into the shell rather than leaving an unsupported
    // flat plane in front of a curved tower. Corner mullions meet the fascia.
    const setback=style==='wing'?6.66:5.37
    this.mesh.lamp(this.p(0,canopy-.59,depth*.76),Math.min(w*.68,14.67))
    if(w>=16)for(const sign of two)this.mesh.lamp(this.p(sign*hw*.71,canopy-.39,depth*.78),9.11)
    this.box('lobby',0,y+.12,-setback*.5,w+.29,h-.16,setback+.062)
    this.box(frame,0,y+h-.247,-setback*.5,w+.53,.373,setback+.236)
    this.box('kerb',0,y-.012,-setback*.5,w+.57,.26,setback+.11)
    for(const sign of two){
      const edge=sign*(hw+.16)
      for(let i=0;i<=3;i++)this.box(frame,edge,y+.1,-i*setback/3,.124,h-.13,.13)
      for(const a of [.28,3.56,canopy-y-.46])this.box(frame,edge,y+a,-setback/2,.137,.11,setback+.13)
    }
    this.box('bedrock',0,y,.04,w+.31,h,.78)
    this.box('lobby',0,y+.21,.47,w,h-.29,.22)
    this.box('kerb',0,y-.03,1.8,w+.62,.21,4.62)
    this.box(frame,0,y+h-.14,.81,w+.43,.37,1.6)
    const bays=Math.max(6,Math.round(w/3.4)*2)
    for(let i=0;i<=bays;i++){
      const x=w*(i/bays-.5),major=i===0||i===bays
      this.box(frame,x,y+.12,.78,major?.42:.091,h-.12,major?1.24:.31)
      if(!major&&i%3===0)this.box('sconce',x,y+.69,.956,.064,2.59,.044)
    }
    for(const h1 of [y+3.45,canopy-.46,y+h-1])this.box(frame,0,h1,.692,w,.12,.22)
    for(let j=-1;j<=1;j++){
      const x=j*Math.min(4.9,w*.245),width=Math.min(3.17,w*.18)
      this.box('steel',x,y+.17,.88,width+.29,3.49,.28)
      this.box('lobby',x,y+.24,1.08,width,3.14,.233)
      this.box(frame,x,y+.24,1.23,.094,3.22,.08)
      for(const k of two)this.box('silver',x+k*.16,y+1.12,1.28,.041,.66,.1)
      this.box('sconce',x,y+3.46,1.061,width,.11,.118)
    }
    if(w>15){
      // Revolving drum with segmented glazing and a circular entrance transom.
      const rad=1.427
      const arc=(i:number,level:number,r=rad)=>this.p(Math.sin((i/12-.5)*Math.PI)*r,y+level,1.24+r*Math.cos((i/12-.5)*Math.PI))
      for(let k=0;k<12;k++){
        const a=arc(k,.19),b=arc(k+1,.19),c=arc(k+1,3.14),d=arc(k,3.14)
        if(k<4||k>7)this.mesh.quad('lobby',a,b,c,d)
        if(k%2===0)this.mesh.beam(frame,a,d,.05,5)
        this.mesh.beam(frame,a,b,.048,6)
        this.mesh.beam(frame,c,d,.078,6)
        this.mesh.quad(frame,arc(k,3.12,1.59),arc(k+1,3.12,1.59),arc(k+1,3.52,1.59),arc(k,3.52,1.59))
        this.mesh.triangle('steel',this.p(0,y+3.52,1.24),arc(k,3.52,1.59),arc(k+1,3.52,1.59))
      }
      this.column(frame,0,1.33,y+.15,y+3.49,.113)
      this.mesh.beam(frame,arc(6,.18),arc(6,3.15),.064)
      this.mesh.quad('lobby',arc(6,.18),this.p(-.17,y+.18,1.33),this.p(-.17,y+3.14,1.33),arc(6,3.14))
      for(const sign of two)this.box('bedrock',sign*4.33,y+.181,2.06,3.17,.012,1.54)
    }
    if(style==='wing'){
      const edge=(i:number,z:number)=>this.p((i/12-.5)*(w+2.5),canopy+.74*Math.cos(i*Math.PI/6)+.088*z,z)
      for(let i=0;i<12;i++){
        const a=edge(i,0),b=edge(i+1,0),c=edge(i+1,depth),d=edge(i,depth)
        this.mesh.quad('silver',a,d,c,b)
        this.mesh.beam(frame,d,c,.24,7)
        this.mesh.beam('steel',a,d,.16,6)
        if(i%2===0)this.mesh.beam(frame,d,this.p((i/12-.5)*(w+2.5)*.89,y+h,.38),.054)
      }
    }else{
      this.box('steel',0,canopy-.34,depth*.5,w+1.9,.31,depth+.67)
      this.box(style==='fin'?'paving':frame,0,canopy-.076,depth*.5,w+2.07,style==='pier'?.74:.2,depth+.84)
      this.box('sconce',0,canopy-.257,depth+.36,w+1.8,.075,.077)
      for(let i=0;i<9;i++)this.box(frame,(w+.97)*(i/8-.5),canopy-.49,depth*.5,.141,.24,depth)
      for(const sign of two){
        const x=sign*(hw-.54)
        if(style==='cable'){
          for(let i=0;i<3;i++)this.mesh.beam(frame,this.p(x*(1-i*.396),canopy+.09,depth-.21),this.p(x*(1-i*.396),y+h-.47,.52),.056,6)
        }else{
          this.box(frame,x,y,depth-.87,style==='pier'?.71:.35,canopy-y,style==='pier'?1.58:.55)
          if(style==='fin')this.mesh.beam(frame,this.p(x,y,depth-1.1),this.p(x*.6,canopy,depth-.87),.147,6)
        }
      }
    }
  }
  bench(x:number,y:number,z:number,w:number){
    this.box('kerb',x,y,z,w-.32,.43,.93)
    this.box('bedrock',x,y+.39,z,w,.131,1.03)
  }
  lightpole(x:number,y:number,z:number,high=4.8){
    this.mesh.lamp(this.p(x,y+high-.137,z-.29),high*1.68)
    this.column('steel',x,z,y,y+high,.10,.054,7)
    this.column('steel',x,z,y,y+.75,.19,.134,8)
    this.box('steel',x,y+high-.054,z-.29,.31,.145,.94)
    this.box('sconce',x,y+high-.14,z-.29,.274,.106,.8)
  }
}
