// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3} from 'three'
import {Plaza,Structure,sides,tau} from './kit.ts'

const side=(a:Vector3,b:Vector3,p:Vector3)=>(b.z-a.z)*(p.x-a.x)-(b.x-a.x)*(p.z-a.z)

// Plans are convex and clockwise in XZ. Split off the outside of each
// edge in turn. Only the part still inside every edge is covered.
function subtract(plan:Vector3[],cover:Vector3[]):Vector3[][] {
  const visible:Vector3[][]=[]
  let inside=plan
  for(let i=0;i<cover.length;i++){
    const a=cover[i],b=cover[(i+1)%cover.length]
    const keep:Vector3[]=[],cut:Vector3[]=[]
    let p=inside[inside.length-1],d=side(a,b,p)
    for(const q of inside){
      const e=side(a,b,q)
      if((d<0&&e>0)||(e<0&&d>0)){
        const crossing=p.clone().lerp(q,d/(d-e))
        keep.push(crossing);cut.push(crossing)
      }
      if(e>=0)keep.push(q)
      if(e<=0)cut.push(q)
      p=q;d=e
    }
    if(keep.length<3)return [plan]
    if(cut.length>=3)visible.push(cut)
    inside=keep
  }
  return visible
}

// Parameter interval where a kerb crosses another walk. Terminate the
// vertical face at the next visible surface, never below a second slab.
function overlap(p:Vector3,q:Vector3,cover:Vector3[]){
  let start=0,end=1
  for(let i=0;i<cover.length;i++){
    const a=cover[i],b=cover[(i+1)%cover.length]
    const x=side(a,b,p),y=side(a,b,q)
    if(x<0&&y<0)return
    if(x<0)start=Math.max(start,x/(x-y))
    if(y<0)end=Math.min(end,x/(x-y))
    if(start>=end)return
  }
  return {start,end,y:cover[0].y}
}

// The plaza has several overlapping walks with height differences as
// small as 1 mm. Cut their tops once in metres, before GPU depth testing.
export class Paving {
  private plates:{key:string,plan:Vector3[]}[]=[]
  rect(p:Plaza,w:number,d:number,y:number,key='path'){
    const x=w/2,z=d/2
    this.plates.push({key,plan:[p.p(-x,y,z),p.p(x,y,z),p.p(x,y,-z),p.p(-x,y,-z)]})
  }
  path(p:Plaza,w:number,d:number,y:number,key='path'){
    this.rect(p,w,d,y,key)
    for(const sign of sides)this.rect(p.at(sign*(w*.5-.09),0),.172,d,y+.011,'warm')
  }
  circle(p:Plaza,r:number,y:number,n:number){
    const plan=Array.from({length:n},(_,i)=>p.p(r*Math.sin(tau*i/n),y,r*Math.cos(tau*i/n)))
    this.plates.push({key:'path',plan})
  }
  build(mesh:Structure){
    this.plates.sort((a,b)=>b.plan[0].y-a.plan[0].y)
    const placed:Vector3[][]=[]
    for(const {key,plan} of this.plates){
      let pieces=[plan]
      for(const above of placed){
        pieces=pieces.flatMap(piece=>subtract(piece,above))
        if(!pieces.length)break
      }
      for(const piece of pieces){
        const a=piece[0]
        for(let k=2;k<piece.length;k++){
          const b=piece[k-1],c=piece[k]
          if(side(a,b,c)>1e-8)mesh.triangle(key,a,b,c)
        }
      }
      // Keep the original stone kerbs, never add walls on internal cuts.
      for(let i=0;i<plan.length;i++){
        const a=plan[i],b=plan[(i+1)%plan.length]
        const spans=[]
        for(const plate of this.plates){
          if(plate.plan===plan)continue
          const hit=overlap(a,b,plate.plan)
          if(hit)spans.push(hit)
        }
        const cuts=[0,1,...spans.flatMap(s=>[s.start,s.end])].sort((x,y)=>x-y)
        for(let j=1;j<cuts.length;j++){
          const from=cuts[j-1],to=cuts[j]
          if(to-from<1e-8)continue
          const mid=(from+to)*.5
          const low=spans.find(s=>s.start<=mid&&mid<=s.end)?.y??-.092
          if(low>=a.y)continue
          const left=a.clone().lerp(b,from),right=a.clone().lerp(b,to)
          mesh.quad(key,left.clone().setY(low),right.clone().setY(low),right,left)
        }
      }
      placed.push(plan)
    }
  }
}
