// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,MeshBasicMaterial,Raycaster,Vector3 as V} from 'three'
import {Camera} from '../src/camera.ts'
import {eyeLevel,stations} from '../src/observer.ts'
import {WalkMap,Walk} from '../src/walk.ts'
import {grounds} from '../src/art/grounds.ts'
import {crowd} from '../src/art/visitors.ts'
import {district} from '../src/art/city.ts'
import {precinct} from '../src/art/surroundings.ts'
import {trees} from '../src/art/trees.ts'
import {Drop} from '../src/art/drop.ts'
import {Trial,objects,heights} from '../src/physics.ts'
import {lastFeather} from '../src/telephoto.ts'
import {lane} from '../src/placement.ts'

globalThis.matchMedia=()=>({matches:false})
const fields={sun:{value:new V(.669,1.039,.711).normalize()}}
const close=(x,y,e=1e-7)=>assert.ok(Math.abs(x-y)<e,x+' differs from '+y)
const map=new WalkMap(...grounds(),crowd(),precinct(),district(),trees({fields}).wood.geometry)
test('Held arrows integrate smoothly across frame rates with no repeat events, even while time is stopped',()=>{
  for(const view of ['ground','top','square','sky','follow']){
    const bearings=[]
    for(const fps of [20,30,60,120,144]){
      const {rig,trial}=prepare(view)
      const start=rig.bearing
      rig.steer(1,0)
      let previous=start
      for(let j=0;j<fps;j++){
        if(j%3===0)rig.steer(1,0)
        rig.update(1/fps)
        assert.ok(rig.moving&&rig.bearing<previous)
        previous=rig.bearing
      }
      rig.steer(0,0)
      for(let j=0;rig.moving&&j<fps;j++)rig.update(1/fps)
      assert.ok(!rig.moving)
      assert.equal(trial.time,0)
      assert.ok(start-rig.bearing>1&&start-rig.bearing<1.3)
      bearings.push(start-rig.bearing)
    }
    for(const angle of bearings)close(angle,bearings[0])
  }
})

test('Very short taps, diagonal look, cancellation and optical fine control use the same real time scale',()=>{
  const {rig}=prepare()
  function tap(){
    const start=rig.bearing
    rig.steer(-1,0);rig.steer(0,0)
    for(let j=0;j<40;j++)rig.update(.016)
    assert.ok(!rig.moving)
    return rig.bearing-start
  }
  const amount=tap()
  assert.ok(amount>.02&&amount<.032)
  rig.magnify(-2)
  for(let j=0;j<50;j++)rig.update(.02)
  assert.ok(tap()<amount*.35)
  rig.select('ground',true);rig.update(0)
  const start=rig.bearing
  const pitch=()=>-Math.asin(rig.lens.getWorldDirection(new V()).y)
  const tilt=pitch()
  rig.steer(1,1)
  for(let j=0;j<12;j++)rig.update(.016)
  close(start-rig.bearing,pitch()-tilt)
  const after=rig.bearing
  rig.cancelInput();rig.update(.1)
  close(after,rig.bearing)
  assert.ok(!rig.moving)
  rig.steer(-1,0);rig.select('top',true);rig.update(.1)
  assert.ok(!rig.moving)
})
function prepare(view='ground'){
  const trial=new Trial(),rig=new Camera(trial)
  trial.configure({air:true})
  rig.walk.map=map
  rig.resize(390,844)
  rig.frame={left:0,top:55,bottom:631}
  rig.select(view,true)
  rig.update(0)
  return {rig,trial}
}

