// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// All dimensions are metres. Local +Z is outwards from an entrance.
import {Vector3 as V} from 'three'
import {Structure,tau} from "./structure.ts"

export type Plan=[number,number][]
export function oval(radius:number,depth=radius,count=48,phase=0):Plan{
  return Array.from({length:count},(_,i)=>{
    const t=phase+tau*i/count
    return [radius*Math.sin(t),depth*Math.cos(t)]
  })
}

// All connected pieces are collected into the building's material batches.
export class Plaza {
  private c:number
  private s:number
  readonly mesh:Structure
  readonly x:number
  readonly z:number
  readonly yaw:number
  constructor(mesh:Structure,x=0,z=0,yaw=0){
    this.mesh=mesh;this.x=x;this.z=z;this.yaw=yaw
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
}
