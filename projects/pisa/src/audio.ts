// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {createSound,type Mixer} from '../runtime/sound'
import {asset} from './skyline/files'
import {soundFrame,takes,type Voice,type SoundFrame} from './acoustics'
import type {Camera} from './camera'
import type {Trial} from './physics'

const sample=(name:string)=>asset('sound/'+name+'.wav')
function scoring(m:Mixer,accent:()=>void){
  const voices=new Map<Voice,ReturnType<Mixer['takes']>>()
  for(const name of Object.keys(takes) as Voice[]){
    voices.set(name,m.takes(...takes[name].map(sample)))
  }
  const air=m.noise({filter:'bandpass',q:.59,hz:490})
  const roll=m.loop(sample('roll'),1.16)
  return (frame:SoundFrame)=>{
    if(frame.accent)accent()
    air.tone(402+650*frame.flow,.073)
    air.pan(frame.flowPan,.09)
    air.level(.076*frame.flow**1.8,frame.flow ? 0.065 : 0.019)
    roll.pan(frame.rollPan,.04)
    roll.speed(frame.rollRate,.046)
    roll.tone(720+frame.roll*13000,.056)
    roll.level(frame.roll,.023)
    for(const {voice,level,speed,pan} of frame.cues){
      if(voice==='floor'){
        // Contact pickup in vacuum. Keep the signal dry, even on a cold start.
        if(!voices.get(voice)!({level,speed,pan,echo:0})){
          m.strike({hz:113,to:52,length:.18,level:level*.38,pan,echo:0})
        }
        continue
      }
      const echo=voice==='stone' ? 0.24 : (voice==='plume'||voice==='rush') ? 0.044 : 0.13
      const played=voices.get(voice)!({level,speed,pan,echo})
      // Quiet resonances add weight on smaller speakers. If a file is
      // still loading, a short synthetic contact stands in for its attack.
      if(!played)m.burst({hz:voice==='plume'?4620:1630,to:540,length:.13,level:.31*level,pan,echo})
      if(voice==='stone'||voice==='iron'){
        const stone=voice==='stone'
        m.strike({hz:stone?112:168,to:stone?54:113,length:stone ? 0.42 : 0.16,level:level*(stone ? 0.19 : 0.09),pan,echo})
      }else if(voice==='rubber'){
        m.strike({hz:159*speed,to:116*speed,length:.16,level:.13*level,pan,echo})
      }
    }
  }
}

export function effects(button:HTMLButtonElement,accent:()=>void,rig:Camera){
  const sound=createSound<SoundFrame>(button,m=>scoring(m,accent),{room:.57,onDemand:true,volume:.78,defaultOn:true})
  const hear=(i:number)=>{
    const {lens,models}=rig,p=models[i].position
    const x=p.x-lens.position.x,y=p.y-lens.position.y,z=p.z-lens.position.z
    const right=lens.matrixWorld.elements
    const distance=Math.hypot(x,y,z)
    // The camera's right vector keeps stereo consistent when walking
    // around the tower. Retain a little presence at the distant belfry.
    const side=(x*right[0]+y*right[1]+z*right[2])/Math.max(.3,distance)
    const gain=.57+.43/(1+(distance/27)**2)
    return {pan:.79*Math.tanh(2*side),gain:rig.subject===i?Math.max(.92,gain):gain}
  }
  return {
    unlock:sound.unlock,
    update(trial:Trial,from:number,live:boolean){
      sound.update(live,()=>soundFrame(trial,from,hear))
    },
  }
}