test('A pedestrian follows the real paving, respects walls and cannot jump through the tower',()=>{
  const w=new Walk()
  w.map=map
  assert.equal(map.open(0,0),false)
  assert.equal(map.open(400,400),false)
  assert.equal(w.goTo(NaN,NaN),false)
  for(const [x,z] of [[0,20],[6,19.3],[10,27],[-32,20]]){
    w.home()
    assert.ok(w.goTo(x,z))
    for(let j=0;w.moving&&j<800;j++){
      w.update(.033,.35)
      assert.ok(map.open(w.eye.x,w.eye.z))
      close(w.eye.y-map.elevation(w.eye.x,w.eye.z),eyeLevel)
    }
    assert.ok(!w.moving)
    close(w.eye.x,x);close(w.eye.z,z)
  }
  // Destinations themselves are open. A line to them crosses a barrier.
  for(const [x,z] of [[0,-26],[-90,-3],[-19,25]]){
    w.home()
    assert.ok(w.goTo(x,z))
    w.update(.016,0,true)
    assert.ok(!w.moving)
    assert.ok(map.open(w.eye.x,w.eye.z))
    assert.ok(Math.hypot(w.eye.x-x,w.eye.z-z)>4)
    if(!x)assert.ok(w.eye.z>11.6&&w.eye.z<12)
  }
  // Also approach the bollards from the inner end of the old stone walk.
  w.home();w.eye.set(-1.1,eyeLevel-.021,29.96)
  assert.ok(w.goTo(-19,31));w.update(.016,0,true)
  assert.ok(map.open(w.eye.x,w.eye.z)&&Math.hypot(w.eye.x+19,w.eye.z-31)>4)
  w.home();w.slide(0,130);w.update(.1,0,true)
  assert.ok(w.eye.z>11.5)
})
test('The marble casts a walkable shadow aloft but blocks passage after landing, including direct time jumps',()=>{
  const {rig,trial}=prepare()
  trial.configure({bodies:[objects[7]]})
  const at=lane(0,trial.setup.height,trial.setup.bodies)
  const distance=()=>{
    const p=trial.run.tracks[0].motion.at(trial.time)
    return Math.hypot(rig.walk.eye.x-at.x-p.x,rig.walk.eye.z-at.z-p.z)
  }
  rig.walkTo(at.x,at.z)
  for(let i=0;i<190;i++)rig.update(.02)
  close(distance(),0)
  trial.seek(trial.run.stop);rig.update(0)
  close(distance(),1.24)
  close(rig.walk.eye.y,eyeLevel)
  rig.walkTo(at.x,at.z)
  for(let i=0;i<70;i++)rig.update(.02)
  assert.ok(distance()>=1.24-1e-7)
  trial.reset();rig.update(0)
  rig.walkTo(at.x,at.z)
  for(let i=0;i<50;i++)rig.update(.02)
  close(distance(),0)
})

test('Walking is independent of frame rate and pitch, with normalised diagonal speed and no stuck input',()=>{
  for(const direction of [[0,1],[1,0],[1,1],[-1,-1]]){
    const destinations=[]
    for(const fps of [20,60,120]){
      const {rig,trial}=prepare()
      rig.reduced.matches=true
      rig.orbit(0,-2200);rig.update(.03)
      assert.ok(rig.lens.getWorldDirection(new V()).y>.9999)
      const eye=rig.walk.eye
      rig.drive(...direction)
      for(let i=0;i<fps;i++)rig.update(1/fps)
      close(Math.hypot(eye.x-stations.ground.x,eye.z-stations.ground.z),2.55)
      const frozen=eye.clone()
      rig.cancelInput();rig.update(.1)
      close(eye.distanceTo(frozen),0)
      assert.ok(!rig.moving)
      destinations.push(eye.clone())
      assert.equal(trial.time,0)
    }
    for(const p of destinations)close(p.distanceTo(destinations[0]),0)
  }
})

