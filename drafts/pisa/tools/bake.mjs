// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Deterministic offline sky visibility. Rasterise the actual geometry from
// directions on a Fibonacci hemisphere and integrate the exposed solid angle.
// No render engine or additional build dependency is needed.
import {deflateSync} from 'node:zlib'
import {writeFileSync,mkdirSync} from 'node:fs'
import {precinct} from '../src/art/surroundings.ts'
import {tower} from '../src/art/tower.ts'
import {district} from '../src/art/city.ts'

function expose(g,extent,centre,res,samples){
  const scale=(res-3)/extent
  const count=g.attributes.position.count
  const pos=g.attributes.position.array,normal=g.attributes.normal.array,tri=g.index.array
  const x=new Float32Array(count),y=new Float32Array(count),z=new Float32Array(count)
  const total=new Float32Array(count),seen=new Float32Array(count),depth=new Float32Array(res*res)
  for(let k=0;k<samples;k++){
    const v=(k+.5)/samples,r=Math.sqrt(1-v*v),angle=k*2.39996323
    const si=Math.sin(angle),co=Math.cos(angle),dx=r*si,dz=r*co
    depth.fill(-1e5)
    for(let i=0;i<count;i++){
      const a=pos[3*i]-centre[0],b=pos[i*3+1]-centre[1],c=pos[i*3+2]-centre[2]
      x[i]=res*.5+(co*a-si*c)*scale
      y[i]=res*.5+(-si*v*a+r*b-co*v*c)*scale
      z[i]=dx*a+v*b+dz*c
    }
    for(let i=0;i<tri.length;i+=3){
      const a=tri[i],b=tri[i+1],c=tri[i+2]
      const ox=x[a],oy=y[a],bz=z[b]-z[a],cz=z[c]-z[a]
      const bx=x[b]-ox,by=y[b]-oy,cx=x[c]-ox,cy=y[c]-oy
      const det=bx*cy-by*cx
      if(Math.abs(det)<1e-6)continue
      const left=Math.max(0,Math.ceil(Math.min(ox,x[b],x[c]))),right=Math.min(res-1,Math.max(ox,x[b],x[c]))
      const low=Math.max(0,Math.ceil(Math.min(oy,y[b],y[c]))),high=Math.min(res-1,Math.max(oy,y[b],y[c]))
      const di=cy/det,dj=-by/det
      for(let row=low;row<=high;row++){
        let u=((left-ox)*cy-(row-oy)*cx)/det,w=((row-oy)*bx-(left-ox)*by)/det
        for(let col=left;col<=right;col++,u+=di,w+=dj){
          if(u<0||w<0||u+w>1)continue
          const at=row*res+col
          depth[at]=Math.max(depth[at],z[a]+u*bz+w*cz)
        }
      }
    }
    for(let i=0;i<count;i++){
      const nx=normal[i*3],ny=normal[i*3+1],nz=normal[i*3+2]
      const dot=nx*dx+ny*v+nz*dz
      const weight=.065+.935*Math.max(0,dot)
      const u=Math.round(x[i]+(co*nx-si*nz)*.78)
      const w=Math.round(y[i]+(-si*v*nx+r*ny-co*v*nz)*.78)
      const hit=depth[res*w+u]-z[i]-(1.15+.67*dot)/scale
      total[i]+=weight
      if(hit<0)seen[i]+=weight
    }
  }
  // A small amount of unoccluded ground bounce reaches downward facing stone.
  return Uint8Array.from(seen,(v,i)=>Math.round(255*Math.min(1,.1+.9*v/total[i])))
}
const entries={district:[district,1622,[0,12,0],3880,54],precinct:[precinct,236,[-101,16,-65],2560,84],tower:[tower,62,[0,27.7,0],2048,96]}
mkdirSync('public/light',{recursive:true})
for(const [key,[get,w,c,res,n]] of Object.entries(entries)){
  if(process.argv.length>2&&!process.argv.includes(key))continue
  console.time(key)
  const data=expose(get(),w,c,res,n)
  const zip=deflateSync(data,{level:9})
  writeFileSync('public/light/'+key+'.bin',zip)
  console.timeEnd(key)
  console.log(data.length,'→',zip.length,'bytes')
}
