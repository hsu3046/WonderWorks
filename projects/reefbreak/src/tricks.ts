// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { gravity } from './current.ts'
import { ceiling, clamp, mix, sectionAt, smooth, surface, tau } from './swell.ts'
import type { Ride } from './ride.ts'

export function airMove(){
  return {superman:false, stretch:0, tailAt:0, reach:0, flipAt:0, turnTime:0, flip:0, peakPose:0,
    landing:0, flipFrom:0, flipEnd:0, flipBy:0, tailBy:0, poseBy:0}
}

// The fin has no authority in the air. Predict the unpowered arc once,
// on takeoff. A lesson, the touch button and the actual command all use
// the same deadlines, including an advancing ceiling over the landing.
export function planAir(b:Ride,dt:number){
  const m=b.move
  let s=b.s,closed=false,lastReach=0
  const heading=Math.asin(clamp(b.airX/b.speed,-.92,.92))
  for(let i=1;i<=3/dt;i++){
    const t=i*dt
    s+=b.speed*Math.cos(mix(heading,b.yaw,Math.exp(-5.4*t)))*dt
    if(i%3!==0)continue
    const w=sectionAt(b.spot,s,b.time+t)
    const x=b.x+b.airX*t,y=b.y+t*(b.vy-gravity*(t+dt)*.5)
    const gap=y-surface(w,x),at=b.airtime+t
    m.landing=at
    if(gap<.035&&t>.075)break
    if(gap>.4)lastReach=at
    if(closed)continue
    if(gap<.66){
      closed=!!m.flipFrom||b.vy<=gravity*t
    }else if(ceiling(w,x,.48)<y+1.82)closed=true
    else {
      if(!m.flipFrom)m.flipFrom=at
      m.flipEnd=at
    }
  }
  // The sweep must still have 0.39 s of clearance after the next
  // sample. Round up to whole samples, including the first one.
  const interval=3*dt
  const turn=Math.ceil(.39/interval)*interval
  if(m.flipFrom&&m.flipEnd-m.flipFrom>=turn-1e-8)
    m.flipBy=Math.min(b.airtime+b.vy/gravity,m.flipEnd-turn-interval)
  m.tailBy=Math.min(m.landing-.23,lastReach-.12)
  // Leave enough of the ascent for a turn followed by an extension.
  // The hands must still be able to reach the board before touchdown.
  m.poseBy=Math.min(.46,b.flight*.43,m.landing-.31,lastReach-.18)
}

export const spinBy=(b:Ride)=>Math.min(.31,b.flight*.31)
export function tapAction(b:Ride){
  const m=b.move
  if(!b.airtime||m.flipAt||m.tailAt||m.superman||b.airtime>=m.tailBy)return ''
  return b.airtime<m.flipBy&&b.vy>0?'flip':'tail'
}

export function updateMove(b:Ride,pressed:boolean,left:number,extend:boolean){
  const m=b.move
  if(pressed&&left>.2){
    const tap=tapAction(b)
    if(tap==='flip'){
      m.flipAt=Math.max(b.airtime,m.flipFrom-.11)
      m.turnTime=clamp(m.flipEnd+.09-m.flipAt,.53,1.02)
    }else if(tap==='tail')m.tailAt=b.airtime
  }else if(extend&&!m.tailAt&&!m.flipAt&&b.airtime<m.poseBy)m.superman=true
  const clear=smooth(.045,.54,b.hop)*smooth(.04,.26,left)
  if(m.flipAt){
    m.flip=tau*smooth(0,m.turnTime,b.airtime-m.flipAt)
  }else if(m.superman){
    m.stretch=clear*smooth(.054,.36,b.airtime)
  }else if(m.tailAt){
    m.reach=clear*smooth(0,.15,b.airtime-m.tailAt)
  }
  m.peakPose=Math.max(m.peakPose,m.stretch,m.reach)
}

export const moves={
  air:['프런트 에어','에어 360°'],
  flip:['백플립','로데오 플립'],
  grab:['인디 그랩','360° 그랩'],
  extend:['슈퍼맨','슈퍼맨 360°'],
  tail:['테일 그랩','360° 테일 그랩'],
} as const

export function aerial(b:Ride,grab:boolean,landed=false){
  const m=b.move, spin=b.spinSign!==0
  const i=spin?1:0
  if(m.flipAt&&(!landed||m.flip>=tau*.97))return {name:moves.flip[i],points:spin?520:355}
  if(m.peakPose>=.52||!landed){
    if(m.superman)return {name:moves.extend[i],points:spin?425:288}
    if(m.tailAt)return {name:moves.tail[i],points:spin?335:214}
  }
  return {name:moves[grab?'grab':'air'][i],
    points:(spin?205:114)+(grab?67:0)}
}
