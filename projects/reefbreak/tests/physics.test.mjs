// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {begin,neutral,step,tick} from '../src/ride.ts'
import {breaks,ceiling,sectionAt,fold,surface} from '../src/swell.ts'
import {check} from '../tools/collision.mjs'

function ride(b,seconds,buttons={}){
  for(let n=Math.round(seconds/tick);n>0;n--)step(b,{...neutral(),...buttons})
  return b
}
test('Four sections join continuously and the lip can fold over the same x as the board',()=>{
  const heights=new Set()
  for(const spot of breaks){
    heights.add(spot.height)
    let open=0,hollow=0,largest=0,smallest=1e3
    for(let i=0;i<=320;i++){
      const w=sectionAt(spot,1.7*i,i*.116)
      const p=fold(w,0,{})
      assert.equal(p.x,w.base)
      assert.ok(Math.abs(p.y-surface(w,p.x))<1e-8)
      for(const boundary of [1,2,3,4]){
        const l=fold(w,boundary-.000001,{}),r=fold(w,boundary,{})
        assert.ok(Math.hypot(l.x-r.x,l.y-r.y)<.0002)
      }
      if(w.curl<.2)open++
      const x=w.base+.32*w.width
      const roof=ceiling(w,x)
      if(w.curl>.73&&Number.isFinite(roof)&&roof-surface(w,x)>1.25)hollow++
      largest=Math.max(largest,w.height);smallest=Math.min(smallest,w.height)
    }
    assert.ok(open>3&&largest>1.15*smallest)
    assert.equal(hollow>0,spot.name!=='Waikīkī')
  }
  assert.equal(heights.size,4)
})
test('Challenge continues past a minute and the goal, ending only on the third fall',()=>{
  const b=ride(begin(1),70,{tuck:true})
  assert.ok(b.time>69.99&&b.score>b.spot.goal&&!b.finished)
  assert.equal(b.falls,0)
  for(let fall=1;fall<=3;fall++){
    for(let n=0;n<8/tick&&b.falls<fall;n++)step(b,{...neutral(),steer:1})
    assert.equal(b.falls,fall)
    assert.equal(b.finished,fall===3)
    if(!b.finished){
      ride(b,1.7,{tuck:true})
      assert.equal(b.wipe,0)
      assert.equal(b.falls,fall)
    }
  }
  const result=structuredClone(b)
  ride(b,2,{air:true,steer:-1})
  assert.deepEqual(b,result)
  const free=ride(begin(0,true),64,{steer:1})
  assert.ok(free.time>63.99&&free.falls>3&&!free.finished)
})
test('A driven board planes faster than a coasting one',()=>{
  for(let i=0;i<4;i++){
    // Isolate pumping. With the opening outside set, Fever otherwise
    // puts both boards at the same terminal velocity before this check.
    const coast=begin(i),fast=begin(i)
    for(let n=0;n<3/tick;n++){
      step(coast,neutral(),false)
      step(fast,{...neutral(),pump:true},false)
    }
    assert.ok(fast.s>coast.s)
    assert.ok(fast.speed>coast.speed)
    assert.ok(Math.abs(fast.y-surface(fast.wave,fast.x))<.075)
  }
})
test('Crouching under a peeling barrel scores a tube and prevents drowning',()=>{
  for(const i of [1,2,3]){
    const low=ride(begin(i),60,{tuck:true}),high=ride(begin(i),60)
    assert.equal(low.falls,0)
    // Swells now include open water between packets. Require several
    // usable barrels plus time with a clear sky above the shoulder.
    assert.ok(high.falls>0&&low.tube>4.5&&low.tube<22&&low.score>2*high.score)
    assert.ok(low.bestTube>1&&low.bestCombo>1)
  }
  assert.equal(ride(begin(0),60,{tuck:true}).tube,0)
})
test('Top/bottom turns link then expire; holding one direction wipes and recovers',()=>{
  const b=begin(0,true)
  let sign=1
  for(let i=0;i<1200;i++){
    if(b.u>.65)sign=-1
    if(b.u<.20)sign=1
    step(b,{...neutral(),steer:sign*.72})
  }
  assert.ok(b.turns>3&&b.combo>1&&b.combo<=5)
  ride(b,4)
  assert.equal(b.combo,1)
  while(!b.wipe&&b.time<18)step(b,{...neutral(),steer:1})
  assert.ok(b.wipe>1.6&&b.falls===1&&b.combo===1)
  ride(b,1.7)
  assert.equal(b.wipe,0)
  assert.ok(b.u>.2&&b.u<.6&&b.speed>5)
})
test('Aerial uses gravity, positive clearance, continuous spin, then one grab and cooldown',()=>{
  const b=ride(begin(),.4,{steer:1,pump:true})
  const airborne={...neutral(),steer:-1,air:true,tuck:true}
  step(b,airborne)
  assert.ok(b.vy>2.8&&b.airtime>0)
  const start=b.vy
  step(b,{...airborne,air:false})
  assert.ok(Math.abs((start-b.vy)/tick-9.81)<1e-6)
  while(b.airtime&&b.time<4){
    const prev=b.spin
    step(b,{...airborne,air:false,steer:0})
    if(b.airtime)assert.ok(b.spin<=prev+1e-5)
  }
  assert.ok(b.maxAir>1)
  assert.equal(b.landings,1);assert.equal(b.aerials,1)
  assert.equal(b.event,'360° 그랩')
  step(b,airborne)
  assert.equal(b.airtime,0)
})
test('An edge warning never teleports the airborne board, even on the biggest wave',()=>{
  for(let i=0;i<4;i++){
    const b=begin(i,true)
    for(let n=0;n<14400;n++){
      const prev=b.y
      step(b,{steer:Math.sin(b.time*2.75+i),tuck:b.inside,pump:true,air:n%41===1})
      if(b.wipe)assert.equal(b.hop,0)
      assert.ok(Math.abs(prev-b.y)<.125)
      assert.ok(b.speed>0&&b.speed<=b.spot.pace*1.62&&b.score>=0)
      assert.ok(Number.isFinite(b.pitch+b.roll+b.x+b.y+b.s+b.yaw))
    }
  }
})
test('Identical 120 Hz input gives the same result at 30, 60 and 120 display frames/s',()=>{
  const run=fps=>{
    const b=begin()
    for(let frame=0;frame<fps*60;frame++)for(let sub=0;sub<120/fps;sub++){
      const n=frame*120/fps+sub
      step(b,{steer:.54*Math.sin(n*.016),pump:true,tuck:b.inside,air:n%399===155})
    }
    return b
  }
  assert.deepEqual(run(30),run(60))
  assert.deepEqual(run(60),run(120))
})
test('Boom has a clear ray through 60s slalom in 4 breaks, 3 views, landscape and portrait',()=>{
  for(const aspect of [1.68,390/844])for(let i=0;i<4;i++)for(let view=0;view<3;view++){
    const failures=check(i,view,aspect)
    assert.equal(failures.length,0,JSON.stringify([i,view,aspect,failures.slice(0,2)]))
  }
})

test('A short returning lip also clears the gap between the rider and the POV lens',()=>{
  assert.deepEqual(check(2,2,1.68,3),[])
})
