// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {clamp,fold,peakOffset,sectionAt,smooth,surface,type Break,type Section} from './swell.ts'
import {flurry} from './breaker.ts'
import {railWidth,widthAt} from './hull.ts'

export const gravity=9.81
export function parcel() {
  return {x:0,y:0,edge:0,sheet:0,vx:0,vy:0,vz:0,life:0,flight:0,mass:0,air:0}
}

// A release can be reconstructed at a fixed place and time even if the
// frame that launched it was skipped or the camera was looking elsewhere.
export function release(w:Section,p:ReturnType<typeof parcel>) {
  fold(w,2.5,p)
  const {vent,tip,surge,drop,angle,breakup}=w.crest
  const filament=flurry(3.28*w.s-2.19*w.time,4.06*w.time)
  const pull=clamp(.49+.42*tip+.44*filament+.27*surge)
  const initial=Math.sqrt(2*gravity*w.height*drop)
  // Ejection follows the tangent of the pitching nose. Only a closing
  // pocket entrains enough water to produce impact foam below the curl.
  const power=smooth(.26,.91,w.throw)*breakup*(.42+.58*w.white)
  p.vx=(.036+.553*Math.cos(angle)+.049*pull)*Math.sqrt(gravity*w.height)
  p.vy=-Math.max(.52,(.32+.443*Math.sin(angle))*initial+.43*tip+.24*filament)
  p.vz=-.93-.71*surge+.53*filament
  p.mass=power*(.8+.24*pull-.087*vent)
  p.air=vent*.57+.43*pull
  const height=Math.max(0,p.y-surface(w,p.x))
  p.flight=(Math.sqrt(p.vy*p.vy+2*gravity*height)+p.vy)/gravity
  p.life=Math.max(.037,p.flight*(.79+.25*pull))
  return p
}

// When the nose hooks inward, the farthest point over the rider moves
// from the tip to the shoulder of the arch. Spray alone never scores.
export function overhang(w:Section){
  const {reach,angle,rim}=w.crest
  return w.base+(w.bend-peakOffset)*w.width+
    (reach*Math.sin(Math.min(Math.PI*.5,angle))+.5*rim)*w.height
}
export function underBarrel(spot:Break,w:Section,x:number,floor:number,u:number) {
  if(w.curl<=.64||u<=.08||w.height*.86-floor<=1.15)return false
  const lip=overhang(w)
  if(x-railWidth<lip)return true
  if(x>lip+.84||w.throw<.32)return false
  // Across a short scallop the centre can be open while the inside rail
  // at either foot remains directly below the current arch.
  for(const z of [-.45,.58]){
    const step=sectionAt(spot,w.s-z,w.time)
    if(overhang(step)>x-widthAt(z)&&step.height*.81>floor+1.08)return true
  }
  return false
}
