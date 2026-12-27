// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import test from 'node:test'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {heights,objects,Trial} from '../src/physics.ts'
import {lane,lean} from '../src/placement.ts'
import {grounds} from '../src/art/grounds.ts'
import {crowd} from '../src/art/visitors.ts'
import {tower} from '../src/art/tower.ts'
import {Drop} from '../src/art/drop.ts'
import {csv,chart,cursorTime,outcome} from '../src/measure.ts'

test('The crossing behind the falling paper has one front-facing walk surface per sample',()=>{
  const [paving]=grounds()
  const mesh=new Mesh(paving,new MeshBasicMaterial())
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  for(let i=0;i<28;i++)for(let j=0;j<39;j++){
    ray.ray.origin.set(4.029+.19*j,2,28.053+.266*i)
    const tiles=ray.intersectObject(mesh).filter(hit=>hit.point.y>-.09)
    assert.equal(tiles.length,1,JSON.stringify(ray.ray.origin))
  }
})

test('Regular plumb lines and the full 2 m stone clear people, ledges and rails at every height',()=>{
  const mat=new MeshBasicMaterial({side:DoubleSide})
  const meshes=[tower(),...grounds(),crowd()].map(g=>new Mesh(g,mat))
  meshes[0].rotation.x=lean
  for(const m of meshes)m.updateMatrixWorld()
  const ray=new Raycaster()
  for(const h of heights)for(let i=0;i<5;i++){
    const {x,z}=i===4?lane(0,h,[objects.at(-1)]):lane(i,h)
    const n=i===4?24:8
    for(let k=0;k<=n;k++){
      const angle=k*2*Math.PI/n,r=k===n?0:i===4?1.04:.185
      ray.set(new Vector3(x+r*Math.cos(angle),h,z+r*Math.sin(angle)),new Vector3(0,-1,0))
      const hit=ray.intersectObjects(meshes,false)[0]
      assert.ok(hit&&Math.abs(hit.point.y)<.00001,JSON.stringify({h,i,k,height:hit?.point.y}))
    }
  }
})
test('Visible mesh clears the pavement by the computed distance in air, vacuum, and on first contact',()=>{
  const trial=new Trial()
  const model=new Drop({},{surface:new MeshBasicMaterial(),fields:{sun:{value:new Vector3(.669,1.039,.711)}}})
  const tmp=new Vector3()
  for(const air of [false,true])for(let start=0;start<8;start+=4){
    trial.configure({air,bodies:objects.slice(start,start+4)})
    model.place(trial)
    for(const t of [0,.484,2.119,...trial.run.tracks.flatMap(t=>[t.duration,t.duration+.00015,t.motion.contacts[0].apex,t.motion.stop]),trial.run.duration+.1,trial.run.stop]){
      trial.seek(t);model.move(trial);model.root.updateMatrixWorld()
      for(const [i,mesh] of model.bodies.entries()){
        const pos=mesh.geometry.attributes.position
        let bottom=Infinity
        for(let j=0;j<pos.count;j++)bottom=Math.min(bottom,tmp.fromBufferAttribute(pos,j).applyMatrix4(mesh.matrixWorld).y)
        const intended=trial.run.tracks[i].motion.at(trial.time).height
        assert.ok(Math.abs(intended-bottom)<1e-7,mesh.name+' '+intended+' != '+bottom)
      }
    }
  }
  model.clear()
  assert.equal(model.root.children.length,0)
})
test('Each measurement series ends on the exact first contact, ahead of all rebounds',()=>{
  const trial=new Trial()
  trial.configure({air:true,bodies:objects.slice(4)})
  const rows=csv(trial).trim().split('\r\n').slice(1).map(s=>s.split(','))
  for(const track of trial.run.tracks){
    const events=rows.filter(r=>r[1]===track.body.name&&r[11]==='impact')
    assert.equal(events.length,1)
    const row=events[0]
    assert.ok(Math.abs(+row[0]-track.duration)<1e-8)
    assert.ok(Math.abs(+row[9]-track.impact)<1e-7)
    assert.equal(+row[8],0)
    assert.equal(rows.filter(r=>r[1]===track.body.name).at(-1),row)
    assert.ok(!rows.some(r=>r[11]==='rest'))
  }
})
test('Chart, summary and time cursor reflect the same clock and do not change playback',()=>{
  const trial=new Trial()
  for(const air of [false,true]){
    trial.configure({air})
    trial.toggle();trial.advance(1)
    const summary=outcome(trial)
    assert.ok(summary.title.includes(air?'쇠공':'동시'))
    for(const q of [0,1,2]){
      const data=chart(trial,q)
      assert.doesNotMatch(data.html,/NaN|undefined|Infinity/)
      assert.equal(data.at(1).readings.length,3)
      assert.ok(data.at(trial.run.first+.1).readings[0].includes('착지'))
    }
    assert.equal(trial.time,1);assert.ok(trial.playing)
  }
})


test('A rounded range endpoint reaches the same impact as the simulation clock',()=>{
  const trial=new Trial()
  for(const height of heights)for(const air of [false,true]){
    trial.configure({height,air})
    for(const track of trial.run.tracks){
      const t=track.duration
      const rounded=Number(t.toPrecision(15))
      assert.equal(cursorTime(rounded,trial.run),t)
      assert.equal(cursorTime(t-1e-8,trial.run),t-1e-8)
    }
    trial.seek(cursorTime(Number(trial.run.duration.toPrecision(15)),trial.run))
    assert.equal(trial.landed,true)
    assert.equal(trial.measured,trial.run.duration)
    assert.equal(trial.state,'paused')
    trial.seek(cursorTime(Number(trial.run.stop.toPrecision(15)),trial.run,trial.run.stop))
    assert.equal(trial.state,'done')
  }
})
