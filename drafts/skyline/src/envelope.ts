// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Mesh,Vector3 as V,type Group} from 'three'
import {Structure,ring} from './structure'

/** Intersect the source triangles with regularly spaced levels. This follows the
 * actual stepped, faceted or scalloped plan instead of wrapping an ideal cylinder. */
export function envelope(id:string,group:Group,s:Structure){
  const shanghai=id==='shanghai'
  if(!shanghai&&id!=='petronas'&&id!=='merdeka')return
  const twin=id==='petronas'
  const a=new V(),b=new V(),c=new V(),p=new V(),q=new V()
  const step=shanghai?1.07:twin?4.22:4.28
  const cap=shanghai?632:twin?404:529
  const segment=(key:string,r:number)=>{
    if(p.distanceToSquared(q)>.032)s.beam(key,p,q,r,twin?4:5)
  }
  const cut=(u:V,v:V,w:V,h:'x'|'y'|'z',k:number)=>{
    const result=[p,q]
    let j=0
    const cross=(u:V,v:V)=>{
      if((u[h]<=k)===(v[h]<=k)||j>=2)return
      result[j++].copy(u).lerp(v,(k-u[h])/(v[h]-u[h]))
    }
    cross(u,v);cross(v,w);cross(w,u)
    return j===2
  }
  for(const mesh of group.children){
    if(!(mesh instanceof Mesh))continue
    const geo=mesh.geometry,attr=geo.attributes.position,index=geo.index
    if(!index)continue
    if(shanghai){
      // The band and upper vent openings are real holes in the outer curtain wall.
      if(mesh.name!=='darkglass'&&mesh.name!=='slate')continue
    }else if(twin&&mesh.name==='jade'||!twin&&mesh.name==='trim')continue
    for(let i=0;i<index.count;i+=3){
      a.fromBufferAttribute(attr,index.getX(i))
      b.fromBufferAttribute(attr,index.getX(i+1))
      c.fromBufferAttribute(attr,index.getX(i+2))
      const ymin=Math.min(a.y,b.y,c.y),ymax=Math.min(cap,Math.max(a.y,b.y,c.y))
      if(ymax-ymin<.9)continue
      for(let y=Math.ceil((ymin-.23)/step)*step+.23;y<ymax;y+=step){
        if(y<4.1||!cut(a,b,c,'y',y))continue
        if(shanghai){
          const screen=mesh.name==='darkglass'
          segment(screen?'pewter':'trim',screen?.092:.061)
          continue
        }
        const mechanical=!twin&&[153,303,424,484].some(h=>Math.abs(y-h)<4)
        segment(mechanical?'steel':twin?'silver':'trim',mechanical?.48:twin?.206:.092)
      }
      if(twin||shanghai)continue
      const dx=Math.max(a.x,b.x,c.x)-Math.min(a.x,b.x,c.x)
      const dz=Math.max(a.z,b.z,c.z)-Math.min(a.z,b.z,c.z)
      const axis=dx>dz?'x':'z'
      const min=Math.min(a[axis],b[axis],c[axis]),max=Math.max(a[axis],b[axis],c[axis])
      for(let k=Math.ceil(min/1.69)*1.69;k<=max;k+=1.69)if(cut(a,b,c,axis,k))segment('steel',.061)
      // The long edges are the creases of the diamond glass facets.
      for(const [u,v] of [[a,b],[b,c],[c,a]]){
        if(u.y<v.y-85&&Math.hypot(u.x-v.x,u.z-v.z)>7)s.beam('pale',u,v,.172,6)
      }
    }
  }
  if(shanghai)return
  if(twin){
    // Twin observation levels and a horizontal handrail at the 41st/42nd floors.
    s.prism('blue',170,177.6,0,-8.72,48,12.3)
    for(const y of [169.6,173.7,177.6])s.prism('silver',y,y+.38,0,-8.72,48.6,12.67)
    for(let k=-14;k<=14;k++)for(const z of [-15,-2.44])s.beam('pewter',new V(k*1.75,170,z),new V(k*1.75,177.9,z),.075)
    for(const side of [-1,1]){
      for(let j=0;j<9;j++){
        const h=369+j*4.73,r=11.9-Math.max(0,h-380)*.284
        for(let k=0;k<40;k++){
          const pos=(i:number)=>ring(r,h,i,40).add(new V(43.8*side,0,-8.7))
          s.beam('silver',pos(k),pos(k+1),.35,5)
        }
      }
      const centerX=43.75*side
      for(let j=0;j<8;j++){
        const at=(r:number,y:number)=>ring(r,y,j,8).add(new V(centerX,0,-8.7))
        s.beam('steel',at(3.15,416),at(.68,445),.25,5,.126)
        s.beam('silver',at(10.81,377.6),at(2.15,414.3),.31,6,.18)
      }
      for(let k=0;k<8;k++){
        const p=(i:number)=>ring(2.34-.044*k,412+1.37*k,i,20).add(new V(centerX,0,-8.7))
        for(let i=0;i<20;i++)s.beam(k%3?'pewter':'gilt',p(i),p(i+1),.16)
      }
    }
    return
  }
  // Vented, tapered spire. Irregular section widths were estimated from elevations.
  const profile=[[509,5.16],[527,4.72],[575,4.27],[598,3.45],[636,2.37],[661,2.09],[678.9,1.94]]
  const spire=(i:number,h:number)=>{
    const j=Math.max(1,profile.findIndex(row=>row[0]>=h))
    const [a,x]=profile[j-1],[b,y]=profile[j]
    const rad=x+(y-x)*(h-a)/(b-a)
    return ring(rad,h,i,8,Math.PI/8).add(new V(-36.78-(h-509)*.0074,0,0))
  }
  for(let j=0;j<39;j++){
    const low=509+(678.9-509)*j/39,high=509+(678.9-509)*(j+1)/39
    for(let i=0;i<8;i++){
      const p=spire(i,low),q=spire(i+1,low),r=spire(i+1,high),t=spire(i,high)
      s.quad('deep',p,q,r,t)
      s.beam('pewter',p,t,.085,5)
      s.beam('steel',p,q,j%7===0?.19:.069,5)
      if(i%2===0)s.beam('silver',p,r,.058,4)
    }
  }
  s.beam('steel',new V(-38.1,678,0),new V(-38.1,680.5,0),.18)
}

