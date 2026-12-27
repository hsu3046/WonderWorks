// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// +Z is the low, southern side of the campanile. Keep the plumb lines
// beyond the sight line past the cornice on the sixth gallery.
import type {Body,Setup} from './physics.ts'
export const lean=3.97*Math.PI/180
export const beamYaw=Math.atan2(.82,1.428)
// Offset the beam from the plumb lines. At a low gallery the belfry
// observer would otherwise look straight through its timber and saddles.
export const beamOffset=-.42
export const armExtension=1.26,outrigger=.79
export const slab={left:-7.701,right:12.12,back:7.04,front:28.23}
export function lane(i:number,_height:number,bodies?:readonly Body[]){
  // Keep the stone on its own widened end bracket, whatever the order
  // in the picker. It cannot then hide the other releases from the roof.
  const outer=bodies?.findIndex(body=>body.id==='marble')??-1
  if(outer>=0){
    if(i===outer){
      const c=Math.cos(beamYaw),s=Math.sin(beamYaw)
      return {x:6.26+s*armExtension+c*outrigger,z:22.966+c*armExtension-s*outrigger}
    }
    if(i<outer)i++
  }
  // Each station uses the same piece of pavement for all five heights.
  return {x:6.26-.82*i,z:22.966-1.428*i}
}
export function centre({bodies,height}:Setup){
  const points=bodies.map((_,i)=>lane(i,height,bodies))
  const mid=(values:number[])=>(Math.min(...values)+Math.max(...values))/2
  return {x:mid(points.map(p=>p.x)),z:mid(points.map(p=>p.z))}
}
// Intersect the centreline of the boom with the supporting ring. The
// belfry has a smaller radius than the open galleries beneath it.
export function heightAnchor(height:number){
  const {x,z}=lane(0,height)
  const f=height/56.15,d=z-Math.tan(lean)*height-.579*f*(1-f)
  const c=Math.cos(beamYaw),s=Math.sin(beamYaw)
  const radius=height>52?5.55:7.54
  const across=x*c-d*s+beamOffset
  return x*s+d*c-Math.sqrt(radius**2-across**2)
}
