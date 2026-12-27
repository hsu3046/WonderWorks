// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import {begin,neutral,step,duration,tick} from '../src/ride.ts'
import {bigWave,feverDuration,holdTime,updateFever} from '../src/fever.ts'
import {tau} from '../src/swell.ts'
import {PerspectiveCamera, Vector3} from 'three'
import {lens} from '../src/lens.ts'
import {events, surf} from '../tools/lineup.mjs'

function ride(b,n,control,live=true){
  for(let i=0;i<n;i++){
    const input=typeof control==='function'?control(i,b):control
    step(b,{...neutral(),...input},live)
  }
  return b
}

test('Sunset is the default ride and all four explicit beach indices still work',()=>{
  assert.equal(begin().spot.name,'Sunset Beach')
  assert.equal(begin(-1).index,1)
  for(let i=0;i<4;i++)assert.equal(begin(i).index,i)
  assert.equal(ride(begin(1,true,13),450,{},false).fever.count,0)
})

test('Sustained trim on a big face earns speed, with a 5 s fixed-clock boost',()=>{
  for(let i=0;i<4;i++){
    const seed=i===1?0:13
    const b=begin(i,true,seed),input={tuck:true}
    assert.ok(b.wave.height>=bigWave[i])
    const n=Math.round(holdTime/tick)
    ride(b,n-1,input)
    assert.equal(b.fever.count,0)
    assert.ok(b.fever.ready&&b.fever.charge>.97)
    step(b,{...neutral(),...input})
    assert.equal(b.fever.remaining,feverDuration)
    assert.equal(b.fever.count,1)
    ride(b,306,input)
    const reference=ride(begin(i,true,seed),n+306,input,false)
    assert.equal(b.time,reference.time)
    assert.ok(b.speed>reference.speed*1.29&&b.s>reference.s+4)
    assert.ok(b.speed<=1.62*b.spot.pace)
    assert.equal(b.fever.power,1)
    ride(b,Math.round(feverDuration/tick)-307,input)
    assert.ok(b.fever.remaining>0&&b.fever.power<.01)
    ride(b,1,input)
    assert.equal(b.fever.remaining,0)
    assert.equal(b.fever.power,0)
    // Sunset starts on an outside wave. Test the following smaller
    // shoulder for four seconds after the opening boost has run out.
    const small=ride(begin(i,true),i===1?720:0,input)
    assert.ok(small.wave.height<bigWave[i]&&small.fever.remaining===0)
    const before=small.fever.count
    assert.equal(ride(small,480,input).fever.count,before)
  }
})

test('A peak cannot pay twice. A new shoulder cannot inherit charge from the last one',()=>{
  const b=begin(1,true,0)
  const pump=n=>{for(let i=0;i<n;i++)updateFever(b,tick)}
  pump(51)
  assert.ok(b.fever.charge>.55)
  b.airtime=.12
  pump(36)
  assert.equal(b.fever.charge,0)
  b.airtime=0
  b.wet=0
  pump(90)
  assert.equal(b.fever.charge,0)
  b.wet=1
  pump(64)
  b.wave.peakId++
  pump(35)
  assert.equal(b.fever.count,0)
  pump(50)
  assert.equal(b.fever.count,1)
  pump(1500)
  assert.equal(b.fever.count,1)
  assert.equal(b.fever.ready,false)
  b.wave.peakId++
  pump(86)
  assert.equal(b.fever.count,2)
})

test('A wipeout or the finish cancels a boost. A new ride starts empty',()=>{
  const b=ride(begin(1,true,13),168)
  assert.equal(b.fever.count,1)
  ride(b,260,{steer:1})
  assert.equal(b.falls,1)
  assert.equal(b.fever.remaining,0)
  assert.equal(b.fever.power,0)
  const race=ride(begin(1,false,13),Math.round(duration/tick))
  assert.ok(race.finished&&race.fever.count>0)
  assert.equal(race.fever.remaining,0)
  assert.equal(race.time,60)
  const fresh=begin(1,false,13)
  assert.ok(!fresh.fever.count&&!fresh.fever.charge&&!fresh.styles.length&&!fresh.bestTrick)
})

