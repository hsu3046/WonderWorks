// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {MathUtils as M, Vector3,type Object3D} from 'three'
import type {Trial} from './physics.ts'
import {lane} from './placement.ts'
import {major,widest} from './perspective.ts'

export type Shot={point:Vector3,r:number,yaw:number,tilt:number,fov:number,shift:number,lift:number}
type Window={left:number,top:number,bottom:number}
export function aimed(eye:Vector3,yaw:number,tilt:number,fov:number,frame:Window,w:number,h:number):Shot{
  const r=6
  return {r,point:new Vector3().setFromSphericalCoords(-r,Math.PI/2-tilt,yaw).add(eye),
    yaw,tilt,fov,shift:frame.left*.5/w,lift:.5-(frame.bottom+frame.top)*.5/h}
}

// Keep the original eye and change only the orientation and angular field.
// Turning before narrowing the lens keeps the quill in view during acquisition.
export function telephoto(base:Shot,frame:Window,w:number,h:number,trial:Trial,
  index:number,amount:number,zoom:number,actual?:Object3D):Shot{
  const eye=new Vector3().setFromSphericalCoords(base.r,Math.PI/2-base.tilt,base.yaw).add(base.point)
  const {body,motion}=trial.run.tracks[index]
  const origin=lane(index,trial.setup.height,trial.setup.bodies),p=motion.at(trial.time)
  const centre=actual?.position??new Vector3(origin.x+p.x,p.height+body.halfHeight,origin.z+p.z)
  const direction=eye.clone().sub(centre)
  if(body.id==='feather'&&trial.setup.air){
    // Let some of the real side-to-side glide cross the image. Use the
    // same pose on reverse seeks and centre precisely for impact or a
    // very tight zoom, without modifying the world-space trajectory.
    const glide=.17*M.smoothstep(p.height,.02,1.45)*M.smoothstep(zoom,-.73,-.04)
      *M.smoothstep(direction.length(),.32,1.7)
    direction.x+=p.x*glide;direction.z+=p.z*glide
  }
  const horizontal=Math.hypot(direction.x,direction.z)
  const bearing=horizontal<.0001?base.yaw:Math.atan2(direction.x,direction.z)
  const delta=bearing-base.yaw
  const turn=1-(1-amount)**4
  const yaw=base.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*turn
  const tilt=M.lerp(base.tilt,Math.atan2(direction.y,Math.max(.00001,horizontal)),turn)
  const space=Math.max(1,Math.min(w-frame.left,frame.bottom-frame.top))
  const coverage=body.id==='feather'?.39:.28
  const range=Math.max(.05,direction.length())
  // The shaft can briefly point towards the eye. Compensate for part
  // of the foreshortening, retaining the visible change in silhouette.
  let span=body.diameter
  if(body.id==='feather'&&actual){
    const axis=new Vector3(0,0,1).applyQuaternion(actual.quaternion)
    const dot=axis.dot(direction)/range
    span*=1-.39*dot*dot
  }
  const aperture=M.clamp(h*span/(2*space*coverage*range)*Math.exp(zoom),.00018,widest/major(w,h))
  const wide=Math.tan(base.fov*Math.PI/360)
  const fov=2*Math.atan(Math.exp(M.lerp(Math.log(wide),Math.log(aperture),amount)))*180/Math.PI
  const shot=aimed(eye,yaw,tilt,fov,frame,w,h)
  shot.shift=M.lerp(base.shift,shot.shift,amount)
  shot.lift=M.lerp(base.lift,shot.lift,amount)
  return shot
}

// The last part of a feather fall can be 12+ seconds of subpixel motion.
// Wait for other bodies (including their rebounds) to *stop*. A person
// steering the view always has priority over the automatic lens.
export function lastFeather(trial:Trial){
  if(!trial.setup.air)return null
  const tracks=trial.run.tracks
  const index=tracks.findIndex(t=>t.body.id==='feather')
  if(index<0)return null
  const last=Math.max(.65,...tracks.map((t,i)=>i===index?0:Math.max(t.motion.stop,t.duration+(t.damage?.lifetime??0))))
  const left=tracks[index].duration-last
  if(left<2.1||trial.time<=last+.25)return null
  const amount=M.smoothstep(trial.time,last+.25,last+Math.min(2.6,left*.63))
  return {index,amount}
}
