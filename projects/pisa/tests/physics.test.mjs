// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import {initial, trajectory, experiment, gravities, heights, objects, Trial, airDensity, speeds} from '../src/physics.ts'
const near = (a,b,tol=1e-9) => assert.ok(Math.abs(a-b)<tol, a+' vs '+b)
test('Vacuum is independent of mass, diameter and projected area at each height and gravity',()=>{
  for(const {g} of gravities) for (const h of heights) for(const body of objects){
    const t=trajectory(body,h,g,false)
    near(t.duration,Math.sqrt(2*h/g))
    near(t.impact, Math.sqrt(2*g*h))
    near(t.at(t.duration/2).height,.75*h)
    near(t.at(t.duration/2).speed,t.impact/2)
    assert.deepEqual(t.at(t.duration),{height:0,speed:0,acceleration:0,landed:true})
  }
})
test('Air trajectories agree with a separate RK4 integration through impact',()=>{
  for (const {g} of gravities) for (const body of objects) {
    const t=trajectory(body,55.86,g,true)
    const a=v=>g-airDensity*body.cd*body.area*v*v/(2*body.kg)
    let v=0,s=0
    const h=t.duration/8000
    for(let i=1;i<=8000;i++){
      const b=v+a(v)*h/2, c=v+a(b)*h/2,d=v+a(c)*h
      s+=(v+2*b+2*c+d)*h/6
      v+=(a(v)+2*a(b)+2*a(c)+a(d))*h/6
      if (i%500===0) near(t.at(i*h).height,55.86-s,1e-6)
    }
    near(v,t.impact,1e-6)
    assert.ok(t.impact<=t.terminal && t.duration>Math.sqrt(2*55.86/g))
  }
})
test('A solid steel and wooden sphere match the basketball diameter, the marble is a solid 2 metre sphere',()=>{
  const air=experiment({...initial,air:true}).tracks
  assert.equal(air[0].body.area,air[1].body.area)
  assert.ok(air[0].duration<air[1].duration && air[1].duration<air[2].duration)
  const [steel,wood,,ball]=objects,marble=objects.at(-1)
  assert.equal(steel.diameter,ball.diameter)
  assert.equal(wood.diameter,ball.diameter)
  assert.equal(ball.diameter,.24)
  assert.equal(marble.id,'marble');assert.equal(marble.diameter,2)
  for(const [b,density] of [[steel,7850],[wood,650],[marble,2700]]){
    near(b.kg,Math.PI/6*density*b.diameter**3,.005)
    near(b.area,Math.PI*b.diameter*b.diameter/4)
  }
  const {tracks}=experiment({...initial,air:true,bodies:[marble,steel,wood,ball]})
  assert.deepEqual(tracks.map(t=>t.duration.toFixed(3)),['3.378','3.382','3.463','4.102'])
})
test('Random access, pause, repeat, reset and speed leave measurements independent of the frame clock',()=>{
  for(const fps of [15,24,60,144]) for (const speed of speeds){
    const trial=new Trial()
    trial.speed=speed
    trial.toggle()
    for(let i=0;i<fps;i++) trial.advance(1/fps)
    near(trial.time,Math.min(trial.run.stop,speed))
    trial.seek(1); trial.advance(2); near(trial.time,1)
    assert.equal(trial.state,'paused')
    trial.toggle(); trial.advance(1000)
    assert.equal(trial.state,'done')
    near(trial.measured,Math.sqrt(2*55.86/9.80665))
    near(trial.time,trial.run.stop)
    trial.toggle(); near(trial.time,0)
    trial.configure({air:true}); assert.equal(trial.state,'ready')
    trial.seek(-5); near(trial.time,0)
    trial.seek(Infinity); near(trial.time,0)
    trial.seek(1000); assert.equal(trial.state,'done')
  }
})
test('Setup changes are atomic and reject invalid conditions',()=>{
  const trial=new Trial()
  for (const value of [0,NaN,-1,Infinity]) assert.throws(()=>trial.configure({height:value}))
  for (const bodies of [[],objects]) assert.throws(()=>trial.configure({bodies}))
  assert.deepEqual(trial.setup,initial)
})
