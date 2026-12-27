// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {airCoach,course} from '../src/coach.ts'
import {begin,step,tick,neutral} from '../src/ride.ts'
import {tapAction} from '../src/tricks.ts'

function shoulder(){
  const b=begin(1,true,13)
  for(let n=0;n<450;n++)step(b,neutral())
  return b
}

// Jump on a real shoulder. Read each command, wait in wall-clock time,
// then issue just that command. Never set a move or score directly.
function follow(teacher,ground,fps,delay,ignore=false){
  teacher.reset()
  const b=structuredClone(ground),commands=[]
  let elapsed=0,acc=0,held=false,pressed=false,last,first,landed
  for(let frame=0;frame<fps*6;frame++){
    const input={...neutral(),air:frame===0}
    const command=last&&last!=='wait'&&!pressed&&elapsed>=delay
    if(command){
      if(last==='turn')input.steer=-1
      if(last==='extend')input.pump=true
      if(last==='grab')held=true
      if(last==='flip'||last==='tail'){
        assert.equal(tapAction(b),last)
        input.air=true
      }
    }
    input.tuck=held
    const pace=teacher.pace(1/fps)
    assert.ok(pace>0&&pace<=1)
    acc+=pace/fps
    while(acc>=tick-1e-8){
      step(b,input)
      // A key press remains buffered until a physics step consumes it,
      // even when slow motion renders a frame between ticks.
      if(command)pressed=true
      input.air=false
      acc-=tick
    }
    const cue=teacher.read(b,!ignore)
    if(cue){
      assert.ok(cue.fraction>=0&&cue.fraction<=1)
      if(cue.action==='landed')landed=cue
      else first??=cue.name
    }
    if(cue?.action!==last){
      elapsed=0
      pressed=false
      last=cue?.action
      if(last)commands.push(last)
    }
    elapsed+=1/fps
    if(b.landings||b.wipe)break
  }
  return {b,first,commands,landed}
}

test('All nine lessons work after a 1.1 s reading delay across frame rates, including both parts of combinations',()=>{
  const start=shoulder()
  for(const fps of [30,60,120]){
    const teacher=airCoach()
    for(const [n,goal] of course.entries()){
      const {b,first,landed,commands}=follow(teacher,start,fps,1.1)
      assert.equal(first,goal.name)
      assert.equal(b.aerials,1)
      assert.equal(b.event,goal.name)
      assert.equal(landed.name,goal.name)
      assert.equal(landed.progress,n+1)
      assert.equal(teacher.learned.size,n+1)
      if(goal.turn)assert.equal(commands[0],'turn')
      if(goal.move==='tail')assert.deepEqual(commands.slice(-3),['wait','tail','landed'])
    }
    const complete=follow(teacher,start,fps,0)
    assert.deepEqual(complete.commands,[])
    assert.equal(complete.b.event,'프런트 에어')
    assert.equal(teacher.pace(1/fps),1)
  }
})

test('Suggestions cycle after a miss and remember only the trick actually landed',()=>{
  const teacher=airCoach(),start=shoulder()
  const miss=follow(teacher,start,60,5)
  assert.equal(miss.first,'백플립')
  assert.equal(miss.b.event,'프런트 에어')
  assert.equal(miss.landed,undefined)
  assert.equal(teacher.learned.size,0)
  const b=structuredClone(start)
  teacher.reset()
  step(b,{...neutral(),air:true})
  assert.equal(teacher.read(b).name,'인디 그랩')
  for(let i=1;b.airtime&&i<280;i++){
    step(b,{...neutral(),air:i===20})
    if(b.airtime)assert.equal(teacher.learned.size,0)
    teacher.read(b)
  }
  assert.deepEqual([...teacher.learned],['백플립'])
  const off=follow(teacher,start,60,0,true)
  assert.deepEqual(off.commands,[])
  assert.equal(teacher.pace(1/60),1)
  assert.deepEqual([...teacher.learned],['백플립'])
})

test('A blocked jump, low ceiling and failed landing do not award an impossible flip',()=>{
  const teacher=airCoach()
  const low=begin(1,true,13)
  step(low,{...neutral(),air:true})
  assert.equal(tapAction(low),'tail')
  assert.equal(teacher.read(low).action,'grab')
  const closed=begin(2,true)
  teacher.reset()
  for(let i=0;i<145;i++){
    step(closed,{...neutral(),tuck:true,air:i===127})
    assert.equal(teacher.read(closed),undefined)
  }
  assert.equal(closed.airtime,0)
  const fall=begin(0,true)
  for(let i=0;i<200;i++){
    step(fall,{...neutral(),steer:i<=67?1:0,air:i===67||i===89})
    teacher.read(fall)
  }
  assert.equal(fall.falls,1)
  assert.equal(teacher.learned.size,0)
  assert.equal(teacher.pace(1/60),1)
})
