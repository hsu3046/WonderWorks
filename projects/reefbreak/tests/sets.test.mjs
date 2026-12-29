// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {train} from '../src/sets.ts'
import {breaks,sectionAt} from '../src/swell.ts'
import {begin,step} from '../src/ride.ts'
import {run} from '../tools/barrel-runs.mjs'

const ratio=values=>Math.max(...values)/Math.min(...values)

test('Sunset covers the rider with a real arch early, reopens, and offers later tubes at Fever speed',()=>{
  for(const seed of [0,7,13,66,86567,86302009,2232237635,4294967295]){
    const stats=run(seed)
    const details=JSON.stringify(stats)
    assert.ok(stats.first!==null&&stats.first<3,details)
    assert.ok(stats.height>6&&stats.thrown>.95&&stats.roof>3,details)
    assert.ok(stats.peaks>=2&&stats.longest>1.1&&stats.spits>0,details)
    assert.ok(stats.sky>24&&stats.fever>=2,details)
    assert.equal(stats.falls,0,details)
  }
})

test('Sunset and Pipeline have independent wave profiles even on the same tide',()=>{
  for(const seed of [0,7,4301,4294967295]){
    const wave=train(seed,.041,true)
    assert.notDeepEqual(train(seed,.041),wave)
    assert.deepEqual(train(seed,.041,true),wave)
  }
})

test('Joining two wave groups cannot leave a long gap between Sunset barrels',()=>{
  for(const seed of [0,13,35,86567,1331338725,1718615642,4294967295]){
    let previous=false,ramps=0
    for(let i=-32;i<128;i++){
      const packet=train(seed,i,true),open=packet.breadth<.6
      assert.ok(!open||!previous)
      if(!i)assert.ok(!open)
      if(open)ramps++
      previous=open
    }
    assert.ok(ramps>=25)
  }
})

test('Different tides change height, spacing and profile at the same beach',()=>{
  for(const coast of breaks){
    const heights=[],widths=[],periods=[],openings=[]
    let rolls=0,hollows=0
    for(let seed=0;seed<24;seed++){
      const spot={...coast,seed}
      openings.push(sectionAt(spot,0,0).height)
      // Sample a fixed track at nominal pace, independent of board trim.
      let waiting=true,previous
      for(let i=0;i<500;i++){
        const t=i*.12,w=sectionAt(spot,spot.pace*t,t)
        if(w.set<.25)waiting=true
        if(!waiting||w.set<=.983)continue
        waiting=false
        if(previous!==undefined)periods.push(t-previous)
        previous=t
        heights.push(w.height)
        widths.push(w.width)
        if(w.throw<.05)rolls++
        if(w.throw>.9)hollows++
      }
    }
    assert.ok(heights.length>90&&ratio(openings)>1.85&&ratio(heights)>2.5)
    assert.ok(ratio(widths)>1.8&&ratio(periods)>1.55)
    assert.ok(rolls>15)
    if(coast.name!=='Waikīkī')assert.ok(hollows>50)
    else assert.equal(hollows,0)
  }
})

test('Overlapping secondary peaks and reversed peeling stay smooth across uneven intervals',()=>{
  let twin=0,left=0,right=0,resets=0
  for(const seed of [1,86567,1817030522,4294967295]){
    let last=train(seed,-12)
    for(let i=-11999;i<=20000;i++){
      const packet=train(seed,i/1000)
      if(packet.twin>.57)twin++
      if(packet.breakAt>.5)right++
      if(packet.breakAt<-.5)left++
      let delta=packet.phase-last.phase
      if(delta<0){delta+=2*Math.PI;resets++}
      assert.ok(delta>0&&delta<.016)
      assert.ok(Math.abs(packet.mass-last.mass)<.004)
      assert.ok(Math.abs(packet.set-last.set)<.023)
      assert.ok(packet.set>=0&&packet.set<=1)
      last=packet
    }
  }
  assert.ok(resets>120&&twin>800&&left>12000&&right>12000)
})

test('A saved sea is independent of sample order, other rides, and cache eviction',()=>{
  const spot={...breaks[2],seed:3940011}
  const samples=Array.from({length:144},(_,i)=>sectionAt(spot,i*97.17,3.71))
  for(let i=143;i>=0;i--){
    sectionAt({...spot,seed:i},i*97.17,8)
    assert.deepEqual(sectionAt(spot,i*97.17,3.71),samples[i])
  }
  const ride=seed=>{
    const b=begin(2,true,seed)
    for(let i=0;i<3200;i++)step(b,{steer:.22*Math.sin(.02*i),tuck:true,pump:false,air:i===1547})
    return b
  }
  const initial=ride(spot.seed)
  assert.notEqual(ride(spot.seed+1).wave.height,initial.wave.height)
  assert.deepEqual(ride(spot.seed),initial)
})

test('One tide offers both sustained walls and short peaks, with a second crest in each set',()=>{
  for(const seed of [0,13,35,8383]){
    const lengths=Array(8).fill(0),twins=[0,0]
    for(let i=0;i<=9000;i++){
      const {peakId,set,twin}=train(seed,i/1000)
      if(peakId<1||peakId>8)continue
      if(set>.7)lengths[peakId-1]++
      const group=Math.floor((peakId-1)/4)
      twins[group]=Math.max(twins[group],twin)
    }
    assert.ok(ratio(lengths)>1.4,JSON.stringify(lengths))
    assert.ok(twins.every(t=>t>.7))
  }
})
