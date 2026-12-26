// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Mesh,Vector3 as V,type Group} from 'three'
import {Structure,tau} from './structure'

// White lacquered fins are attached to sections of the source curtain wall.
// Exact fin pitch, projection and cross section are visual estimates. Intersect
// each vertical radial plane with the actual skin, retaining its tapered corners.
export function lacquer(shell:Group,s:Structure,bearing:number){
  const a=new V(),b=new V(),c=new V(),points=[new V(),new V(),new V()]
  const dir=new V(),tan=new V(),l=new V(),r=new V()
  const n=132
  for(const mesh of shell.children){
    if(!(mesh instanceof Mesh)||mesh.name!=='pearl')continue
    const g=mesh.geometry,pos=g.attributes.position,ix=g.index
    if(!ix)continue
    for(let i=0;i<n;i++){
      const theta=tau*i/n-bearing
      dir.set(Math.sin(theta),0,Math.cos(theta))
      tan.set(dir.z,0,-dir.x)
      const major=i%3===0
      const radius=major?.097:.054
      let found=0
      const intersect=(u:V,v:V,d:number,e:number)=>{
        if((d>0)===(e>0))return
        points[found++].copy(u).lerp(v,d/(d-e))
      }
      for(let k=0;k<ix.count;k+=3){
        a.fromBufferAttribute(pos,ix.getX(k))
        if(a.dot(dir)<-3.5)continue
        b.fromBufferAttribute(pos,ix.getX(k+1))
        c.fromBufferAttribute(pos,ix.getX(k+2))
        const da=a.dot(tan),db=b.dot(tan),dc=c.dot(tan)
        if((da>0)===(db>0)&&(da>0)===(dc>0))continue
        found=0
        intersect(a,b,da,db);intersect(b,c,db,dc);intersect(c,a,dc,da)
        if(found!==2)continue
        let [u,v]=points
        if(u.y>v.y)[u,v]=[v,u]
        if(v.y<22.6||u.y>499.9||v.y-u.y<.017||u.dot(dir)<7.2)continue
        if(u.y<22.6)u.lerp(v,(22.6-u.y)/(v.y-u.y))
        if(v.y>499.9)v.lerp(u,(v.y-499.9)/(v.y-u.y))
        const reach=major?.326:.155
        l.copy(u).addScaledVector(dir,reach*(1-u.y*.00091))
        r.copy(v).addScaledVector(dir,reach*(1-v.y*.00091))
        // The thin web and the radiused exposed nose pick up different highlights.
        s.quad('trim',u,v,r,l)
        s.beam(major?'porcelain':'silver',l,r,radius*(1-u.y*.0007),5,radius*(1-v.y*.0007))
      }
    }
  }
}
