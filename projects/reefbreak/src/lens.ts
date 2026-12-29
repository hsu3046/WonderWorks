// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import type { Ride } from './ride.ts'
import { ceiling, clamp, mix, sectionAt, smooth, surface, type Section } from './swell.ts'

// For each cross-section between shoulder and camera, project its vertical
// opening back onto the boom. The most restrictive interval wins.
function sightline(b:Ride, eye:T.Vector3, sections:Section[], margin:number) {
  const origin=b.y+.78
  let best=-Infinity, targetX=eye.x, targetY=eye.y
  function project(end:number, pad:number) {
    let low=.18, high=Infinity
    for(let i=1;i<=sections.length;i++){
      const u=i/sections.length, w=sections[i-1]
      const x=mix(b.x,end,u)
      low=Math.max(low,origin+(surface(w,x)+.27*pad-origin)/u)
      high=Math.min(high,origin+(ceiling(w,x,.2*pad)-margin*pad-origin)/u)
      if(high<low&&high-low<=best)return false
    }
    if(high-low>best){
      best=high-low
      targetX=end
      targetY=Math.max(low,Math.min(eye.y,high))
    }
    return high>=low
  }
  // A narrow rolled lip behind an aerial can leave no vertical interval.
  // Ease the padding first, then pivot through the nearest open shoulder.
  // Reuse the same sections for both the damped eye and its destination.
  if(!project(eye.x,1)&&!project(eye.x,.49)){
    const scale=(eye.z+b.s)*.083
    for(const distance of [1,2,3.5,5.5,8]){
      const offset=distance*scale
      if(project(eye.x+offset,.49)||project(eye.x-offset,.49))break
    }
  }
  // During a closeout there may be no ray from the lens to the rider.
  // Let the water obscure the surfer briefly instead of jumping the
  // entire camera over the back of the wave for one frame.
  if(best>=0){
    eye.x=targetX
    eye.y=targetY
  }
}

function clearLens(eye:T.Vector3,w:Section){
  const floor=surface(w,eye.x)+.24
  const roof=ceiling(w,eye.x,.04)-.18
  eye.y=Math.max(floor,Math.min(roof,eye.y))
}

function headroom(b:Ride,eye:T.Vector3,aim:T.Vector3,margin:number) {
  const w=sectionAt(b.spot,-eye.z,b.time)
  // In first person the lens trails the rider by 19.5 cm. A returning
  // tip may pass through that gap even when the lens itself is clear.
  const neck=sectionAt(b.spot,(b.s-eye.z)*.5,b.time)
  const top=Math.min(ceiling(w,eye.x,.06),ceiling(neck,(eye.x+b.x)*.5,.06),
    ceiling(b.wave,b.x,.06))-margin
  const y=Math.max(surface(w,eye.x)+.26,Math.min(eye.y,top))
  aim.y+=y-eye.y
  eye.y=y
}

