// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Ride } from './ride.ts'
import { clamp } from './swell.ts'
import { moves, spinBy, tapAction } from './tricks.ts'

type Move = keyof typeof moves
function lesson(move:Move,turn=false){
  return {move,turn,name:moves[move][turn?1:0]}
}
// An ordinary straight air takes no extra command. The other nine are
// taught one at a time, with the two-step variations after the basics.
export const course=[
  lesson('flip'),lesson('grab'),lesson('air',true),lesson('extend'),lesson('tail'),
  lesson('flip',true),lesson('grab',true),lesson('extend',true),lesson('tail',true),
]
type Lesson=ReturnType<typeof lesson>
type Action='flip'|'grab'|'turn'|'extend'|'tail'|'wait'|'landed'
export interface Cue {
  action:Action
  name:string
  progress:number
  fraction:number
}

// Check the whole combination before asking for its first key. A turn
// and an extension each have a much earlier deadline than a grab.
function available(b:Ride,goal:Lesson){
  const {move:m,airtime:t}=b
  if(m.landing-t<.36||m.flipAt||m.tailAt)return false
  if(m.superman&&goal.move!=='extend')return false
  if(b.spinSign&&!goal.turn)return false
  const turn=goal.turn&&!b.spinSign
  if(turn&&spinBy(b)-t<.14)return false
  const delay=turn?.20:0
  switch(goal.move){
    case 'air':return turn&&b.crouch<.45
    case 'flip':return Math.min(m.flipBy,m.tailBy)-t>.17+delay
    case 'extend':return m.superman?turn&&m.poseBy>0:b.crouch<.38&&m.poseBy-t>.13+delay
    case 'tail':return m.tailBy-Math.max(t+delay,m.flipBy)>.15
    case 'grab':return (turn||b.crouch<.45)&&m.landing-t>.44+delay
  }
}

export function airCoach(){
  // One session can span several heats or beaches. A restart clears the
  // current flight but keeps completed moves until the page is closed.
  const learned=new Set<string>()
  let cursor=0,flight:Ride['move']|undefined,asked:Lesson|undefined
  let lastAir=0,landed='',stage:Action|undefined,start=0,rate=1,speed=1
  function reset(){
    flight=asked=stage=undefined
    lastAir=0
    landed=''
    rate=speed=1
  }
  function choose(b:Ride){
    for(let i=0;i<course.length;i++){
      const index=(cursor+i)%course.length
      const goal=course[index]
      if(learned.has(goal.name)||!available(b,goal))continue
      cursor=(index+1)%course.length
      return goal
    }
  }
  function read(b:Ride,enabled=true):Cue|undefined{
    rate=1
    if(!enabled||b.wipe||b.finished){reset();return}
    if(!b.airtime){
      if(flight){
        // Only the scored landing is evidence of a completed trick.
        // A different move than the one suggested counts, too.
        if(b.aerials>lastAir&&course.some(g=>g.name===b.event)&&!learned.has(b.event)){
          learned.add(b.event)
          landed=b.event
        }
        flight=asked=stage=undefined
      }
      if(landed&&b.event===landed&&b.eventClock>0)
        return {action:'landed',name:landed,progress:learned.size,fraction:1}
      return
    }
    const {move:m,airtime:t}=b
    if(m!==flight){
      flight=m
      lastAir=b.aerials
      stage=undefined
      landed=''
      asked=choose(b)
    }
    if(!asked)return
    // Turning on the way to a grab or a flip changes its actual name.
    if(b.spinSign&&!asked.turn)asked=lesson(asked.move,true)
    const name=asked.name
    const prompt=(action:Action,end:number):Cue|undefined=>{
      if(action!==stage){stage=action;start=t}
      const span=end-start
      if(end<=t||span<.07){asked=undefined;return}
      // The shorter the available window, the more we slow the live
      // clock. Never stretch the physical arc or the scoring window.
      rate=action==='wait'?.64:clamp(span/1.45,.18,.68)
      return {action,name,progress:learned.size,fraction:clamp((end-t)/span)}
    }
    if(m.flipAt||m.tailAt||(m.superman&&asked.move!=='extend')){
      asked=undefined
      return
    }
    if(asked.turn&&!b.spinSign){
      const by=asked.move==='flip'?m.flipBy:asked.move==='extend'&&!m.superman?m.poseBy:Infinity
      return prompt('turn',Math.min(spinBy(b),by)-.024)
    }
    if(asked.move==='flip')return prompt('flip',Math.min(m.flipBy,m.tailBy)-.024)
    if(asked.move==='extend'&&!m.superman)return prompt('extend',m.poseBy-.024)
    if(asked.move==='grab'&&b.crouch<.45)return prompt('grab',m.landing-.2)
    if(asked.move==='tail'){
      if(tapAction(b)==='flip')return prompt('wait',m.flipBy)
      if(tapAction(b)==='tail')return prompt('tail',m.tailBy-.024)
    }
    asked=undefined
  }
  function pace(dt:number){
    // Enter immediately so a short command is readable even on a slow
    // device. Ease back to full speed as soon as the command is taken.
    speed=rate<speed?rate:speed+(rate-speed)*(1-Math.exp(-16*dt))
    if(Math.abs(speed-rate)<.005)speed=rate
    return speed
  }
  return {read,pace,reset,learned:learned as ReadonlySet<string>}
}
