// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {begin} from '../src/ride.ts'
import {compose,hear} from '../src/sound.ts'

test('Fever has a stereo rush once per wave and respects the effects fader',()=>{
  const hits=[]
  const channel=()=>({ready:true,play(){},level(){},tone(){},speed(){},pan(){}})
  const mix=compose({track:channel,loop:channel,noise:channel,takes:()=>()=>{},muffle(){},
    burst:hit=>hits.push(hit)})
  const b=begin(1,true,13),wash={rolling:[]}
  let last=hear(b,wash)
  const next=(effects=1)=>{
    b.time+=.1
    const state=hear(b,wash,{music:.7,effects})
    mix(state,last)
    last=state
  }
  mix(last,last)
  b.fever.count++
  next()
  assert.equal(hits.length,3)
  assert.ok(hits[1].pan<0&&hits[2].pan>0&&hits[1].to>hits[1].hz)
  b.fever.power=1
  next()
  assert.equal(hits.length,3)
  b.move.flipAt=b.time
  next()
  assert.equal(hits.length,4)
  b.fever.count++
  next(0)
  next()
  assert.equal(hits.length,4)
})

test('Foam is silent before arrival, pans across the board and dissipates',()=>{
  const b=begin()
  const wash={rolling:[{time:1,power:1,s:0,x:b.x-2}]}
  assert.equal(hear(b,wash).impact,0)
  b.time=1.02
  const left=hear(b,wash)
  assert.ok(left.impact>0&&left.side<-.5)
  wash.rolling[0].x=b.x+2
  const right=hear(b,wash)
  assert.equal(left.impact,right.impact)
  assert.ok(right.side>.5)
  wash.rolling[0].s=9
  assert.ok(hear(b,wash).impact<.3*left.impact)
  b.time=1.5
  assert.equal(hear(b,wash).impact,0)
})

test('One continuous song, independent faders and event-based water sounds',()=>{
  const starts=[],shots=[],levels=new Map(),files=new Set()
  const channel=(url)=>{
    files.add(url)
    return {play:p=>starts.push(p),ready:true,level:n=>levels.set(url,n),tone(){},speed(){},pan(){}}
  }
  const mixer={
    track:channel,loop:channel,noise:()=>channel('wind'),burst(){},muffle(){},
    takes(...urls){for(const u of urls)files.add(u);return ()=>shots.push(urls[0].split('/').pop())},
  }
  const mix=compose(mixer)
  const initial=hear(begin(),{rolling:[]})
  let prev=initial
  mix(initial,initial)
  const update=changes=>{
    const now={...prev,time:prev.time+.15,...changes}
    mix(now,prev)
    prev=now
  }
  assert.equal(files.size-1,17)
  assert.deepEqual(starts,[{from:.25,loop:[.25,120.25]}])
  const song='./sounds/aloha.m4a'
  const clean=levels.get(song)
  assert.ok(clean>0)
  update({impact:.76,size:8,turn:-.63})
  assert.ok(levels.get(song)<clean)
  update({impact:.8,launch:true})
  update({land:1,launch:false})
  update({fall:1,wipe:1.55,contact:false})
  assert.deepEqual(shots,['closeout.m4a','cut-1.m4a','air.m4a','impact.m4a','impact.m4a'])
  update({contact:true,wipe:1.4})
  update({contact:true,wipe:1.13})
  assert.ok(levels.get('./sounds/below.m4a')>.5)
  update({wipe:.45})
  assert.deepEqual(shots.slice(5),['dive.m4a','rise.m4a'])
  update({time:0,spot:0,land:0,fall:0,contact:false,wipe:0,turn:0,impact:0})
  update({effects:0,launch:true,land:1})
  assert.equal(shots.length,7)
  assert.ok(levels.get(song)>0)
  for(const [key,v] of levels)if(key!==song)assert.equal(Math.abs(v),0)
  update({music:0,effects:1})
  assert.equal(levels.get(song),0)
  assert.ok(levels.get('./sounds/reef.m4a')>0)
  assert.equal(starts.length,1)
})