test('Manual ground gaze spans 360 degrees and both poles, independent of seek and automatic tracking',()=>{
  const {rig,trial}=prepare()
  rig.reduced.matches=true
  rig.orbit(0,3000);rig.update(.03)
  assert.ok(rig.lens.getWorldDirection(new V()).y<-.9999)
  const bearing=rig.bearing
  for(let n=0;n<20;n++){rig.orbit(-85,0);rig.update(.03)}
  assert.ok(rig.bearing-bearing>2*Math.PI)
  const direction=rig.lens.getWorldDirection(new V())
  rig.reduced.matches=false
  for(const t of [1.5,12,trial.run.stop,0,13]){
    trial.seek(t);rig.update(.04)
    assert.equal(rig.subject,-1)
    close(rig.lens.getWorldDirection(new V()).distanceTo(direction),0)
    close(rig.lens.position.distanceTo(stations.ground),0)
  }
  rig.select('ground');rig.update(.03)
  assert.ok(!rig.manual)
  assert.equal(rig.subject,-1)
})

test('Telephoto follows the actual 22 cm mesh from both stations without enlarging it or flying the observer',()=>{
  const drop=new Drop({},{surface:new MeshBasicMaterial(),fields})
  for(const view of ['ground','top']){
    const {rig,trial}=prepare(view)
    drop.place(trial)
    rig.models=drop.bodies
    const feather=drop.bodies[2],p=feather.geometry.attributes.position
    rig.lock(2)
    for(let i=0;i<32;i++)rig.update(1/60)
    assert.equal(rig.optical,1)
    let min=Infinity,max=0,drift=0
    const q=new V()
    for(let i=0;i<=120;i++){
      trial.seek(trial.run.stop*i/120);drop.move(trial);rig.update(.01)
      close(rig.lens.position.distanceTo(stations[view]),0)
      close(feather.scale.x,.22);close(feather.scale.y,.22);close(feather.scale.z,.22)
      const centre=feather.position.clone().project(rig.lens)
      const offset=Math.hypot(centre.x*195,((1-centre.y)*844-rig.frame.top-rig.frame.bottom)/2)
      if(i===0||trial.landed)close(offset,0)
      drift=Math.max(drift,offset)
      let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
      for(let j=0;j<p.count;j+=3){
        q.fromBufferAttribute(p,j).applyMatrix4(feather.matrix).project(rig.lens)
        const x=(1+q.x)*195,y=(1-q.y)*422
        assert.ok(x>0&&x<390&&y>rig.frame.top&&y<rig.frame.bottom&&Math.abs(q.z)<1)
        left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom)
      }
      const span=Math.hypot(right-left,bottom-top)
      min=Math.min(min,span);max=Math.max(max,span)
    }
    assert.ok(min>58&&max<176,view+' span '+min+'–'+max)
    assert.ok(drift>16&&drift<75,view+' glide '+drift)
    rig.lock(2);rig.update(.01)
    assert.equal(rig.subject,-1)
    assert.equal(rig.optical,0)
  }
  drop.clear()
})

test('Lock survives translation, unlock restores the wide gaze at the new location and drag releases the lens',()=>{
  const {trial,rig}=prepare()
  rig.reduced.matches=true
  rig.orbit(-37,146);rig.update(.02)
  const direction=rig.lens.getWorldDirection(new V()),fov=rig.lens.fov
  rig.lock(2);rig.update(.02)
  const locked=rig.lens.fov
  rig.drive(1,0)
  for(let i=0;i<14;i++)rig.update(.05)
  rig.drive(0,0)
  assert.equal(rig.subject,2)
  // Three.js measures vertical FOV, while the portrait frame is width-limited.
  assert.ok(locked<fov/50)
  close(rig.lens.fov,locked,.02)
  const eye=rig.lens.position.clone()
  assert.ok(eye.distanceTo(stations.ground)>1.7)
  rig.lock(2);rig.update(.03)
  close(rig.lens.position.distanceTo(eye),0)
  close(rig.lens.getWorldDirection(new V()).distanceTo(direction),0)
  close(rig.lens.fov,fov)
  rig.lock(1);rig.update(.02)
  rig.orbit(35,-22);rig.update(.02)
  assert.equal(rig.subject,-1)
  assert.ok(rig.manual)
  rig.select('ground');rig.update(.03)
  close(rig.lens.position.distanceTo(stations.ground),0)
  assert.equal(trial.time,0)
})

