// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BufferGeometry,Float32BufferAttribute,Vector3} from 'three'
export const tau=2*Math.PI
export const ring=(r:number,y:number,i:number,n:number,phase=0)=>new Vector3(Math.sin(phase+tau*i/n)*r,y,Math.cos(phase+tau*i/n)*r)
const up=new Vector3(0,1,0),east=new Vector3(1,0,0)
const a=new Vector3(),b=new Vector3(),v=new Vector3(),axis=new Vector3()

// Generate indexed tubes in place. Steel joints share a draw call per finish.
class Surface {
  pos:number[]=[]
  normal:number[]=[]
  ix:number[]=[]
  add(p:Vector3,n:Vector3) {
    this.pos.push(p.x,p.y,p.z)
    this.normal.push(n.x,n.y,n.z)
  }
  build(){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.pos,3))
    g.setAttribute('normal',new Float32BufferAttribute(this.normal,3))
    g.setIndex(this.ix)
    return g
  }
}

export class Structure {
  // Entrance lamps are kept in model coordinates when the group is rearranged.
  lights:number[][]=[]
  lamp(p:Vector3,range:number){this.lights.push([p.x,p.y,p.z,range])}
  parts=new Map<string,Surface>()
  surface(name:string){
    let t=this.parts.get(name)
    if(!t){ t=new Surface();this.parts.set(name,t) }
    return t
  }
  triangle(key:string,p:Vector3,q:Vector3,r:Vector3){
    const m=this.surface(key),i=m.pos.length/3
    v.crossVectors(a.subVectors(q,p),b.subVectors(r,p)).normalize()
    m.add(p,v);m.add(q,v);m.add(r,v)
    m.ix.push(i,i+1,i+2)
  }
  quad(key:string,p:Vector3,q:Vector3,r:Vector3,s:Vector3){
    const m=this.surface(key),i=m.pos.length/3
    v.crossVectors(a.subVectors(q,p),b.subVectors(s,p)).normalize()
    m.add(p,v);m.add(q,v);m.add(r,v);m.add(s,v)
    m.ix.push(i,i+1,i+2,i,i+2,i+3)
  }
  beam(key:string,p:Vector3,q:Vector3,r:number,n=6,r2=r){
    if(p.distanceToSquared(q)<1e-10)return
    const m=this.surface(key),i=m.pos.length/3
    axis.subVectors(q,p).normalize()
    a.crossVectors(axis,Math.abs(axis.y)>.9?east:up).normalize()
    b.crossVectors(axis,a)
    const temp=new Vector3()
    for(let k=0;k<n;k++){
      v.copy(a).multiplyScalar(Math.cos(tau*k/n)).addScaledVector(b,Math.sin(tau*k/n))
      m.add(temp.copy(p).addScaledVector(v,r),v);m.add(temp.copy(q).addScaledVector(v,r2),v)
      const f=i+k*2,g=i+(k+1)%n*2
      m.ix.push(f,g,g+1,f,g+1,f+1)
    }
  }
  // Horizontal rings, including one face per ledge. A radius of zero closes the end.
  shell(key:string,y0:number,y1:number,r0:number,r1=r0,n=48,cap=true){
    const s=this.surface(key),i=s.pos.length/3
    const slope=(r0-r1)/(y1-y0)
    for(let k=0;k<n;k++){
      const p=ring(r0,y0,k,n),q=ring(r1,y1,k,n)
      v.copy(ring(1,slope,k,n)).normalize()
      s.add(p,v);s.add(q,v)
      const f=i+2*k,g=i+2*((k+1)%n)
      s.ix.push(f,g,g+1,f,g+1,f+1)
    }
    if(cap)for(const top of [true,false]){
      const y=top?y1:y0,rad=top?r1:r0,start=s.pos.length/3
      v.set(0,top?1:-1,0)
      for(let k=0;k<n;k++)s.add(ring(rad,y,k,n),v)
      for(let k=2;k<n;k++)s.ix.push(start,start+k-(top?1:0),start+k-(top?0:1))
    }
  }
  hoop(key:string,r:number,y:number,t:number,count=48){
    for(let j=0;j<count;j++)this.beam(key,ring(r,y,j,count),ring(r,y,j+1,count),t,5)
  }
  deck(y0:number,y1:number,r0:number,r1=r0,mullions=60,key='darkglass'){
    this.shell(key,y0,y1,r0,r1,mullions)
    for(let k=0;k<mullions;k++)this.beam('trim',ring(r0+.04,y0,k,mullions),ring(r1+.04,y1,k,mullions),.09,5)
    this.shell('silver',y0-.32,y0,r0+.18)
    this.shell('silver',y1,y1+.34,r1+.18)
  }
  prism(key:string,y0:number,y1:number,x:number,z:number,w:number,d:number,w1=w,d1=d){
    const p=(i:number,top:boolean)=>new Vector3(x+([0,3].includes(i)?-1:1)*(top?w1:w)*.5,top?y1:y0,z+(i>1?-1:1)*(top?d1:d)*.5)
    for(let i=0;i<4;i++)this.quad(key,p(i,false),p((i+1)%4,false),p((i+1)%4,true),p(i,true))
    this.quad(key,p(0,true),p(1,true),p(2,true),p(3,true))
    this.quad(key,p(3,false),p(2,false),p(1,false),p(0,false))
  }
  mast(key:string,y0:number,y1:number,r0:number,r1:number,n:number,steps:number,t:number,phase=0){
    const point=(i:number,j:number)=>ring(r0+(r1-r0)*j/steps,y0+(y1-y0)*j/steps,i,n,phase)
    for(let j=0;j<steps;j++)for(let i=0;i<n;i++){
      const p=point(i,j),q=point(i+1,j),s=point(i,j+1),r=point(i+1,j+1)
      this.beam(key,p,s,t)
      this.beam(key,p,q,t*.7)
      this.beam(key,p,r,t*.52,5)
      this.beam(key,q,s,t*.52,5)
      if(j===steps-1)this.beam(key,s,r,t*.7)
    }
  }
}

