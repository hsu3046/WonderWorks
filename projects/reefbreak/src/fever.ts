// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { clamp, smooth } from './swell.ts'
import type { Ride } from './ride.ts'

// A large outside wave is relative to each reef. Small rolling shoulders
// cannot trigger a boost even when the tidal lift is unusually large.
export const bigWave = [2.7, 4.6, 6.2, 11.8] as const
export const feverDuration = 5
export const holdTime = .7

export function feverState(){
  return {remaining:0, power:0, count:0, charge:0, ready:false,
    peak:null as number|null, used:null as number|null}
}

export function endFever(b:Ride){
  const f=b.fever
  f.remaining=f.power=f.charge=0
  f.ready=false
}

export function updateFever(b:Ride,dt:number){
  const f=b.fever, w=b.wave
  if(b.finished||b.wipe){endFever(b);return}
  if(f.remaining>0){
    f.remaining=Math.max(0,f.remaining-dt)
    if(f.remaining<1e-8)f.remaining=0
    f.power=smooth(0,.38,feverDuration-f.remaining)*smooth(0,.92,f.remaining)
    return
  }
  if(f.peak!==w.peakId){
    f.charge=0
    f.peak=w.peakId
  }
  f.ready=w.peakId!==f.used&&w.set>=.7&&w.height>=bigWave[b.index]
  // Reward sustained trim along the face, not a flyover or a wipeout.
  // Drain progress over a few tenths so a skipped ripple isn't fatal.
  const onFace=b.u>-.04&&b.u<.75&&!b.airtime&&b.wet>.12&&b.risk<.42&&b.speed>=.72*b.spot.pace
  f.charge=clamp(f.charge+dt*(f.ready&&onFace?1:-1.75)/holdTime)
  if(f.charge<1-1e-8)return
  f.count++
  f.used=w.peakId
  f.remaining=feverDuration
  f.charge=0
  f.ready=false
}