test('Changing station or releasing the lens and then walking in one animation frame keeps the wide view',()=>{
  for(const from of ['top','ground']){
    const {trial,rig}=prepare(from)
    trial.seek(2.25);rig.update(.01)
    const wide=prepare('ground')
    wide.trial.seek(trial.time);wide.rig.update(.01)
    const startFov=rig.lens.fov
    rig.lock(2)
    for(let i=0;i<60;i++)rig.update(.01)
    assert.equal(rig.optical,1)
    assert.ok(rig.lens.fov<startFov/10)
    if(from==='top')rig.select('ground')
    else rig.lock(2)
    rig.drive(1,0);rig.update(.03)
    close(rig.lens.fov,wide.rig.lens.fov)
    close(rig.lens.getWorldDirection(new V()).distanceTo(wide.rig.lens.getWorldDirection(new V())),0)
    close(rig.lens.position.distanceTo(stations.ground),2.55*.03,.00001)
    assert.equal(rig.subject,-1)
  }
})

test('The real boom, collars and jaws leave the quill visible from both stations at every height and slot',()=>{
  const trial=new Trial(),surface=new MeshBasicMaterial({side:DoubleSide})
  const drop=new Drop({},{surface,fields})
  const ray=new Raycaster(),vertex=new V(),direction=new V()
  for(const height of heights)for(let slot=0;slot<4;slot++)for(const extra of [objects[3],objects[7]]){
    const bodies=[objects[0],objects[1],extra]
    bodies.splice(slot,0,objects[2])
    trial.configure({bodies,air:true,height})
    drop.place(trial)
    const quill=drop.bodies[slot],positions=quill.geometry.attributes.position
    const hardware=drop.root.children.filter(m=>m.isGroup&&m.name!=='fracture'||m.material===surface||m.name==='marble')
    assert.ok(hardware.length>=13)
    for(const time of [0,.12,.22,.4]){
      trial.seek(time);drop.move(trial);drop.root.updateMatrixWorld()
      for(const [view,eye] of Object.entries(stations)){
        let blocked=0,count=0
        for(let n=0;n<positions.count;n+=23){
          vertex.fromBufferAttribute(positions,n).applyMatrix4(quill.matrixWorld)
          direction.subVectors(vertex,eye)
          ray.far=direction.length()-.00005
          ray.set(eye,direction.normalize())
          if(ray.intersectObjects(hardware,true).length)blocked++
          count++
        }
        assert.ok(blocked/count<.05,JSON.stringify({view,height,slot,time,blocked,count,extra:extra.id}))
      }
    }
  }
  drop.clear();surface.dispose()
})

test('Automatic observation waits for every rebound, respects manual movement and reduced motion, and never changes the clock',()=>{
  for(const view of ['square','ground','top']){
    const {trial,rig}=prepare(view)
    const end=Math.max(...trial.run.tracks.slice(0,2).map(t=>t.motion.stop))
    trial.seek(end+.2);rig.update(.1)
    assert.equal(rig.subject,-1)
    trial.seek(end+1.1);rig.update(.1)
    assert.ok(rig.optical>0&&rig.optical<1)
    trial.seek(13);rig.update(.1)
    assert.equal(rig.subject,2)
    assert.equal(rig.optical,1)
    const before=rig.lens.fov
    rig.magnify(-.15);rig.update(.1)
    assert.equal(rig.subject,2)
    assert.ok(rig.lens.fov<before)
    rig.unfocus();rig.update(.1)
    assert.equal(rig.subject,-1)
    assert.equal(trial.measured,13)
    rig.reduced.matches=true;rig.select(view,true);rig.update(.1)
    assert.equal(rig.subject,-1)
    trial.configure({air:false});trial.seek(trial.run.stop)
    assert.equal(lastFeather(trial),null)
    trial.configure({air:true,bodies:objects.slice(0,2)});trial.seek(trial.run.stop)
    assert.equal(lastFeather(trial),null)
  }
})
