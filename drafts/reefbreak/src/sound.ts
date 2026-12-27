// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { asset } from './assets.ts'
import type { Mixer, Part, Score } from '../runtime/sound.ts'
import { clamp, smooth } from './swell.ts'
import type { Ride } from './ride.ts'
import type { Whitewater } from './whitewater.ts'

export interface Mix { music:number; effects:number }
export const defaultMix:Readonly<Mix>={music:.72,effects:.9}

// A 64-bar loop at 128 bpm. There is a quarter second of the same
// performance on either side so AAC priming never enters the loop.
const song:Part={from:.25,loop:[.25,120.25]}
const clip=(name:string)=>asset('sounds/'+name+'.m4a')

// Listen where the wave actually struck. A distant patch of collapsing
// foam moves into earshot, passes the rider, then rumbles away behind.
export function hear(b:Ride,wash:Whitewater,mix:Mix=defaultMix){
  let power=0,bearing=0
  for(const hit of wash.rolling){
    const age=b.time-hit.time
    if(age<-.11||age>.43)continue
    const x=hit.x-b.x,s=hit.s-b.s
    const energy=hit.power*smooth(-.11,.015,age)*smooth(.43,.046,age)/(1+.085*(x*x+s*s))
    power+=energy
    bearing+=energy*clamp((x-.22*s)/3.4,-1,1)
  }
  return {
    time:b.time,spot:b.index,turn:b.turn,speed:b.speed,size:b.wave.height,water:b.wet,launch:b.airtime>0,
    fever:b.fever.power, boosts:b.fever.count, flip:b.move.flipAt>0,
    lip:b.wave.curl,inside:b.inside,fall:b.falls,wipe:b.wipe,land:b.landings,splash:b.splash,pump:b.pump,
    contact:b.caught,plunge:b.plunge,rail:b.star-b.port,crest:b.wave.white,overhead:b.wave.throw,
    impact:1-Math.exp(-.036*power),side:bearing/(power+.001),music:mix.music,effects:mix.effects,
  }
}
export type SoundState=ReturnType<typeof hear>
export function compose(mixer:Mixer):Score<SoundState> {
  const theme=mixer.track(clip('aloha'))
  const surf=mixer.loop(clip('breaker'),21)
  const froth=mixer.loop(clip('swash'),15)
  const reef=mixer.loop(clip('reef'),19)
  const skimming=mixer.loop(clip('rail'),10)
  const tube=mixer.loop(clip('hollow'),13)
  const bubbles=mixer.loop(clip('below'),6.5)
  const landing=mixer.takes(clip('impact'))
  const cuts=mixer.takes(clip('cut-1'),clip('cut-2'),clip('cut-3'))
  const lift=mixer.takes(clip('air'))
  const dive=mixer.takes(clip('dive'))
  const rise=mixer.takes(clip('rise'))
  const small=mixer.takes(clip('lip'))
  const medium=mixer.takes(clip('break'))
  const big=mixer.takes(clip('closeout'))
  const wind=mixer.noise({hz:610,filter:'lowpass',q:.26})
  const rail=mixer.noise({hz:2900,filter:'bandpass',q:.55})
  const roar=mixer.noise({hz:140,filter:'lowpass',q:.79})
  theme.play(song)
  surf.pan(-.3)
  reef.pan(.22)
  let nextCut=0,nextBreak=0,crestReady=true
  return (now,last)=>{
    const fx=now.effects, velocity=clamp(now.speed/18), height=clamp(now.size/12), spray=Math.abs(now.turn)
    const inWater=now.wipe>0&&now.contact
    const sub=inWater?smooth(1.54,1.2,now.wipe)*smooth(.24,.62,now.wipe):0
    const air=1-.83*sub
    const wet=now.wipe>0?0:now.water
    const tilt=clamp(-.48*now.turn+.33*now.rail,-.78,.78)
    const hollow=(now.inside?.81:.091)*now.overhead
    const pulse=now.impact
    const splash=clamp(now.splash+.77*now.plunge)
    const drop=fx*clamp(.22*pulse+.17*hollow+.24*splash+.49*sub)
    theme.level(now.music*.81*(1-drop),drop>.26?.087:.29)
    theme.tone(17300-12800*sub-4400*hollow,.097)
    mixer.muffle(18200-15900*sub)
    reef.level(fx*air*(.235+.12*height),.47)
    reef.tone(6700-2600*hollow)
    surf.level(fx*air*(.114+.108*height+.16*now.lip+.13*pulse))
    surf.tone(3600+7610*now.lip)
    surf.speed(1.09-height*.18)
    froth.level(fx*air*(.062+wet*(.092+.16*velocity+.114*spray)+.18*splash),.055)
    froth.speed(.91+velocity*.24)
    froth.pan(tilt,.091)
    skimming.level(fx*wet*(.057+.234*velocity+.13*spray+.046*now.pump),.042)
    skimming.speed(.86+velocity*.46+.042*now.pump,.084)
    skimming.tone(4700+6400*velocity)
    skimming.pan(tilt,.06)
    tube.level(fx*air*(.65*hollow+.25*pulse),.164)
    tube.tone(1840+2560*pulse+1760*hollow)
    tube.speed(1.065-.21*height,.38)
    tube.pan(.32*now.side+.137*now.overhead)
    bubbles.level(fx*(.88*sub+.21*splash),.041)
    bubbles.tone(7300)
    wind.level(fx*air*(.034+.118*velocity+(now.launch?.17:0)+.128*now.fever))
    wind.tone(670+1260*velocity+197*Math.sin(now.time*3.7)+1020*now.fever)
    rail.level(fx*wet*(.033+.078*spray+(skimming.ready?0:.18)+.038*now.pump),.048)
    rail.pan(tilt,.06)
    rail.tone(1440+2085*velocity)
    roar.level(fx*(.064+.096*now.lip+(surf.ready?0:.24)+.132*sub+.104*pulse))
    roar.tone(87+62*now.lip+26*height)
    // Restarting and moving to another beach must not replay one-shots.
    if(now===last||now.time<last.time||now.spot!==last.spot){
      nextBreak=nextCut=now.time
      crestReady=true
      return
    }
    if(fx===0)return
    if(now.boosts>last.boosts){
      // Low pressure hit followed by the spray tearing past both ears.
      mixer.burst({level:fx*.59,length:.94,hz:237,to:71,filter:'lowpass',attack:.035})
      for(const side of [-1,1])mixer.burst({level:fx*.39,length:.81,hz:520,to:4120,
        filter:'bandpass',pan:.77*side,attack:.17,delay:side>0?.1:0})
    }
    if(now.flip&&!last.flip)mixer.burst({level:fx*.32,length:.63,hz:1590,to:228,attack:.14})
    // Spilling point breaks get a softer swash. At a reef the delayed
    // arrival of many small parcels produces one spatially coherent crash.
    const breaker=now.spot===0?.47*now.crest:pulse
    if(breaker<.127)crestReady=true
    if(crestReady&&breaker>.236&&now.time>=nextBreak&&!now.wipe){
      const sound=now.size>7?big:now.size>3.5?medium:small
      sound({level:fx*(.285+.28*height+.14*breaker),pan:now.spot===0?-.27:now.side*.73,speed:1.142-.188*height})
      nextBreak=now.time+1.52+height*1.43
      crestReady=false
    }
    if(spray>.46&&Math.abs(last.turn)<=.46&&wet>.56&&now.time>=nextCut){
      cuts({level:fx*(.19+.176*velocity),speed:1.09+.19*velocity,pan:tilt})
      nextCut=now.time+.49
    }
    if(now.launch&&!last.launch){
      lift({level:fx*.49,pan:tilt,speed:1.12})
      mixer.burst({level:fx*.25,length:.38,hz:2760,to:610,filter:'bandpass',pan:now.turn*.32})
    }
    if(now.land>last.land||now.fall>last.fall){
      const fall=now.fall>last.fall
      landing({level:fx*(fall?.76:.48+.15*splash),speed:fall?.91:1.16,pan:tilt*.63})
      mixer.burst({level:fx*(.26+.32*splash),length:fall?.92:.58,hz:274,to:81,filter:'lowpass'})
      mixer.burst({level:fx*.235,length:.66,hz:3140,to:1590,filter:'bandpass',attack:.014})
    }
    if(inWater&&(!last.contact||last.wipe===0))dive({level:fx*.76,speed:1.04,pan:tilt*.44})
    if(last.wipe>.51&&now.wipe<=.51&&last.contact)rise({level:fx*.71,speed:1.18})
  }
}
