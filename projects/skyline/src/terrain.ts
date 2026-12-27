// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Box3,BufferAttribute,OrthographicCamera,type Camera,type Frustum,type PlaneGeometry} from 'three'

export const nx=460,nz=480
const columns=10,rows=16,dx=nx/columns,dz=nz/rows
const batch=dx*dz*6

// A single height field and vertex stream. Sort the original indices once by
// tile, keeping identical diagonals and shared normals across tile edges.
export class Terrain {
  private bounds:Box3[]=[]
  constructor(private g:PlaneGeometry){
    const p=g.attributes.position,src=g.index!.array
    const out=new Uint32Array(src.length)
    let head=0
    for(let iz=0;iz<nz;iz+=dz)for(let ix=0;ix<nx;ix+=dx){
      const box=new Box3(),lo=iz*(nx+1)+ix,hi=(iz+dz)*(nx+1)+ix+dx
      // An orbit near the horizon may flatten the front dunes towards y = 0.
      box.min.set(p.getX(lo),0,p.getZ(lo))
      box.max.set(p.getX(hi),0,p.getZ(hi))
      for(let j=iz;j<=iz+dz;j++){
        const offset=j*(nx+1)+ix
        for(let i=offset;i<=offset+dx;i++){
          const y=p.getY(i)
          if(y<box.min.y)box.min.y=y
          if(y>box.max.y)box.max.y=y
        }
        if(j===iz+dz)break
        const start=(j*nx+ix)*6
        out.set(src.subarray(start,start+dx*6),head)
        head+=dx*6
      }
      this.bounds.push(box)
    }
    g.setIndex(new BufferAttribute(out,1))
    g.deleteAttribute('uv')
    this.restore()
  }
  // Merge consecutive tiles into runs. This avoids 160 meshes or a per-frame
  // index upload. Comparison mode has a non-linear ground projection.
  project(camera:Camera,frustum:Frustum){
    if(camera instanceof OrthographicCamera)return
    const g=this.g
    g.clearGroups()
    let start=-1
    for(let i=0;i<=this.bounds.length;i++){
      if(i<this.bounds.length&&frustum.intersectsBox(this.bounds[i])){
        if(start===-1)start=i
      }else if(start!==-1){
        g.addGroup(start*batch,(i-start)*batch,0)
        start=-1
      }
    }
  }
  restore(){
    this.g.clearGroups()
    this.g.addGroup(0,this.g.index!.count,0)
  }
}
