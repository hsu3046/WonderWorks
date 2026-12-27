// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Body,Trial} from './physics.ts'
import type {Contact} from './dynamics.ts'

// One bank for the player, the film and the portable-file validator.
export const takes={
  latch:['latch'],iron:['iron','iron2'],ring:['steel','steel2'],
  oak:['oak','oak2'],grain:['hardwood'],tap:['wood','wood2'],
  rubber:['rubber','rubber2'],felt:['felt','felt2'],plastic:['celluloid','celluloid2'],
  stone:['stone','stone2'],snap:['snap','snap2'],sheet:['sheet','sheet2'],
  plume:['plume','plume2'],rush:['rush'],floor:['floor','floor2'],
} as const
export const files=[...Object.values(takes).flat(),'roll']
export type Voice=keyof typeof takes
export type Cue={voice:Voice,level:number,speed:number,pan:number}
export type Ear={pan:number,gain:number}
export type SoundFrame={
  cues:Cue[],accent:boolean,flow:number,flowPan:number,roll:number,rollPan:number,rollRate:number
}
const unit=(v:number)=>Math.min(1,Math.max(0,v))
const materials:Record<string,readonly[Voice,number]>={
  steel:['iron',.95],wood:['oak',.96],basketball:['rubber',.97],tennis:['felt',1.03],
  ping:['plastic',1.11],marble:['stone',.95],paper:['sheet',.88],feather:['plume',1.51],
}

// m(v_in+v_out) and the kinetic energy lost in THIS contact. A logarithmic
// response keeps both the 2.7 g shell and the 11 t sphere audible. The
// resulting gain is a listening mix, not an estimate of sound pressure.
export function impact(body:Body,hit:Contact){
  const impulse=body.kg*(hit.speed+hit.out)
  const lost=.5*body.kg*Math.max(0,hit.speed**2-hit.out**2)
  const weight=.68*Math.log1p(8*lost)/18+.32*Math.log1p(2*impulse)/14
  const drive=unit(hit.speed/34)
  const level=Math.min(1.07,.14+.91*weight**.76)*Math.min(1,(hit.speed/12)**.48)
  const [voice,pitch]=materials[body.id]
  const soft=body.id==='feather'||body.id==='paper'
  return {lost,impulse,voice,level:soft ? 0.122+level*.38 : level,
    speed:pitch*(.90+.14*drive)}
}

// Sonify a single contact sensor on the paving. This is not airborne
// sound, so neither the listener's position nor the room enters the mix.
// Compress the summed impulse and energy relative to a full marble drop.
function floorPickup(trial:Trial,from:number):Cue|undefined {
  let impulse=0,lost=0,fastest=0
  for(const {body,motion} of trial.run.tracks){
    const hit=motion.contacts.find(c=>from<c.time&&c.time<=trial.time)
    if(!hit||hit.speed<=.36)continue
    const contact=impact(body,hit)
    impulse+=contact.impulse
    lost+=contact.lost
    fastest=Math.max(fastest,hit.speed)
  }
  if(!impulse)return
  const drive=.55*Math.log1p(impulse/12)/Math.log1p(400000/12)
    +.45*Math.log1p(lost/18)/Math.log1p(6200000/18)
  const strength=unit(drive)*Math.sqrt(unit(fastest/14))
  // The smallest contacts are below the virtual pickup's noise floor.
  if(strength<.015)return
  return {voice:'floor',level:.62*strength**.84,speed:1.85-.68*strength,pan:0}
}

// Only report events crossed during forward playback. A stalled or fast
// frame can span several diminishing taps. Keep the strongest per lane.
export function soundFrame(trial:Trial,from:number,hear:(i:number)=>Ear):SoundFrame {
  const time=trial.time
  const frame:SoundFrame={cues:[],accent:false,flow:0,flowPan:0,roll:0,rollPan:0,rollRate:1}
  if(time<=from||from<0)return frame
  if(!trial.setup.air){
    const vibration=floorPickup(trial,from)
    if(vibration)frame.cues.push(vibration)
    return frame
  }
  const {tracks}=trial.run
  if(from===0){
    frame.cues.push({voice:'latch',level:.51,speed:.92,pan:0})
    frame.accent=true
  }
  // Select a single pass for the whole release, before checking the
  // current frame. Different diameters reach the listener at different
  // times, so picking the loudest in each frame would stack the takes.
  let lead=-1,strongest=0,landings=0
  tracks.forEach(({body,impact},i)=>{
    if(body.id==='feather'||body.id==='paper'||impact<=9)return
    const pressure=body.area*impact**2
    if(pressure>strongest){strongest=pressure;lead=i}
  })
  for(let i=0;i<tracks.length;i++){
    const {body,motion,duration,damage,impact:speed}=tracks[i]
    const {pan,gain}=hear(i)
    const emit=(voice:Voice,level:number,rate:number)=>{
      frame.cues.push({voice,level:level*gain,speed:rate,pan})
    }
    const hit=motion.contacts.find(c=>from<c.time&&c.time<=time)
    if(hit&&(hit===motion.contacts[0]||hit.speed>.36)){
      landings++
      const sound=impact(body,hit)
      const {level}=sound
      emit(sound.voice,level,sound.speed)
      if(sound.lost>28)frame.accent=true
      if(body.id==='steel')emit('ring',level*.36,.81+.13*unit(hit.speed/32))
      if(body.id==='wood')emit(hit.speed>5?'grain':'tap',level*.48,hit.speed>5 ? 0.78 : 0.86)
      if(damage&&hit===motion.contacts[0]){
        // The slab breaks exactly once, only where the visible crack opens.
        const size=Math.sqrt(unit(damage.radius/4))
        emit('snap',(.14+.69*size)*level,1.18-.53*size)
      }
    }
    const flexible=body.id==='feather'||body.id==='paper'
    if(time<duration){
      const pose=motion.at(time)
      if(flexible){
        // Once per turn, tied to the simulated vane rather than a timer.
        if(time>1&&duration-time>.7&&trial.speed<=2&&pose.bank>0&&motion.at(from).bank<=0){
          emit('plume',body.id==='feather' ? 0.064 : 0.093,1.62+Math.abs(pose.twist))
        }
      }else{
        const size=Math.min(1.45,Math.sqrt(body.diameter/.24))
        const flow=unit(-pose.vy/38)*size*gain
        if(flow>frame.flow){frame.flow=flow;frame.flowPan=pan}
        // The generated pass reaches its crest ~0.4 s into the sample.
        const rate=(body.id==='marble' ? 0.72 : 1.04)*trial.speed**.24
        const start=duration-.435*trial.speed/rate
        if(i===lead&&from<start&&start<=time)emit('rush',.39*size*unit(speed/32)**1.6,rate)
      }
    }
    // Pure rolling starts after the last contact interval, never at an apex.
    if(!flexible&&time>=motion.contacts[motion.contacts.length-1].release&&time<motion.stop){
      const v=motion.at(time).travelSpeed
      const level=.128*unit(v/.16)*unit((body.kg/.7)**.23)*gain
      if(level>frame.roll){
        frame.roll=level;frame.rollPan=pan
        frame.rollRate=.42+.55*unit(v/.20)+.34*unit(.08/body.diameter)
      }
    }
  }
  // Leave headroom when several objects hit on exactly the same sample,
  // before the master compressor has time to catch the transient.
  if(landings>1){
    const trim=1/Math.sqrt(1+.29*(landings-1))
    for(const cue of frame.cues)if(cue.voice!=='latch'&&cue.voice!=='rush')cue.level*=trim
  }
  return frame
}
