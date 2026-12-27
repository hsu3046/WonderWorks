// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Reproducible long straight runs, reversals, analog inputs and aerials.
import {begin,step} from '../src/ride.ts'
import {surface,ceiling} from '../src/swell.ts'
import {inWater} from './collision.mjs'
import {waterline} from '../src/hull.ts'
function sequence(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
export function run(spot,course,seconds=90,seed=0){
  const rng=sequence(114+spot*7+course)
  const b=begin(spot,true,seed)
  let next=0,steer=0,pump=false,tuck=false,air=false
  let worst=0, pose, floor=0, below=0, high=0, sky=0, error, last=0
  const state=()=>[b.time,b.y,b.vy,b.bed,b.hop,b.u,b.yaw,b.wave.bend,b.pitch,b.roll,b.wipe,b.airtime,steer].map(x=>+x.toFixed(3))
  for(let i=0;i<seconds*120;i++){
    if(b.time>=next){
      steer=course===0?-1:course===1?1:course===2?-.71:course===3?-.92:rng()<.68?(rng()<.5?1:-1):rng()*2-1
      next=b.time+.2+2.27*rng()
      pump=rng()<.81;tuck=course<2||rng()<.54
      air=course>3&&rng()<.59
    }
    const old=b.y,oldState=last
    step(b,{steer,pump,tuck,air})
    air=false
    const diff=Math.abs(old-b.y)
    if(Math.abs(b.time-Number(process.env.AT))<.13){
      const line=waterline(b,b.pitch,b.roll)
      console.log([...state(),line.support,line.minimum,b.plunge,b.plungeRate,b.wet,surface(b.wave,b.x),b.bedVelocity].map(v=>+v.toFixed(3)).join(' '))
    }
    if(diff>worst){worst=diff;pose=[oldState,state()]}
    if(!Number.isFinite(b.y+b.x+b.roll+b.vy+b.pitch+b.s))throw Error('Nonfinite')
    if(!b.wipe){
      high=Math.max(high,b.hop)
      const d=surface(b.wave,b.x)-b.y-b.plunge
      if(d>floor){floor=d;error=state()}
      if(d>.05)below++
      if(i%4===0&&inWater(b.spot,{x:b.x,y:b.y+.78,z:-b.s},b.time)){
        if(process.env.TRACE)console.log('lip',spot,course,state().join(' '),'room',+(ceiling(b.wave,b.x,0)-b.y).toFixed(2))
        sky++
      }
    }
    last=state()
  }
  console.log(spot,course,+worst.toFixed(3),+floor.toFixed(3),below,sky,+high.toFixed(2),b.crestCrossings,b.falls,b.aerials)
  if(worst>.15)console.log('jump',pose.map(v=>v.join(' ')).join(' -> '))
  if(below)console.log('under',error.join(' '))
  return {worst,below,sky}
}
if(import.meta.main)for(let i of [3,2,1,0])for(let j=0;j<Number(process.argv[2]||7);j++)run(i,j,+(process.argv[3]||90))
