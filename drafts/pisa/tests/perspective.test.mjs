// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshBasicMaterial,Raycaster,Vector2,Vector3 as V} from 'three'
import {Camera,views} from '../src/camera.ts'
import {Trial,objects,gravities,heights} from '../src/physics.ts'
import {Drop} from '../src/art/drop.ts'
import {lane} from '../src/placement.ts'

globalThis.matchMedia=()=>({matches:false})
const degrees=a=>a*180/Math.PI
const screens=[[1440,900,364,20,821],[390,844,0,64,635],[844,390,364,9,338],[3440,1440,371,27,1355]]
const gate=({lens})=>2*degrees(Math.atan(Math.tan(lens.fov*Math.PI/360)*Math.max(1,lens.aspect)))
function resize(rig,[width,height,left,top,bottom]){
  rig.resize(width,height)
  rig.frame={left,top,bottom}
}
function setup(screen=screens[0]){
  const trial=new Trial(),rig=new Camera(trial)
  trial.configure({air:true,bodies:[0,1,2,7].map(i=>objects[i])})
  resize(rig,screen)
  return {trial,rig}
}

test('The long edge stays at 64 degrees during a split fall, a drag and a screen rotation',()=>{
  for(const view of ['ground','top']){
    const {rig,trial}=setup()
    rig.select(view,true)
    for(const t of [0,1.7,3.1,3.378,3.46,4.38,5,6.12]){
      trial.seek(t);rig.update(0)
      assert.ok(Math.abs(gate(rig)-64)<1e-6)
    }
    const before=rig.lens.projectionMatrix.clone()
    rig.steer(1,0);rig.update(0)
    assert.ok(rig.lens.projectionMatrix.equals(before),'taking control preserves the lens')
    rig.cancelInput()
    for(const screen of screens){
      resize(rig,screen)
      for(const clean of [false,true]){
        rig.clean=clean;rig.orbit(12,14);rig.update(.032)
        assert.ok(Math.abs(gate(rig)-64)<1e-6)
      }
    }
    rig.reduced.matches=true
    rig.magnify(12);rig.update(.02)
    assert.ok(Math.abs(gate(rig)-72)<1e-6)
    rig.magnify(-.12);rig.update(.02)
    assert.ok(gate(rig)<69,'zoom reverses immediately at the stop')
  }
})

test('No floating, fixed or locked view can zoom out past the long-edge stop',()=>{
  for(const screen of screens){
    const {rig,trial}=setup(screen)
    trial.seek(3.42)
    rig.reduced.matches=true
    for(const view of views)for(const focus of [-1,3]){
      rig.select(view,true,focus)
      rig.update(0);rig.magnify(14)
      for(let i=0;i<24;i++){
        if(focus<0)rig.orbit(113,4)
        rig.update(.02)
        assert.ok(gate(rig)<=72.00001,view+' '+gate(rig))
      }
    }
  }
})

test('An upward look keeps straight edges straight and reduces vertical convergence on both sides',()=>{
  for(const screen of screens){
    const {rig}=setup(screen),{lens}=rig
    rig.select('ground',true);rig.manualLook()
    rig.pitch=-Math.PI/6;rig.yaw=-.04;rig.update(0)
    for(const x of [-.9,.9]){
      const from=new V(x,-.8,.5).unproject(lens).sub(lens.position).normalize().multiplyScalar(14).add(lens.position)
      const points=[0,1,2].map(y=>from.clone().add(new V(0,y,0)).project(lens))
      const [a,b,c]=points
      const lean=degrees(Math.atan2(Math.abs(a.x-c.x)*rig.width,Math.abs(a.y-c.y)*rig.height))
      assert.ok(lean<13,'edge lean '+lean)
      assert.ok(Math.abs((a.x-b.x)*(b.y-c.y)-(b.x-c.x)*(a.y-b.y))<1e-10)
    }
  }
})

test('Near-field marble stays round across the screen and the picking ray hits the rendered surface',()=>{
  const {trial,rig}=setup([1440,780,364,17,706])
  const fields={sun:{value:new V(.669,1.039,.711).normalize()}}
  const drop=new Drop({},{surface:new MeshBasicMaterial(),fields})
  const ray=new Raycaster()
  trial.seek(trial.run.stop);drop.place(trial);drop.root.updateMatrixWorld()
  const ball=drop.bodies[3],vertices=ball.geometry.attributes.position
  assert.deepEqual(ball.scale.toArray(),[2,2,2])
  rig.select('ground',true);rig.manualLook()
  for(const [distance,pan,limit] of [[3.55,0,1.005],[3.8,.22,1.04],[5.1,.30,1.065],[6.4,.4,1.11]]){
    for(const sign of [-1,1]){
      const {lens}=rig
      rig.walk.eye.copy(ball.position).add(new V(-.6*distance,.634,.8*distance))
      rig.yaw=Math.atan2(-.6,.8)+sign*pan
      rig.pitch=Math.atan2(.634,distance);rig.update(0)
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
      const p=new V()
      for(let i=0;i<vertices.count;i++){
        p.fromBufferAttribute(vertices,i).applyMatrix4(ball.matrixWorld).project(lens)
        x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)
      }
      const ratio=(x1-x0)*rig.width/((y1-y0)*rig.height)
      assert.ok(Math.max(ratio,1/ratio)<limit,JSON.stringify({distance,pan,sign,ratio}))
      assert.ok(Math.max(-x0,x1,-y0,y1)<1,'complete silhouette')
      const centre=ball.position.clone().project(lens)
      ray.setFromCamera(new Vector2(centre.x,centre.y),lens)
      assert.ok(ray.ray.distanceToPoint(ball.position)<1e-8)
      assert.equal(ray.intersectObject(ball)[0].object,ball)
    }
  }
  drop.clear()
})

test('Every first impact lands inside the observed area across gravities, heights and aspect ratios',()=>{
  const {trial,rig}=setup()
  for(const {g} of gravities)for(const height of heights)for(const air of [true,false]){
    trial.configure({height,g,air})
    for(const screen of screens)for(const view of ['ground','top']){
      resize(rig,screen);rig.select(view,true)
      for(const [i,track] of trial.run.tracks.entries()){
        const at=lane(i,height,trial.setup.bodies)
        trial.seek(track.duration);rig.update(0)
        const {x,z}=track.motion.at(trial.time)
        const p=new V(at.x+x,track.body.halfHeight,at.z+z).project(rig.lens)
        const u=(1+p.x)*rig.width/2,v=(1-p.y)*rig.height/2
        const {left,top,bottom}=rig.frame
        assert.ok(Math.min(u-left,rig.width-u,v-top,bottom-v)>10&&Math.abs(p.z)<1,
          JSON.stringify({g,height,air,view,screen,i,u,v}))
      }
    }
  }
})

test('The head follows the drop smoothly and gives the same view on a backwards seek',()=>{
  for(const screen of screens)for(const view of ['top','ground']){
    const {trial,rig}=setup(screen)
    rig.select(view,true)
    let last
    const samples=[]
    for(let j=0;j<=420;j++){
      trial.seek(j/60);rig.update(1/60)
      const dir=rig.lens.getWorldDirection(new V())
      if(last)assert.ok(degrees(last.angleTo(dir))*60<95,'fast head movement at '+j/60)
      samples.push(dir);last=dir
    }
    for(let i=400;i>=0;i-=25){
      trial.seek(i/60);rig.update(.013)
      assert.ok(rig.lens.getWorldDirection(new V()).distanceTo(samples[i])<1e-8)
    }
  }
})
