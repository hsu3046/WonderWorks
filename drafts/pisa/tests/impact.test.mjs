// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshBasicMaterial,Vector3} from 'three'
import {fracture} from '../src/impact.ts'
import {experiment,gravities,heights,initial,objects,Trial} from '../src/physics.ts'
import {energy,mass} from '../src/measure.ts'
import {lane,slab} from '../src/placement.ts'
import {Drop} from '../src/art/drop.ts'

const steel=objects[0],wood=objects[1],marble=objects[7]
const run=(body,options={})=>experiment({...initial,bodies:[body],...options}).tracks[0]
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' / '+b)
const material=new MeshBasicMaterial()
const lights={surface:material,fields:{sun:{value:new Vector3(.669,1.039,.711).normalize()}}}

test('Illustrative paving responds to dissipated work and contact pressure, without a material allowlist',()=>{
  const a=run(steel),b=run(marble)
  assert.equal(mass(steel.kg),'56.82 kg')
  assert.equal(mass(wood.kg),'4.7 kg')
  assert.equal(mass(marble.kg),'11.31 t')
  assert.equal(energy(a),'31.1 kJ')
  assert.equal(energy(b),'6.2 MJ')
  assert.equal(energy(run(wood)),'2.57 kJ')
  const hit=a.motion.contacts[0]
  close(a.damage.energy,steel.kg*initial.height*initial.g)
  close(a.damage.lost,.5*steel.kg*(hit.speed**2-hit.out**2))
  close(a.damage.impulse,steel.kg*(hit.speed+hit.out))
  assert.ok(a.damage.work>0&&a.damage.work<a.damage.lost)
  assert.ok(a.damage.radius>.7&&a.damage.radius<.9&&b.damage.radius>3.5)
  assert.equal(fracture({...steel,kg:1},hit,initial.g),null)
  assert.equal(fracture(steel,{...hit,out:hit.speed},initial.g),null)
  assert.equal(fracture(steel,{...hit,release:hit.time+.06},initial.g),null)
  const soft={...hit,release:hit.time+.0015}
  assert.ok(fracture(steel,soft,initial.g))
  assert.equal(fracture({...steel,diameter:2},soft,initial.g),null)
  assert.equal(fracture({...steel,id:'synthetic'},hit,initial.g).radius,a.damage.radius)
  for(const b of objects.filter(x=>x!==steel&&x!==marble)){
    for(const {g} of gravities)for(const height of heights)for(const air of [false,true]){
      assert.equal(run(b,{g,height,air}).damage,null,b.name+' at '+height)
    }
  }
})

test('Higher release, stronger gravity or less drag increase reach. A low lunar release leaves no steel mark',()=>{
  for(const b of [steel,marble])for(const {g} of gravities){
    let prev=Infinity
    for(const height of heights){
      const track=run(b,{height,g}),air=run(b,{height,g,air:true})
      const r=track.damage?.radius??0
      assert.ok(r<prev||r===0&&prev===0)
      assert.ok((air.damage?.radius??0)<=r)
      prev=r
      const origin=lane(0,height,[b])
      assert.ok(origin.x-r>slab.left&&origin.x+r<slab.right)
      assert.ok(origin.z-r>slab.back&&origin.z+r<slab.front)
    }
  }
  assert.equal(run(steel,{height:10.2,g:1.62}).damage,null)
  assert.ok(run(steel,{height:10.2,g:9.80665}).damage)
  assert.ok(run(marble,{g:1.62}).damage.radius<run(marble,{g:24.79}).damage.radius)
})

test('Cracks follow exact first contact and are reversible, with deterministic chips and no leaked scene resources',()=>{
  const trial=new Trial(),drop=new Drop({},lights)
  const bodies=[steel,wood,marble]
  trial.configure({bodies,air:true})
  const [a,,b]=trial.run.tracks
  const damage=()=>drop.root.children.filter(m=>m.name==='fracture')
  drop.place(trial)
  const [s,m]=damage()
  assert.equal(damage().length,2)
  const centre=lane(2,trial.setup.height,bodies)
  close(m.position.x,centre.x);close(m.position.z,centre.z)
  close(m.scale.x,b.damage.radius)
  const sample=t=>{
    trial.seek(t);drop.move(trial)
    return damage().map(group=>[group.visible,...group.children.map(o=>[o.visible,o.material.uniforms.seconds.value])])
  }
  const blank=sample(0)
  assert.ok(!s.visible&&!m.visible)
  assert.deepEqual(sample(b.duration-1e-7),blank)
  sample(b.duration)
  assert.ok(!s.visible&&m.visible)
  sample(a.duration)
  assert.ok(s.visible&&m.visible)
  const midpoint=sample(b.duration+.17)
  assert.ok(m.children.every(o=>o.visible))
  const positions=m.children.map(o=>o.geometry.attributes.position.array.slice())
  assert.ok(m.children.every(o=>o.geometry.attributes.position.array.every(Number.isFinite)))
  sample(trial.run.stop)
  assert.ok(!m.children.at(-1).visible)
  assert.ok(s.visible&&m.visible)
  assert.deepEqual(sample(b.duration+.17),midpoint)
  assert.deepEqual(sample(0),blank)
  let disposed=0
  for(const group of damage())for(const mesh of group.children){
    for(const resource of [mesh.material,mesh.geometry])resource.addEventListener('dispose',()=>disposed++)
  }
  drop.place(trial)
  assert.equal(disposed,12)
  assert.deepEqual(positions,damage()[1].children.map(o=>o.geometry.attributes.position.array))
  trial.configure({bodies:[wood]})
  drop.place(trial)
  assert.equal(damage().length,0)
  drop.clear()
})