export function lens(camera: T.PerspectiveCamera) {
  const eye = new T.Vector3(), focus = new T.Vector3(), aim = new T.Vector3()
  const dest = new T.Vector3()
  const sections:Section[]=new Array(20)
  let fresh = true
  function reset(){ fresh = true }
  function frame(b: Ride, view: number, dt: number, opening: boolean, reduced: boolean) {
    const wide = view === 1, pov = view === 2
    const narrow = smooth(1.33,.52,camera.aspect)
    const a = b.time
    const size = b.spot.height
    const surf = b.y - b.hop
    // Stay close enough to share the rider's opening on a high aerial.
    // A long lens arm can otherwise sit in the previous closing section.
    const shorten=wide&&b.index===1?smooth(.45,2.5,b.hop)*smooth(.14,.82,b.wave.shape):0
    // On open shoulders give the reef and the horizon more clearance.
    const open=wide||pov?0:smooth(.55,.07,b.wave.curl)*smooth(1.5,.1,b.hop)
    const boom = (wide ? 6.23-2.49*shorten : 3.74+.49*open) + narrow*.84
    const rail = (wide ? 5.14 : 1.19 - narrow * .84) + (opening ? .06 : 0)
    const drift = reduced ? 0 : .163 * Math.sin(a*.42)
    const peel = b.wave.curl
    const clearance = Math.max(1.19, .762 * b.wave.height - surf)
    const up = wide?mix(3.34,Math.min(clearance,2.97),b.wave.shape):1.42+.61*open
    const shoulder = b.wave.base + .71 * b.wave.height
    let x = b.x + rail + drift - (wide?1.87:1.32)*Math.sin(b.yaw)
    let trailing=0
    if(!pov)for(let i=0;i<sections.length;i++){
      const w=sections[i]=sectionAt(b.spot,b.s-boom*(i+1)/sections.length,b.time)
      // The rider clears a long Sunset barrel before the wide lens does.
      // Stay inside until the last arch on the boom has also opened.
      if(wide&&b.index===1)trailing=Math.max(trailing,
        smooth(.16,.92,w.throw)*smooth(.75,.43,(b.x-w.base)/w.width))
    }
    if(wide){
      // Follow the inside rail in a barrel. When an aerial clears the
      // leading shoulder the breaking water is now behind the jumper.
      // Swing out to the beach side before that curl crosses the boom.
      const emerging=smooth(.05,1.23,b.hop)*smooth(.96,.73,b.wave.shape)*smooth(.46,.05,b.wave.impact)
      const closing=Math.max(trailing,smooth(.42,.87,peel)*smooth(.79,.43,b.u)*(1-emerging))
      x=mix(x,b.x+1.15-.64*b.yaw,closing)
      // As the air pocket narrows, line up on the open side of the
      // rolling lip before the rider reaches the top of the jump.
      const pocket=smooth(.18,.78,b.wave.impact)*smooth(.57,.28,b.u)
      x=mix(x,b.x-1.31,pocket*smooth(.01,.76,b.hop))
    }else x=mix(x,Math.min(x,Math.max(b.x+.1,shoulder)),smooth(.55,.84,peel)*smooth(.64,.44,b.u))
    dest.set(x, Math.max(.42, surf + up + b.hop*(wide?.37:.47)), -b.s+boom)
    const lead = wide?.7:1.25
    aim.set(b.x + lead*.52*b.yaw + .32*open + (opening ? .34 : .24), surf+ .93 + .74*b.hop+.08*open, -b.s-lead)
    if(opening)aim.y-=narrow*.29
    if(pov){
      // Stabilise the horizon independently of board roll and aerial spin.
      const lift=1.13-.31*b.crouch-.23*smooth(0,.8,b.hop)
      dest.set(b.x+.074+b.lean*.062,b.y+lift,-b.s+.195)
      aim.set(b.x+1.78*b.yaw+.09,b.y+lift-.648+b.pitch*.32,-b.s-3.57)
      headroom(b,dest,aim,.18)
    } else sightline(b,dest,sections,.44)
    const zoom = wide ? 48 : pov ? 85 : 57
    // On a large drop the water recedes faster than the board rises.
    // Ease out the zoom so the surfer stays readable above a deep trough.
    const height=b.hop<=2?b.hop:2+1.37*Math.tanh((b.hop-2)/1.37)
    const fov = zoom + (pov?7:17) * narrow + (pov?1.3:4.2)*height + (size>9?4:0) + (reduced?0:clamp((b.speed / b.spot.pace-1)*10, -1,4))
    const oldX=eye.x,oldY=eye.y,follow=!fresh&&dt>0
    if (fresh || dt===0) { eye.copy(dest); focus.copy(aim); fresh=false }
    else {
      eye.lerp(dest,1-Math.exp(-dt*(pov?29:6)))
      focus.lerp(aim,1-Math.exp(-dt*(pov?24:12)))
      eye.z = dest.z
      focus.z = aim.z
    }
    if(pov)headroom(b,eye,focus,.093)
    else {
      sightline(b,eye,sections,.21)
      // A fast lip can briefly pinch off the clear interval just in
      // front of the board. Bound the correction in world metres/sec.
      if(follow){
        const maxStep=dt*(12+.78*b.speed)
        eye.x=clamp(eye.x,oldX-maxStep,oldX+maxStep)
        eye.y=clamp(eye.y,oldY-maxStep,oldY+maxStep)
      }
      clearLens(eye,sections[sections.length-1])
    }
    camera.fov = fov + (opening||reduced?0:(pov?4:7.7)*b.fever.power)
    camera.position.copy(eye)
    camera.lookAt(focus)
    if(!reduced)camera.rotateZ(pov?-b.lean*.098+b.roll*.057:-b.lean*.033)
    camera.updateProjectionMatrix()
  }
  return {reset,frame}
}
