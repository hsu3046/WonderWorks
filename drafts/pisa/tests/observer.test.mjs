// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {eyeLevel,stations,observer} from '../src/observer.ts'
import {heights,Trial,objects} from '../src/physics.ts'
import {tower} from '../src/art/tower.ts'
import {grounds} from '../src/art/grounds.ts'
import {crowd} from '../src/art/visitors.ts'
import {lane,lean,heightAnchor} from '../src/placement.ts'

test('Belfry and ground views turn and zoom about fixed eye points at every release height',()=>{
  const trial=new Trial()
  const frame={width:1280,height:800,top:20,bottom:730,left:365}
  for(const [id,eye] of Object.entries(stations))for(const height of heights)for(const air of [false,true]){
    assert.ok(Number.isFinite(heightAnchor(height)))
    trial.configure({height,air,bodies:objects.slice(0,4)})
    for(const t of [0,trial.run.first*.66,trial.run.first,trial.run.duration]){
      trial.seek(t)
      for(const [pan,tilt,zoom] of [[0,0,0],[1.1,.23,-1.5],[-.4,-.27,.5]]){
        const pose=observer(id,trial,frame,pan,tilt,zoom)
        const position=new Vector3().setFromSphericalCoords(pose.r,Math.PI/2-pose.tilt,pose.yaw).add(pose.point)
        assert.ok(eye.distanceTo(position)<1e-10)
        const horizontal=2*Math.atan(Math.tan(pose.fov*Math.PI/360)*frame.width/frame.height)*180/Math.PI
        assert.ok(pose.fov>5&&horizontal<=72.00001)
        if(!pan&&t===0&&height===heights[0]){
          // The release is almost level with the belfry eye. Look down
          // just enough to include the cords, then follow it to the paving.
          if(id==='top')assert.ok(pose.tilt>0&&pose.tilt<pose.fov*Math.PI/360+.1)
          else assert.ok(pose.tilt<-Math.PI/4)
        }
        if(id==='top'&&!pan&&t===trial.run.duration)assert.ok(pose.tilt>Math.PI/3)
      }
    }
  }
})

test('Both observers can see the landing strip beyond the lower gallery, the rail and people',()=>{
  const material=new MeshBasicMaterial({side:DoubleSide})
  const world=[tower(),...grounds(),crowd()].map(g=>new Mesh(g,material))
  world[0].rotation.x=lean
  world.forEach(m=>m.updateMatrixWorld())
  const groundRay=new Raycaster(stations.ground,new Vector3(0,-1,0))
  const foot=groundRay.intersectObject(world[1])[0]
  assert.ok(Math.abs(stations.ground.y-foot.point.y-eyeLevel)<1e-7)
  for(const [id,eye] of Object.entries(stations))for(let i=0;i<5;i++){
    const {x,z}=i===4?lane(0,heights[0],[objects.at(-1)]):lane(i,heights[0])
    for(const h of [0,...heights]){
      const d=new Vector3(x,h,z).sub(eye)
      const ray=new Raycaster(eye,d.clone().normalize(),.001,d.length()-.001)
      const hit=ray.intersectObjects(world)[0]
      assert.ok(!hit,JSON.stringify({id,i,h,hit:hit?.point.toArray()}))
    }
  }
})
