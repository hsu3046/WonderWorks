// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {BufferGeometry} from 'three'
import {eyeLevel,stations} from './observer.ts'

// Rasterise a horizontal slice of the same architecture, people, railings
// and trunks seen by the camera. A single grid serves all camera inputs.
// Cells are 16 cm, a step is at most 7 cm, so thin fences are not skipped.
const unit=.16,x0=-205,z0=-56,nx=1550,nz=600
const radius=11.76
const cell=(x:number,z:number)=>z*nx+x
const U=(x:number)=>(x-x0)/unit,V=(z:number)=>(z-z0)/unit
export class WalkMap {
  private floor=new Float32Array(nx*nz).fill(-.092)
  private walls=new Uint8Array(nx*nz)
  constructor(ground:BufferGeometry,...buildings:BufferGeometry[]){
    this.project(ground,true)
    for(const geo of buildings)this.project(geo,false)
    // A pedestrian's shoulders and the near plane both need clearance.
    const shape=this.walls.slice()
    for(let i=2*nx+2;i<shape.length-2*nx-2;i++){
      if(!shape[i])continue
      for(let z=-2;z<=2;z++){
        const w=Math.abs(z)===2?1:2,j=i+z*nx
        this.walls.fill(1,j-w,j+w+1)
      }
    }
  }
  private project(geo:BufferGeometry,paving:boolean){
    const p=geo.getAttribute('position').array,indices=geo.index!.array
    const edge=(x:number,z:number,y:number,w:number)=>{
      const steps=Math.ceil(Math.max(Math.abs(y-x),Math.abs(w-z)))||1
      for(let k=0;k<=steps;k++){
        const i=Math.round(x+(y-x)*k/steps),j=Math.round(z+(w-z)*k/steps)
        if(i>=0&&i<nx&&j>=0&&j<nz)this.walls[cell(i,j)]=1
      }
    }
    for(let n=0;n<indices.length;n+=3){
      const a=3*indices[n],b=3*indices[n+1],c=3*indices[n+2]
      const lower=Math.min(p[a+1],p[b+1],p[c+1]),upper=Math.max(p[a+1],p[b+1],p[c+1])
      const floor=paving&&upper===lower&&upper>-.091&&upper<=.12
      if(!floor&&(lower>2.03||upper<=.14))continue
      const x=U(p[a]),y=U(p[b]),z=U(p[c]),u=V(p[a+2]),v=V(p[b+2]),w=V(p[c+2])
      const left=Math.max(0,Math.floor(Math.min(x,y,z))),right=Math.min(nx-1,Math.ceil(Math.max(x,y,z)))
      const top=Math.max(0,Math.floor(Math.min(u,v,w))),bottom=Math.min(nz-1,Math.ceil(Math.max(u,v,w)))
      if(left>right||top>bottom)continue
      if(!floor){
        edge(x,u,y,v);edge(y,v,z,w);edge(z,w,x,u)
        continue
      }
      const det=(y-x)*(w-u)-(v-u)*(z-x)
      if(Math.abs(det)<1e-7)continue
      for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
        const m=((i-x)*(w-u)-(j-u)*(z-x))/det
        const l=((y-x)*(j-u)-(v-u)*(i-x))/det
        if(m>=-1e-6&&l>=-1e-6&&m+l<=1.000001){
          const k=cell(i,j)
          this.floor[k]=Math.max(upper,this.floor[k])
        }
      }
    }
  }
  open(x:number,z:number){
    const u=Math.round(U(x)),v=Math.round(V(z))
    return u>2&&u<nx-3&&v>2&&v<nz-3&&x*x+z*z>radius**2&&!this.walls[cell(u,v)]
  }
  elevation(x:number,z:number){
    const u=U(x),v=V(z),a=Math.floor(u),b=Math.floor(v)
    const at=(j:number)=>this.floor[cell(a,j)]*(a+1-u)+this.floor[cell(a+1,j)]*(u-a)
    return at(b)*(b+1-v)+at(b+1)*(v-b)
  }
}

