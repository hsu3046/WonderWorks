// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {begin,step,neutral,tick} from '../src/ride.ts'
for (let spot=0;spot<4;spot++) {
  for(const bot of ['idle','hold','casual','slalom','pro']){
    const b=begin(spot,true);let dir=1, tube=0,peak=0,min=1
    while(b.time<60-1e-8) {
      if(b.u>.643)dir=-1
      if(b.u<.225)dir=1
      const i=neutral()
      if(bot==='hold')i.steer=1
      if(bot==='casual'){i.pump=true;i.steer=.46*Math.sin(3*b.time);i.air=b.time%6<tick}
      if(bot==='slalom'||bot==='pro'){
        i.steer=.75*dir
        if(bot==='pro'){i.tuck=b.inside||b.airtime>0;i.pump=!i.tuck;i.air=b.u<.32&&b.launch<-.8&&dir<0}
      }
      step(b,i)
      tube+=b.inside?tick:0;peak=Math.max(peak,b.u);min=Math.min(min,b.u)
    }
    console.log(spot,bot,{falls:b.falls, turns:b.turns, airs:b.aerials, tube:tube.toFixed(1), score:Math.round(b.score), dist:Math.round(b.s), range:min.toFixed(2)+'–'+peak.toFixed(2)})
  }
}
