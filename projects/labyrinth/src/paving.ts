// SPDX-License-Identifier: GPL-3.0-only
import { DataTexture, FloatType, LinearFilter, RGBAFormat, Vector4 } from 'three'
import { CELL, ENTRY, HALF, HALL, clamp, leak, type Plan, type Solid } from './maze.ts'
import type { Lamp } from './lights'

// The boundary between two rooms is not a wall. This continuous field lets
// dirt and pooled moisture follow the actual foot of a wall or a broken pot.
export function footing(plan: Plan) {
  const density=20/CELL,w=(plan.size+2)*20,h=(plan.size+3)*20
  const pixels=new Uint8Array(w*h*4)
  const ox=(plan.column+1.5)*CELL,oz=(plan.size+1)*CELL
  function stain(s:Solid) {
    const reach=s.height>2.6?1.41:.915
    const x=(ox+s.x)*density,y=(oz+s.z)*density
    const a=(s.hx+reach)*density,b=(s.hz+reach)*density
    for(let j=Math.max(0,Math.floor(y-b)); j<Math.min(h,y+b);j++) {
      const dy=Math.max(0,Math.abs(j+.5-y)/density-s.hz)
      for(let i=Math.max(0,Math.floor(x-a));i<Math.min(w,x+a);i++) {
        const dx=Math.max(0,Math.abs(i+.5-x)/density-s.hx)
        const d=Math.sqrt(dx*dx+dy*dy)
        const k=(j*w+i)*4
        pixels[k]=Math.max(pixels[k],255*(1-d/reach))
        pixels[k+1]=Math.max(pixels[k+1],255*Math.max(0,1-d/.452)**3)
      }
    }
  }
  for(const s of plan.solids) stain(s)
  // When a store is gone, lift its stain and repaint what stands around it.
  function clear(gone:Solid, solids:Solid[]) {
    const reach=.93, x=(ox+gone.x)*density, y=(oz+gone.z)*density
    const a=(gone.hx+reach)*density, b=(gone.hz+reach)*density
    for(let j=Math.max(0,Math.floor(y-b));j<Math.min(h,y+b);j++)
      for(let i=Math.max(0,Math.floor(x-a));i<Math.min(w,x+a);i++) pixels[(j*w+i)*4]=pixels[(j*w+i)*4+1]=0
    for(const s of solids) if(Math.abs(s.x-gone.x)<s.hx+gone.hx+2.5 && Math.abs(s.z-gone.z)<s.hz+gone.hz+2.5) stain(s)
    texture.needsUpdate=true
  }
  const texture=new DataTexture(pixels,w,h)
  texture.minFilter=texture.magFilter=LinearFilter
  texture.needsUpdate=true
  return {clear,texture,uv:new Vector4(ox,oz,density/w,density/h)}
}

export function encode(l:Lamp) {
  return [l.x,l.y,l.z,Math.sign(l.power)*(l.id+(l.gem?.5:0))+l.power/64]
}

// Test the actual shadow profile against each patch of the continuous floor.
// Adjacent patches use the exact same light at a shared edge, even if the
// nearest four lamps on the far sides of the two rooms differ.
export function floorLighting(plan: Plan,lights:Lamp[],depths:Uint8Array,samples:number,range:number) {
  const tables=plan.rooms.map(r=>{
    const x=r.id===plan.entry?HALL:HALF,z=r.id===plan.entry?ENTRY/2:HALF
    return lights.filter(l=>{
      const dx=r.x-l.x,dz=r.z-l.z
      const sx=clamp(dx,-x,x),sz=clamp(dz,-z,z)
      if((dx-sx)**2+(dz-sz)**2+l.y*l.y>range*range) return false
      if (l.room===r.id) return true
      for(let i=0;i<samples;i+=2) {
        const index=i+l.id*samples
        const d=depths[index*4]*range/255+.48
        const a=(i+.5)*Math.PI*2/samples
        const ix=1/Math.cos(a),iz=1/Math.sin(a)
        const near=Math.max(0,dx*ix-(x+.12)*Math.abs(ix),dz*iz-(z+.12)*Math.abs(iz))
        if (near<Math.min(d,dx*ix+(x+.12)*Math.abs(ix),dz*iz+(z+.12)*Math.abs(iz))) return true
      }
      return false
    })
  })
  const w=Math.max(1,...tables.map(row=>row.length))
  const data=new Float32Array(w*tables.length*4)
  tables.forEach((row,y)=>row.forEach((l,x)=>data.set(encode(l),4*(x+w*y))))
  const texture=new DataTexture(data,w,tables.length,RGBAFormat,FloatType)
  texture.needsUpdate=true
  const wells=new Set(plan.pieces.filter(p=>p.kind==='well').map(p=>p.room))
  const header=(id:number)=> {
    const code=new Float32Array(16)
    code.set([id,tables[id].length])
    if(wells.has(id)) {
      const {x,z,phase,period}=leak(plan.rooms[id],id)
      code.set([x,z,phase,period],4)
    }
    return code
  }
  return {header,texture}
}
