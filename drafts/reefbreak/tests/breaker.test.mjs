// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {breaks,fold,sectionAt,surface} from '../src/swell.ts'
import {gravity,overhang,parcel,release,underBarrel} from '../src/current.ts'
import {landing,whitewater} from '../src/whitewater.ts'

test('A pitching crest has early and late releases within a wave, without frame jumps',()=>{
  for(const coast of breaks.slice(2)){
    let seen=0,late=0,early=0,variation=0,fastest=0
    for(const seed of [0,1,2,7,18]){
      const spot={...coast,seed}
      for(let i=0;i<5000;i++){
        const s=i*.131,t=i*.0111
        const w=sectionAt(spot,s,t)
        if(w.throw<.94)continue
        const a=fold(w,2.45,{}), b=fold(sectionAt(spot,s+.90,t),2.45,{})
        const c=fold(sectionAt(spot,s,t+1/120),2.45,{})
        variation+=Math.abs(a.y-b.y)/w.height
        fastest=Math.max(fastest,Math.hypot(c.x-a.x,c.y-a.y)/w.height)
        if(w.crest.spill>.83)early++
        if(w.crest.spill<.12)late++
        seen++
      }
    }
    assert.ok(seen>4000&&early>.1*seen&&late>.1*seen)
    assert.ok(variation/seen>.05)
    assert.ok(fastest<.03)
  }
})

test('Plunging pockets return inward under gravity, with gaps between impacts',()=>{
  for(const spot of breaks.slice(2)){
    const p=parcel()
    let hits=0,quiet=0,returning=0,hooked=0
    // Whole swaths of the hollow now stay dry. Sample enough waves to
    // retain more than ten thousand actual impact solves per reef.
    for(let i=0;i<80000;i++){
      const w=sectionAt(spot,i*.223,i*.011)
      const hit=landing(spot,w)
      if(w.throw>.94&&!hit.power)quiet++
      if(!w.crest.breakup)assert.equal(hit.power,0)
      if(!hit.power)continue
      release(w,p)
      if(p.vx<0)returning++
      if(overhang(w)-p.x>.118*w.height)hooked++
      const age=hit.time-w.time
      assert.ok(age>0&&age<1.68)
      assert.ok(Math.abs(hit.x-p.x-p.vx*age)<1e-7)
      assert.ok(Math.abs(hit.s-w.s+p.vz*age)<1e-7)
      assert.ok(Math.abs(hit.y-p.y-p.vy*age+.5*gravity*age*age)<1e-7)
      const sea=surface(sectionAt(spot,hit.s,hit.time),hit.x)
      assert.ok(Math.abs(sea-hit.y)<.003)
      hits++
    }
    assert.ok(hits>10000)
    assert.ok(quiet>9000)
    assert.ok(returning>.75*hits)
    assert.ok(hooked>.28*hits)
  }
})

test('A scalloped lip can still reach over a rail while leaving open water clear',()=>{
  const spot=breaks[2],w=sectionAt(spot,9.42,.86)
  const x=overhang(w)+.2,floor=surface(w,x)
  assert.ok(fold(w,2.44,{}).x<x)
  assert.ok(underBarrel(spot,w,x,floor,(x-w.base)/w.width))
  assert.ok(!underBarrel(spot,w,x+2,floor,(x+2-w.base)/w.width))
})

test('Whitewater is anchored in the world across skipped frames, restart and beach change',()=>{
  const a=whitewater(),b=whitewater()
  const sea=breaks[2]
  for(let i=0;i<=120;i++)a.update(sea,i*.186,i/60,1/60)
  b.update(sea,120*.186,2,1/60)
  assert.ok(a.bytes.some(v=>v>128))
  assert.deepEqual(a.bytes,b.bytes)
  assert.deepEqual(a.arriving,b.arriving)
  assert.ok(a.rolling.some(p=>p.time>2)&&a.rolling.some(p=>p.time<2))
  assert.deepEqual(a.rolling,b.rolling)
  a.clear()
  a.update(breaks[0],0,0,.84)
  assert.ok(a.bytes.every(v=>v===0))
  assert.equal(a.arriving.length,0)
  assert.equal(a.rolling.length,0)
  a.update(sea,120*.186,2,1/60)
  assert.deepEqual(a.bytes,b.bytes)
})
