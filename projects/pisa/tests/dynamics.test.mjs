// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3,MeshBasicMaterial} from 'three'
import {objects,heights,gravities,experiment,initial,Trial} from '../src/physics.ts'
import {specimen} from '../src/art/specimens.ts'
import {Drop} from '../src/art/drop.ts'
import {lane,slab} from '../src/placement.ts'

const near=(x,y,e=1e-8)=>assert.ok(Math.abs(x-y)<=e,x+' vs '+y)
const body=id=>objects.find(b=>b.id===id)
const subject=(id,air)=>experiment({...initial,air,bodies:[body(id)]}).tracks[0]
const kit=()=>new Drop({},{surface:new MeshBasicMaterial(),fields:{sun:{value:new Vector3(.669,1.039,.711)}}})

test('The eight resting meshes use catalogue metres including the quill length and A4 width',()=>{
  for(const b of objects){
    const mesh=specimen(b,{})
    const bounds=new Box3().setFromObject(mesh).getSize(new Vector3())
    near(Math.max(...bounds.toArray()),b.diameter,1e-7)
    if(b.id==='paper')near(bounds.x,.21,1e-7)
    if(b.id==='feather')near(bounds.z,.22)
    if(!['paper','feather'].includes(b.id))for(const x of bounds.toArray())near(x,b.diameter,1e-7)
    mesh.material.dispose();mesh.geometry.dispose()
  }
})

test('All 320 material, level, air and gravity cases land, dissipate energy and stop on the walkway',()=>{
  let cases=0
  for(const b of objects)for(const height of heights)for(const air of [false,true])for(const {g} of gravities){
    cases++
    const {tracks:[track],duration,stop}=experiment({bodies:[b],height,g,air})
    const {contacts,at}=track.motion
    assert.equal(contacts[0].time,duration)
    assert.equal(contacts[0].speed,track.impact)
    assert.ok(stop>duration&&stop<150)
    let peak=height
    const check=t=>{
      const p=at(t)
      assert.ok(Object.values(p).every(Number.isFinite))
      assert.ok(p.height>=0&&p.squash>=0&&p.squash<.38)
      for(let i=0;i<4;i++){
        const group=objects.filter(o=>o!==b).slice(0,3)
        group.splice(i,0,b)
        const {x,z}=lane(i,height,group)
        const margin=b.diameter*.62
        assert.ok(x+p.x+margin<slab.right&&x+p.x-margin>slab.left)
        assert.ok(z+p.z+margin<slab.front&&z+p.z-margin>slab.back)
      }
    }
    for(let j=0;j<=80;j++)check(stop*j/80)
    for(let i=0;i<contacts.length;i++){
      const c=contacts[i],next=contacts[i+1]
      assert.ok(c.out<c.speed&&c.peak<peak)
      peak=c.peak
      const p=at(c.time)
      near(p.x,c.x);near(p.z,c.z);near(p.height,0)
      if(!next)continue
      const squeeze=at((c.time+c.release)/2)
      assert.ok(squeeze.squash>0)
      check((c.time+c.release)/2)
      assert.ok(c.time<c.release&&c.release<c.apex&&c.apex<next.time)
      near(at(c.release).height,0,1e-7);near(at(c.release).vy,c.out)
      near(at(c.apex).height,c.peak)
      near(at(c.apex).vy,0)
      assert.ok(next.speed<=c.out)
      near(at(next.time-1e-9).vy,-next.speed,1e-7)
      if(air){
        assert.ok(next.speed<c.out)
        assert.ok(c.peak<c.out*c.out/(2*g))
      }else{
        near(c.peak,c.out*c.out/(2*g))
        near(next.time-c.release,2*c.out/g)
      }
    }
    assert.equal(contacts.at(-1).out,0)
    const rest=at(stop)
    near(rest.height,0);near(rest.vy,0);near(rest.travelSpeed,0)
    for(const key of Object.keys(rest))near(at(stop+10)[key],rest[key])
  }
  assert.equal(cases,320)
})

test('Vertical rebound with drag matches an independent numerical integration on both sides of the apex',()=>{
  for(const id of ['steel','wood','basketball','tennis','ping','marble']){
    const t=subject(id,true),g=initial.g,k=g/t.terminal**2
    const [a,b]=t.motion.contacts
    const h=(b.time-a.release)/1800
    const accel=v=>-g-k*Math.abs(v)*v
    let v=a.out,y=0
    for(let j=1;j<=1800;j++){
      const v1=v,v2=v+h*.5*accel(v1),v3=v+h*.5*accel(v2),v4=v+h*accel(v3)
      v+=h*(accel(v1)+2*accel(v2)+2*accel(v3)+accel(v4))/6
      y+=h*(v1+2*v2+2*v3+v4)/6
      if(j%90===0){
        const p=t.motion.at(a.release+j*h)
        near(p.height,y,1e-7)
        if(j<1800)near(p.vy,v,1e-7)
      }
    }
    near(-v,b.speed,1e-7)
  }
})

test('Air causes lateral glide, turn and flexible barbs, vacuum keeps the same rest shape in free fall',()=>{
  const trial=new Trial(),drop=kit()
  for(const air of [false,true]){
    trial.configure({bodies:[body('feather')],air})
    drop.place(trial)
    const mesh=drop.bodies[0],t=trial.run.tracks[0]
    const shape=()=>mesh.geometry.attributes.position.array.slice()
    const start=shape(),pose=time=>{trial.seek(time);drop.move(trial);return t.motion.at(trial.time)}
    const original=pose(0)
    const at=pose(1.173),coords=shape()
    if(air){
      assert.ok(Math.hypot(at.x,at.z)>.05)
      assert.notDeepEqual(coords,start)
      const xs=Array.from({length:200},(_,i)=>t.motion.at(i*.1).x)
      assert.ok(Math.max(...xs)-Math.min(...xs)>.4)
    }else{
      for(const k of ['x','z','pitch','bank','yaw','bend','twist'])near(at[k],original[k])
      assert.deepEqual(start,coords)
    }
    const end=pose(t.motion.stop)
    assert.deepEqual(shape(),start)
    near(end.pitch,0);near(end.bank,0)
    assert.deepEqual(pose(1.173),at)
    assert.deepEqual(shape(),coords)
    pose(0);assert.deepEqual(shape(),start)
  }
  drop.clear()
})

test('Stopwatch stays at first contact during playback and precise reverse seeking through a bounce',()=>{
  const t=new Trial(),run=t.run
  const ball=run.tracks[1]
  const {apex,peak}=ball.motion.contacts[0]
  assert.ok(peak>run.tracks[0].motion.contacts[0].peak)
  t.toggle();t.advance(apex)
  assert.ok(t.landed&&t.playing&&!t.ended)
  assert.equal(t.measured,run.duration)
  near(ball.motion.at(t.time).height,peak)
  const pose=ball.motion.at(t.time)
  t.advance(8)
  assert.equal(t.state,'done')
  assert.equal(t.measured,run.duration)
  t.seek(apex)
  assert.equal(t.state,'paused')
  assert.deepEqual(ball.motion.at(t.time),pose)
  t.seek(run.duration-.000001)
  assert.ok(!t.landed)
  t.reset()
  assert.equal(t.time,0)
})
