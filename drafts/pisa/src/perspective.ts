// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {MathUtils as M,Matrix4,type PerspectiveCamera} from 'three'

export const slope=(field:number)=>Math.tan(field*Math.PI/360)
export const field=(slope:number)=>2*Math.atan(slope)*180/Math.PI
export const normal=slope(64),widest=slope(72)
export const major=(w:number,h:number)=>Math.max(1,w/h)

// Use the long side of the display as the gate. A wide monitor, a drawer
// and a landscape phone must never pull the observer into an ultra-wide lens.
export function eyeField(w:number,h:number,scale:number,base=normal){
  return field(M.clamp(base*Math.exp(scale),.037,widest)/major(w,h))
}
export function eyeOffset(w:number,h:number,left:number,top:number,bottom:number){
  // Keep the optical centre near the centre of the glass. Moving it all
  // the way past the controls magnifies faces and spheres on the far side.
  return {shift:M.clamp(left/w-.34,0,.07),lift:M.clamp(.5-(bottom+top)*.5/h,-.06,.105)}
}

export function convergence(tilt:number,gate=normal){
  return -.24*M.smoothstep(gate,.08,.48)*Math.sin(2*tilt)
}
const plane=new Matrix4()
export function perspective(lens:PerspectiveCamera,w:number,h:number,tilt:number,
  fov:number,shift:number,lift:number){
  lens.fov=fov
  lens.setViewOffset(w,h,-w*shift,h*lift,w,h)
  // Partial vertical perspective control. Shear the view-space depth
  // plane about the eye, so the vanishing point recedes at oblique angles.
  // x and y stay linear and the centre ray and its local scale stay fixed.
  // Fade at both poles, at the horizon and on a tight telephoto lens.
  plane.elements[6]=convergence(tilt,slope(fov)*major(w,h))
  lens.projectionMatrix.multiply(plane)
  // Sky, frustum, mesh projection, ground taps and picking use one frustum.
  lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
}
