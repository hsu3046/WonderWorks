import {Group,Matrix4,Vector3,Vector4,Euler} from 'three'
import {bubbles,flow} from '../src/current.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {FISH} from '../vendor/fish/fish-kit.js'
import {catalog,initial,School,tank} from '../src/stock.ts'
import {bed,decor,decorNames,Garden} from '../src/garden.ts'
const manifest=JSON.parse(readFileSync(new URL('../vendor/manifest.json',import.meta.url)))
const ids=kit=>Object.keys(manifest.items).filter(id=>manifest.items[id].kit===kit)

test('Every gallery asset matches the manifest and has valid binary framing',()=>{
  const files=Object.values(manifest.items).flatMap(item=>item.files)
  for(const {path,size} of files){
    const b=readFileSync(new URL('../public/'+path,import.meta.url))
    assert.equal(b.length,size,path)
    if(path.endsWith('.glb')){
      assert.equal(b.toString('ascii',0,4),'glTF')
      assert.equal(b.readUInt32LE(4),2)
      assert.equal(b.readUInt32LE(8),size)
      const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
      assert.ok(j.meshes.length>0,path)
      if(path.startsWith('fish/'))assert.ok(j.meshes[0].primitives[0].attributes._FIN!==undefined,path)
    }else if(path.endsWith('.webp')){
      assert.equal(b.toString('ascii',8,12),'WEBP')
      assert.equal(b.readUInt32LE(4)+8,size)
    }else JSON.parse(b)
  }
})
test('All 180 fish, two LODs per model and all 27 furnishings can be selected',()=>{
  assert.equal(catalog.length,180)
  assert.deepEqual(new Set(catalog.map(f=>f.id)),new Set(ids('fish')))
  assert.deepEqual(ids('objects'),decor)
  assert.equal(decorNames.length,27)
  const files=new Set(readdirSync(new URL('../public/fish/',import.meta.url)))
  assert.equal(files.size,720)
  for(const f of FISH)for(const suffix of ['.glb','_lo.glb'])assert.ok(files.has(f.file+suffix))
  for(const id of Object.keys(initial))assert.ok(ids('fish').includes(id))
})
function swimmer(seed){
  const uniforms={
    uSwim:{value:new Vector4()},uBend3:{value:new Vector4(0,0,0,0)},
    uSwimAmp:{value:.7},uEnv:{value:new Vector3(.02,-.08,.16)},uPower:{value:0},
  }
  return {
    point:new Vector3(Math.sin(seed)*.39,.42,Math.cos(seed)*.21),seed,height:.42,
    speed:.105,yaw:0,turn:0,bank:0,climb:0,remaining:2,
    goal:new Vector3(-.44,.42,-.21),avoidance:0,alignment:0,neighbours:0,
    fish:{
      info:{id:'cardinal'},length:.095,object:{rotation:new Euler()},setDetail(){},
      phase:0,currentSpeed:.10,thrust:1,
      mesh:{uniforms,frame:{length:.095}},
      update(dt){
        this.phase+=dt*12
        uniforms.uPower.value=0
        uniforms.uSwim.value.set(this.phase,.68,0,0)
      },
    },
  }
}
function seeded(t){
  let state=1835
  t.mock.method(Math,'random',()=>((state=1664525*state+1013904223>>>0)/4294967296))
}
test('Empty school, capacity guard, bounded paths and stationary pause',async t=>{
  seeded(t)
  const school=new School()
  school.step(.016,bed)
  await assert.rejects(school.add('cardinal',161),RangeError)
  assert.equal(school.pending,0)
  for(let i=0;i<10;i++)school.members.push(swimmer(i))
  // Place all fish before integrating the first step.
  for(const s of school.members)school.move(s,0,bed,true)
  for(let i=0;i<2000;i++){
    school.step(.033,bed)
    for(const {point:p} of school.members){
      assert.ok(Math.abs(p.x)<=tank.halfWidth-.48*.095 && Math.abs(p.z-tank.center)<=tank.halfDepth-.48*.095+1e-12 && p.y>bed(p.x,p.z) && p.y<.8)
    }
  }
  const before=school.members.map(s=>s.point.clone())
  school.step(0,bed)
  assert.deepEqual(school.members.map(s=>s.point),before)
})

