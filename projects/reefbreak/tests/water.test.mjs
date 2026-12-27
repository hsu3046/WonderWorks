// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {begin,step,neutral,tick} from '../src/ride.ts'
import {sections} from '../tools/fold.mjs'
import {trial} from '../tools/waterline.mjs'

test('Crest, shoulder, inner face and advancing lip never fold through each other',()=>{
  const result=sections(530)
  assert.equal(result.folds,0,JSON.stringify(result.first))
  assert.equal(result.wrong,0)
  assert.ok(result.deepest<.035)
})
test('Open swells allow the hull across the crest and down the back without an X stop',()=>{
  for(const i of [0,1]){
    const b=begin(i,true)
    // The first Sunset outside wave pitches. Its second, open shoulder
    // still lets a board ride over the top and down the back.
    if(i===1)for(let n=0;n<870;n++)step(b,{...neutral(),tuck:true})
    let high=0,back=0
    for(let n=0;n<360;n++){
      step(b,{...neutral(),steer:n<207?-1:1})
      assert.equal(b.wave.throw,0)
      high=Math.max(high,b.y)
      back=Math.min(back,b.u)
    }
    assert.ok(high>b.spot.height*.87)
    assert.ok(back<-.49)
    assert.equal(b.crestCrossings,1)
    assert.equal(b.falls,0)
  }
})
test('A sustained uphill turn on a pitching wave releases down the face without a long hover',()=>{
  for(const i of [2,3]){
    const b=begin(i,true)
    let high=0,descent=0,gap=0
    for(let n=0;n<2/tick;n++){
      step(b,{...neutral(),steer:-1})
      high=Math.max(high,b.y)
      descent=Math.max(descent,high-b.y)
      gap=Math.max(gap,b.hop)
    }
    assert.ok(descent>1.2)
    assert.ok(gap<.11)
    assert.equal(b.falls,0)
  }
})
test('Moving rail stays dry on a 27 second slalom in all four breaks',()=>{
  for(let i=0;i<4;i++){
    const run=trial(i,'weave')
    assert.equal(run.shots,810)
    assert.equal(run.falls,0)
    assert.equal(run.deckUnder,0)
    assert.equal(run.noseUnder,0)
    assert.ok(run.gap<8)
    assert.ok(run.median<0&&run.median> -3)
  }
})
test('Landing and wipeout displace the board, then buoyancy recovers its trim',()=>{
  for(const fall of [false,true]){
    const b=begin(fall?0:2,true)
    let peak=0,previous=0,entered=0,dry=0
    for(let n=0;n<4/tick;n++){
      step(b,{...neutral(),pump:!fall,air:!fall&&n===40,steer:fall&&n<216?1:0})
      if(b.airtime){
        dry++
        assert.equal(b.wet+b.port+b.star,0)
      }
      if(b.plunge>0)entered++
      assert.ok(Math.abs(previous-b.plunge)<.046)
      previous=b.plunge
      peak=Math.max(peak,b.plunge)
    }
    assert.ok(entered>20)
    assert.equal(b.plunge,0)
    assert.equal(b.wipe,0)
    if(fall){
      assert.equal(b.falls,1)
      assert.ok(peak>.10&&peak<.30)
    }else{
      assert.ok(dry>40)
      assert.equal(b.landings,1)
      assert.ok(peak>.01&&peak<.09)
    }
  }
})