test('Pump, direction and second tap vary the physical pose, score once on landing and release',()=>{
  for(const [kind,rotated,label] of [
    ['none',false,'프런트 에어'],['none',true,'에어 360°'],
    ['indy',false,'인디 그랩'],['indy',true,'360° 그랩'],
    ['flip',false,'백플립'],['flip',true,'로데오 플립'],
    ['super',false,'슈퍼맨'],['super',true,'슈퍼맨 360°'],
    ['tail',false,'테일 그랩'],['tail',true,'360° 테일 그랩']
  ]){
    const b=begin(1,true,13)
    let lastAngle=0,pose=0,airtime=0
    // Wait for the lip to pass, then launch from the open face in Fever.
    for(let n=-450;n<222;n++){
      airtime=b.airtime
      step(b,{steer:rotated&&n>=-2&&n<22?-1:0,tuck:kind==='indy'&&n>=-5,
        air:n===0||kind==='flip'&&n===22||kind==='tail'&&n===92,
        pump:kind==='super'&&n>-36&&n<12})
      if(b.landings)break
      assert.ok(!b.eventCount&&!b.eventPoints)
      assert.ok(b.move.flip>=lastAngle&&b.move.flip-lastAngle<.17)
      lastAngle=b.move.flip
      pose=Math.max(pose,b.move.stretch,b.move.reach)
    }
    assert.equal(b.event,label)
    assert.equal(b.falls,0)
    assert.equal(b.aerials,1)
    assert.equal(b.eventCount,1)
    assert.deepEqual(b.styles,[label])
    assert.equal(b.eventPoints,b.bestTrick)
    if(kind==='flip'){
      assert.equal(lastAngle,tau)
      const base=rotated?520:355
      assert.equal(b.eventPoints,Math.round((base+(airtime+tick)*85)*2))
    }
    if(kind==='super'||kind==='tail')assert.ok(pose>.9)
    assert.equal(b.move.flip+b.move.stretch+b.move.reach,0)
    ride(b,1,{air:true})
    assert.equal(b.airtime,0)
  }
})

test('Low airtime switches to a tail grab and landing out of bounds awards no trick',()=>{
  for(const n of [48,67]){
    const b=ride(begin(0,true),188,i=>({steer:i<=n?1:0,air:i===n||i===n+22}))
    assert.equal(b.landings,1)
    if(n===48)assert.equal(b.event,'360° 테일 그랩')
    else {
      assert.equal(b.event,'착지 실패')
      assert.equal(b.aerials+b.eventPoints+b.styles.length,0)
      assert.equal(b.combo,1)
    }
  }
})

test('A cutback needs a return to the pocket. Re-entry and a clean tube exit are distinct',()=>{
  const cut=i=>({steer:i<79?1:i<201?-1:0,tuck:i>75})
  const b=ride(begin(),170,cut)
  assert.ok(b.cutback>0&&!b.turns)
  ride(b,70,i=>cut(i+170))
  assert.deepEqual(b.styles,['컷백','배럴'])
  assert.equal(b.turns,1)
  const turn=ride(begin(),230,i=>({...cut(i),tuck:false}))
  assert.equal(turn.event,'보텀 턴')
  const crest=ride(begin(0),362,i=>({steer:i<197?-1:1}))
  assert.deepEqual(crest.styles,['마루 넘기','스냅','리엔트리'])
  const tube=ride(begin(2),300,{tuck:true})
  assert.deepEqual(tube.styles,['배럴','스핏 아웃'])
  assert.equal(tube.falls,0)
  assert.ok(tube.bestTube>1.1)
})

test('A Waimea Fever drop and closeout keep the wide camera on the same side of the wave',()=>{
  const shot=surf.find(shot=>shot.name==='drop')
  const b=begin(shot.spot,true,shot.seed)
  const camera=new PerspectiveCamera(55,16/9,.04,880),boom=lens(camera)
  const last=new Vector3(),keys=new Set(),changes=events(shot)
  for(let frame=0;frame<360;frame++){
    let air=false
    for(const [at,code,down] of changes)if(at===frame){
      if(down)keys.add(code)
      else keys.delete(code)
      if(down&&code==='Space')air=true
    }
    ride(b,2,i=>({air:air&&!i,steer:+keys.has('KeyD')-keys.has('KeyA'),tuck:keys.has('KeyS')}))
    boom.frame(b,shot.cam,1/60,false,false)
    if(frame)assert.ok(last.distanceTo(camera.position)<.95,'camera cut at frame '+frame)
    assert.ok(camera.fov<80)
    last.copy(camera.position)
  }
  assert.ok(b.fever.count&&b.maxAir>6&&b.falls===1)
})