test('Swim distance follows propulsion while the tail lags a turn',t=>{
  seeded(t)
  const school=new School()
  const s=swimmer(Math.PI/2)
  school.members.push(s)
  school.move(s,0,bed,true)
  const bend=s.fish.mesh.uniforms.uBend3.value
  school.step(1/60,bed)
  assert.ok(Math.abs(bend.y)>0 && bend.w===0)
  for(let i=0;i<1800;i++){
    const last=s.point.clone(),yaw=s.yaw
    school.step(1/60,bed)
    const speed=Math.hypot(s.point.x-last.x,s.point.z-last.z)*60
    assert.ok(Math.abs(speed-s.fish.currentSpeed)<.001)
    assert.ok(Math.abs(s.yaw-yaw)*60<=3.601)
    assert.ok(Math.abs(bend.w*s.fish.length)<=1.16)
  }
  assert.ok(Math.abs(bend.w)>0)
  const still=bend.clone()
  school.step(0,bed)
  assert.deepEqual(bend,still)
  s.fish.currentSpeed=0
  const {x,z}=s.point
  school.step(.05,bed)
  assert.equal(s.point.x,x)
  assert.equal(s.point.z,z)
})
test('Bubble columns share time and flow, with independent adjustable density',()=>{
  const time={value:1}
  const plume=bubbles(time)
  assert.equal(plume.material.uniforms.time,time)
  assert.equal(plume.material.uniforms.flow,flow)
  assert.equal(plume.geometry.attributes.position.count,plume.geometry.attributes.bubble.count)
  assert.equal(plume.geometry.drawRange.count*2,plume.geometry.attributes.bubble.count)
  plume.geometry.dispose()
  plume.material.dispose()
})

test('Fish pass at level trim, including slow glides and close encounters',()=>{
  const school=new School()
  const a=swimmer(0),b=swimmer(1)
  school.members.push(a,b)
  for(const [s,sign] of [[a,1],[b,-1]]){
    s.point.set(.032*sign,.42,.006*sign)
    s.yaw=-sign*Math.PI/2
    s.goal.set(-sign*.55,.42,.005)
    s.fish.currentSpeed=.024
  }
  for(let i=0;i<50;i++){
    school.step(1/30,bed)
    assert.equal(a.fish.object.rotation.x,0)
    assert.equal(b.fish.object.rotation.x,0)
    assert.equal(a.point.y,b.point.y)
  }
  assert.ok(Math.abs(a.point.z-b.point.z)>.02)
})

test('Independent headings explore both ends of the water column without nodding',t=>{
  seeded(t)
  const school=new School()
  for(let i=0;i<20;i++)school.members.push(swimmer(i))
  const range=school.members.map(()=>({min:1,max:-1}))
  let approach=0,recede=0,left=0,right=0,total=0
  for(let frame=0;frame<1800;frame++){
    const previous=school.members.map(s=>({point:s.point.clone(),pitch:s.fish.object.rotation.x}))
    school.step(1/30,bed)
    school.members.forEach((s,i)=>{
      const {x,z}=s.point,prior=previous[i]
      range[i].min=Math.min(range[i].min,z)
      range[i].max=Math.max(range[i].max,z)
      assert.ok(Math.abs(s.fish.object.rotation.x)<.093)
      assert.ok(Math.abs(s.fish.object.rotation.x-prior.pitch)<.006)
      const dx=x-prior.point.x,dz=z-prior.point.z
      if(Math.abs(dz)>Math.abs(dx))dz>0?approach++:recede++
      else dx>0?right++:left++
      total++
    })
  }
  assert.ok(Math.min(approach,recede,left,right)/total>.13)
  const span=2*(tank.halfDepth-.48*.095)
  assert.ok(range.filter(r=>r.max-r.min>.57*span).length>=15)
})

test('Projected size switches fins with hysteresis and focus overrides distance',()=>{
  const school=new School(),s=swimmer(1)
  school.members.push(s)
  s.point.z=0
  const view=new Matrix4().makeTranslation(0,0,-1)
  const calls=[]
  s.fish.setDetail=level=>calls.push(level)
  s.fins={enabled:{value:1},layers:[{visible:true}]}
  for(const pixels of [90,118,132,115,100]){
    school.updateDetail(undefined,pixels/s.fish.length,view,1)
    const high=calls.at(-1)==='high'
    assert.equal(s.fins.layers[0].visible,high)
    assert.equal(s.fins.enabled.value,Number(high))
  }
  school.updateDetail(s,100,view,1)
  school.updateDetail(swimmer(0),2600,view,1.4)
  assert.deepEqual(calls,['low','high','low','high','low'])
})

test('Moving and removing a rock updates the shared shadow and obstacle height',()=>{
  const g=new Garden()
  const rock={id:'r2',model:new Group(),size:new Vector3(.2,.25,.2),scale:1}
  g.items.push(rock)
  g.position(rock,0,0,1,0)
  g.contact()
  const geometry=g.shadows.geometry
  assert.ok(g.floor(0,0)>bed(0,0)+.2)
  g.position(rock,.5,0,1,Math.PI/2)
  g.contact()
  assert.equal(g.shadows.geometry,geometry)
  assert.ok(Math.abs(geometry.boundingSphere.center.x-.5)<.001)
  assert.equal(g.floor(0,0),bed(0,0))
  assert.ok(g.floor(.5,0)>bed(.5,0)+.2)
  g.remove(rock)
  assert.equal(g.floor(.5,0),bed(.5,0))
  assert.equal(g.shadows.geometry.attributes.position.count,0)
})
