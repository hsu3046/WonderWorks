// SPDX-License-Identifier: GPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { listen } from './support/mixer.mjs'
import { makePlan, offset, LANDING, leak } from '../src/maze.ts'
import { newGame, useTool } from '../src/game.ts'
import { hearing, compose } from '../src/audio.ts'

function setup(recorded=true) {
  const g=newGame(makePlan(7,8))
  const lamps=[
    {x:-1,z:g.z,room:g.room,id:1,fire:1,gem:0,power:4.38},
    {x:1,z:g.z,room:g.room,id:2,fire:1,gem:1,power:-4.12},
    {x:0,z:g.z-1,room:g.room,id:3,fire:0,gem:0,power:-15.2},
  ]
  const desk=listen(compose,{recorded})
  const hear=(gems=false)=>hearing(g,lamps,gems)
  const play=()=>desk.play(hear(),0)
  return {g,desk,hear,lamps,play}
}
const takes=hits=>hits.map(hit=>hit.url?.split('/').at(-1)).filter(Boolean)

test('The score references every packaged clip and no external recordings',()=>{
  const clips=[]
  const layer=()=>({})
  compose({
    takes:(...paths)=>clips.push(...paths),
    loop:(path,seconds)=>{assert.equal(seconds,path.includes('coast')?14:10);clips.push(path)},
    playlist:paths=>{clips.push(...paths);return layer()},
    noise:layer,
  })
  assert.equal(clips.length,48)
  assert.deepEqual(clips.sort(),readdirSync(new URL('../public/sound/',import.meta.url)).map(s=>'./sound/'+s).sort())
})

test('Sconces and mineral sounds follow yaw. The gem option silences the flame.',()=>{
  const {g,lamps,desk,hear,play}=setup()
  assert.deepEqual(play(),[])
  const [torch,gem,sea]=desk.loops
  assert.ok(torch.side<0 && torch.loudness>0 && gem.side>0 && gem.loudness>0)
  assert.equal(sea.loudness,0)
  g.yaw=Math.PI
  play()
  assert.ok(torch.side>0 && gem.side<0)
  desk.play(hear(true),0)
  assert.equal(torch.loudness,0)
  assert.ok(gem.loudness>0)
  const heat=hear().heat
  lamps[0].room=g.plan.finish
  assert.ok(Math.abs(hear().heat-heat*.12)<1e-8)
  g.x=11
  play()
  assert.equal(torch.loudness+gem.loudness,0)
})

test('Each action sounds once. A failed chalk attempt stays silent.',()=>{
  const {g,lamps,play}=setup()
  lamps.length=0
  play()
  const act=(id,names)=>{
    useTool(g,id)
    const hits=play()
    assert.deepEqual(takes(hits),names)
    assert.deepEqual(play(),[])
    return hits
  }
  act(1,[])
  g.yaw=Math.PI/2
  act(1,['chalk1.wav','line1.wav'])
  g.erasing=true
  act(1,['erase.wav'])
  act(1,[])
  act(2,['pull1.wav'])
  g.steps=1
  assert.deepEqual(takes(play()),['heel1.wav','wet1.wav','step1.wav','pull1.wav'])
  act(2,['snip1.wav'])
  const [,landing]=act(0,['crust1.wav','scatter1.wav'])
  assert.ok(landing.delay>.54 && landing.delay<.59)
  g.foldedAt=g.time
  assert.deepEqual(takes(play()),['paper1.wav'])
  assert.deepEqual(play(),[])
  g.time=1
  g.foldedAt=.2
  assert.deepEqual(play(),[])
})

test('Water follows the grille clock, stone rings only on approach, surf follows the staircase',()=>{
  const {g,desk,lamps,hear,play}=setup()
  const water=leak(g.plan.rooms[g.room],g.room)
  const t=water.period*40-water.phase+.96
  g.time=t-.04
  play()
  g.time=t+.04
  assert.deepEqual(takes(play()),['drop1.wav'])
  assert.deepEqual(play(),[])
  g.x=6
  play()
  g.x=1
  assert.deepEqual(takes(play()),['ping1.wav'])
  g.x=6
  play()
  g.x=1
  assert.deepEqual(play(),[])
  lamps.length=0
  const {gate,finish}=g.plan
  g.room=finish
  Object.assign(g,offset(gate,gate.dir,-3))
  assert.ok(hear().sea>0 && hear().sea<.392)
  play()
  Object.assign(g,offset(gate,gate.dir,.2))
  assert.deepEqual(takes(play()),['call.wav'])
  const before=desk.loops[2].loudness
  Object.assign(g,offset(gate,gate.dir,LANDING))
  assert.deepEqual(play(),[])
  assert.ok(desk.loops[2].loudness>before)
  assert.ok(Math.abs(hear().up-1)<1e-12)
})

test('Footfalls and tools keep synthesized contact sounds while recordings are loading',()=>{
  const {g,play}=setup(false)
  play()
  g.steps=1
  assert.deepEqual(play().map(h=>h.kind),['burst','burst','strike'])
  g.yaw=Math.PI/2
  for (const n of [0,1,1,2,2]) {
    useTool(g,n)
    const sounds=play()
    assert.ok(sounds.some(h=>h.kind==='burst'))
    assert.deepEqual(takes(sounds),[])
  }
})
