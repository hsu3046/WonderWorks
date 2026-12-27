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
}
