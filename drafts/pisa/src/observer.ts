// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {MathUtils as M,Vector3} from 'three'
import {centre,lane} from './placement.ts'
import {convergence,eyeField,eyeOffset,major,normal} from './perspective.ts'
import type {Trial} from './physics'

// Over the south-east lip of the roof, and on the stone walk to the south.
// The second observer has room for the boom and the whole landing strip
// without moving during the drop. Both eyes sit 1.65 m above their surface.
export const eyeLevel=1.65
export const stations={
  top:new Vector3(4.3,55.76+eyeLevel,8.92),
  ground:new Vector3(-1.85,-.016+eyeLevel,37.27)
} as const
type Viewport={width:number,height:number,left:number,top:number,bottom:number}
export function observer(view:keyof typeof stations,trial:Trial,frame:Viewport,
  turn:number,rise:number,scale:number,eye=stations[view]){
  const {width:w,height:h,left,top,bottom}=frame
  const roof=view==='top'
  const {setup,run,time}=trial
  const mid=centre(setup)
  const {shift,lift}=eyeOffset(w,h,left,top,bottom)
  const vertical=normal/major(w,h),horizontal=vertical*w/h
  const origin=Math.atan2(eye.x-mid.x,eye.z-mid.z)
  const margin=Math.min(42,Math.max(16,Math.min(w-left,bottom-top)*.075))
  // Aim into the open part of the screen, keeping a fixed azimuth throughout
  // the fall. Unwrap the bearings across north before comparing lane edges.
  const lanes=run.tracks.map((track,i)=>{
    const at=lane(i,setup.height,setup.bodies)
    const dx=eye.x-at.x,dz=eye.z-at.z
    const a=Math.atan2(dx,dz)-origin
    const bearing=origin+Math.atan2(Math.sin(a),Math.cos(a))
    const radius=Math.asin(Math.min(1,track.body.halfHeight/Math.hypot(dx,dz)))
    return {track,dx,dz,bearing,radius}
  })
  const west=Math.max(...lanes.map(p=>p.bearing+p.radius))
  const east=Math.min(...lanes.map(p=>p.bearing-p.radius))
  const from=west+Math.atan((2*(left+margin)/w-1-2*shift)*horizontal)
  const to=east+Math.atan((1-2*margin/w-2*shift)*horizontal)
  const bias=left/w-2*shift+(roof?-.23:.12)*(1-left/w)
  const desired=(west+east)/2+Math.atan(bias*horizontal)
  const bearing=from<to?M.clamp(desired,from,to):(from+to)/2
  const s=Math.sin(bearing),c=Math.cos(bearing)
  const above=Math.max(.01,(1-2*((top+margin)/h+lift))*vertical)
  const below=Math.max(.01,(2*((bottom-margin)/h+lift)-1)*vertical)
  // Partition once by physical separation at first contact. Steel and
  // wood land together. A feather may still be many storeys above them.
  lanes.sort((a,b)=>a.track.duration-b.track.duration)
  const groups:(typeof lanes)[]=[]
  for(const p of lanes){
    const last=groups.at(-1)
    if(!last||p.track.at(last[0].track.duration).height>5.5)groups.push([p])
    else last.push(p)
  }
  function target(t:number){
    let pitch=0
    let nearest=Infinity,farthest=-Infinity,allLow=-Infinity,allHigh=Infinity
    for(const [index,group] of groups.entries()){
      let low=-Infinity,high=Infinity,preferred=0
      for(const {track,dx,dz} of group){
        const motion=track.motion.at(t)
        const forward=Math.max(.01,s*(dx-motion.x)+c*(dz-motion.z))
        const down=eye.y-motion.height-track.body.halfHeight
        const alpha=Math.atan2(down,forward)
        nearest=Math.min(nearest,alpha)
        farthest=Math.max(farthest,alpha)
        const radius=Math.asin(Math.min(1,track.body.halfHeight/Math.hypot(down,forward)))
        const k=convergence(alpha)
        // Intersect allowed angles of entire silhouettes, including bounces.
        low=Math.max(low,alpha+radius-Math.atan(below/(1-k*below)))
        high=Math.min(high,alpha-radius+Math.atan(above/(1+k*above)))
        preferred+=Math.atan2(eye.y-track.at(t).height-track.body.halfHeight,s*dx+c*dz)
      }
      // Leave some headroom for a rebound. If a high bounce clears the
      // frame, keep the collision surface and the other bodies visible.
      const ideal=preferred/group.length*.76+(roof?.221:-.087)
      const aim=Math.max(low,Math.min(ideal,high))
      allLow=Math.max(allLow,low)
      allHigh=Math.min(allHigh,high)
      if(!index){pitch=aim;continue}
      const previous=groups[index-1].at(-1)!.track.duration
      const gap=group[0].track.duration-previous
      const start=previous+Math.min(1.65,gap*.27)
      const end=previous+Math.min(3.09,gap*.88)
      pitch=M.lerp(pitch,aim,M.smoothstep(t,start,end))
    }
    // Different arrival groups still share a rack and often the same
    // patch of ground. Frame them together while their directions coincide.
    const apart=Math.max(M.smoothstep(farthest-nearest,.16,.4),M.smoothstep(allLow-allHigh,-.11,0))
    return M.lerp(M.clamp(pitch,allLow,allHigh),pitch,apart)
  }
  // A triangular time window damps fast changes and eases into the next
  // gaze. Lead the fall slightly at eye level so its sudden stop cannot
  // drop below the frame. Absolute time keeps scrubbing reversible.
  const step=Math.min(.086,run.first*.025)*Math.min(1,(above+below)/.64)
  const lookAhead=roof?0:.78*step*M.smoothstep(time,run.first-step*8,run.first-step*1.5)
  let pitch=0
  for(let i=-5;i<=5;i++)pitch+=(6-Math.abs(i))*target(Math.max(0,time+lookAhead+i*step))/36
  const r=6,yaw=bearing+turn,tilt=M.clamp(pitch+rise,-1.555,1.555)
  const point=new Vector3().setFromSphericalCoords(-r,Math.PI/2-tilt,yaw).add(eye)
  return {point,r,yaw,tilt,fov:eyeField(w,h,scale),shift,lift}
}