// Position and heading are independent of the experimental clock. Translation
// always lies in the horizontal plane, even when looking straight up.
export class Walk {
  readonly eye=stations.ground.clone()
  map?:WalkMap
  private right=0
  private forward=0
  private speed=0
  private sideways=0
  private ahead=0
  private goal?:{x:number,z:number}
  private obstacle?:{x:number,z:number,r:number}
  get moving(){return !!(this.right||this.forward||this.sideways||this.ahead||this.goal)}
  home(){this.cancel();this.obstacle=undefined;this.eye.copy(stations.ground)}
  // The marble can be taller than the viewer. Use the horizontal section
  // that overlaps a standing visitor, including the near plane of the lens.
  avoid(x=0,z=0,height=0,radius=0){
    const above=Math.max(0,height+radius-eyeLevel)
    if(!radius||above>=radius+.24){this.obstacle=undefined;return}
    const r=Math.sqrt((radius+.24)**2-above**2)
    this.obstacle={x,z,r}
    const dx=this.eye.x-x,dz=this.eye.z-z,d=Math.hypot(dx,dz)
    // If the user stood directly beneath the fall, resolve penetration
    // even on an exact timeline seek with no intervening animation frames.
    if(d<r){
      this.eye.x=x+(d?dx*r/d:0)
      this.eye.z=z+(d?dz*r/d:r)
    }
  }
  cancel(){
    this.right=this.forward=this.sideways=this.ahead=0
    this.goal=undefined
  }
  drive(right:number,forward:number,fast=false){
    this.goal=undefined
    this.right=right;this.forward=forward;this.speed=fast?6.4:2.55
  }
  slide(right:number,forward:number){
    this.goal=undefined
    this.sideways+=right;this.ahead+=forward
  }
  goTo(x:number,z:number){
    if(!this.map?.open(x,z))return false
    this.cancel();this.goal={x,z}
    return true
  }
  update(dt:number,yaw:number,instant=false){
    if(!this.moving)return
    const dtWalk=Math.min(.1,Math.max(0,dt)),pos=this.eye
    const fraction=instant?1:1-Math.exp(-24*dtWalk)
    const m=this.speed*dtWalk/Math.max(1,Math.hypot(this.right,this.forward))
    const right=this.right*m+this.sideways*fraction,forward=this.forward*m+this.ahead*fraction
    this.sideways*=1-fraction;this.ahead*=1-fraction
    if(Math.abs(this.sideways)<.0005)this.sideways=0
    if(Math.abs(this.ahead)<.0005)this.ahead=0
    const c=Math.cos(yaw),s=Math.sin(yaw)
    let dx=c*right-s*forward,dz=-s*right-c*forward
    const navigating=!!this.goal
    if(this.goal){
      dx=this.goal.x-pos.x;dz=this.goal.z-pos.z
      const d=Math.hypot(dx,dz),k=instant?1:Math.min(1,5.3*dtWalk/Math.max(.0001,d))
      dx*=k;dz*=k
      if(k===1)this.goal=undefined
    }
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.07))
    dx/=steps;dz/=steps
    const stone=this.obstacle
    const open=(x:number,z:number)=>{
      if(stone&&(x-stone.x)**2+(z-stone.z)**2<stone.r**2)return false
      return this.map?this.map.open(x,z):x*x+z*z>radius**2
    }
    for(let j=0;j<steps;j++){
      if(open(pos.x+dx,pos.z+dz)){pos.x+=dx;pos.z+=dz}
      else if(navigating){this.goal=undefined;break}
      else if(open(pos.x+dx,pos.z))pos.x+=dx
      else if(open(pos.x,pos.z+dz))pos.z+=dz
    }
    if(this.map)pos.y=eyeLevel+this.map.elevation(pos.x,pos.z)
  }
}
