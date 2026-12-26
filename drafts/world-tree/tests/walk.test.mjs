// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Vector3 as V} from 'three';
import {View} from '../src/flight.ts';
import {flock} from '../src/flyway.ts';
import {creatures} from '../src/habitat.ts';
import {sights,lookout} from '../src/lookout.ts';
import {ground,TOP,trailX} from '../src/land.ts';
import {distanceAt,entry,eyeHeight,foot,onFoot,pace,routeLength,stride,Walk,zAt} from '../src/trail.ts';
import {film,fullDuration,traverse} from '../src/cinema.ts';

const close=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' differs from '+b);
const angles=pose=>pose.subject.clone().sub(pose.eye).normalize();
test('the snow route is invertible and holds a human eye height through bends and gradients',()=>{
  assert.ok(routeLength>228&&routeLength<229);
  close(zAt(-100),entry);close(zAt(900),foot);
  close(distanceAt(entry+1),0);close(distanceAt(foot-30),routeLength);
  let last=onFoot(0,16/9);
  for(let i=0;i<=Math.ceil(routeLength/pace*60);i++){
    const m=Math.min(routeLength,pace*i/60),z=zAt(m);
    close(distanceAt(z),m);
    const pose=onFoot(m,16/9),{eye}=pose;
    close(eye.z,z);
    close(eye.x,trailX(z),.0281);
    close(eye.y-ground(eye.x,z),eyeHeight,.0191);
    assert.ok(eye.distanceTo(last.eye)<.032);
    assert.ok(angles(pose).angleTo(angles(last))*60*180/Math.PI<13);
    last=pose;
  }
  const star=new V(0,TOP,0);
  assert.ok(angles(last).angleTo(star.sub(last.eye))<.09);
});
test('steps track distance, stopping and seeking never replay missed steps',()=>{
  const w=new Walk();
  for(let i=1;i<60*140;i++)w.advance(1/60,false,1.5);
  assert.ok(w.end&&!w.auto&&!w.moving);
  close(w.fraction,1);
  assert.equal(w.footfalls,Math.floor(routeLength/stride));
  w.resume();close(w.distance,0);assert.equal(w.auto,true);
  w.seek(62);const n=w.footfalls;
  const {eye}=w.advance(0,true,1.5);
  close(eye.y-ground(eye.x,eye.z),eyeHeight);
  assert.equal(w.footfalls,n);
  w.key('KeyS',true);
  for(let i=0;i<60;i++)w.advance(1/60,false,1.5);
  close(w.distance,62-pace);
  w.release();w.key('KeyW',true);w.key('Shift',true);w.key('KeyD',true);
  for(let i=0;i<60;i++)w.advance(1/60,false,1.5);
  close(w.distance,62+1.35*pace);close(w.side,.84);
  w.halt();assert.equal(w.moving,false);
  const stop=w.distance;
  w.key('KeyW',true);w.key('KeyW',false);
  for(let i=0;i<60;i++)w.advance(1/60,false,1.5);
  close(w.distance,stop+.23);
  w.wheel(1e5,true);assert.ok(w.end);
  w.wheel(-1e5,true);close(w.distance,0);
});
test('walking, running, strafing and looking stay independent at 24–120 Hz',()=>{
  for(const fps of [24,60,120]){
    const view=new View(new V());
    view.size(1.6);view.enter(45);view.update(0,0,false);
    const {walk,camera}=view;
    const yaw=camera.rotation.y,pitch=camera.rotation.x;
    walk.key('KeyW',true);walk.key('Shift',true);walk.key('KeyD',true);
    view.arrow('ArrowLeft',true);view.arrow('ArrowUp',true);
    for(let i=0;i<fps/2;i++){
      if(i%4===0)view.arrow('ArrowLeft',true);
      view.update(i/fps,1/fps,false);
    }
    assert.ok(walk.distance>46.65&&walk.distance<47.02);
    assert.ok(walk.side>.7&&walk.side<=.84);
    assert.ok(camera.rotation.y-yaw>.65&&camera.rotation.x-pitch>.46);
    view.arrow('ArrowLeft',false);view.arrow('ArrowUp',false);
    walk.key('KeyD',false);walk.key('Shift',false);
    view.turn(-.21,.1);view.scale(1.3);
    for(let i=0;i<fps;i++)view.update(i/fps,1/fps,false);
    const held=walk.distance;
    assert.ok(held>47.9&&held<48.25&&walk.side<0);
    close(camera.rotation.y-yaw,.049+.79-.21,.001);
    close(camera.rotation.x-pitch,.037+.585+.1,.001);
    view.arrow('ArrowRight',true);view.releaseKeys();
    view.update(2,0,false);
    const stop=camera.rotation.y;
    for(let i=0;i<fps;i++)view.update(2+i/fps,1/fps,false);
    close(walk.distance,held);close(camera.rotation.y,stop);
    view.arrow('ArrowRight',true);walk.key('KeyS',true);
    for(let i=0;i<fps;i++)view.update(3+i/fps,1/fps,false);
    assert.ok(walk.distance<held-1.4);assert.ok(camera.rotation.y<stop-1.4);
  }
});
test('WASD, diagonal, taps and paused steps follow the camera after every quarter turn',()=>{
  for(const yaw of [0,Math.PI/2,Math.PI,3*Math.PI/2,-Math.PI,2.15,7.91]){
    for(const [keys,forward,right] of [[['KeyW'],1,0],[['KeyS'],-1,0],[['KeyA'],0,-1],[['KeyD'],0,1],[['KeyW','KeyD'],1,1]]){
      const v=new View(new V());
      v.enter(78);v.update(0,0,true);
      v.turn(yaw-v.camera.rotation.y,2.6);v.update(1,0,true);
      const direction=v.camera.getWorldDirection(new V()).setY(0).normalize();
      const delta=new V(-direction.z,0,direction.x).multiplyScalar(right).addScaledVector(direction,forward).normalize();
      const before=v.camera.position.clone();
      for(const k of keys)v.walk.key(k,true);
      for(let j=0;j<12;j++)v.update(1+j/60,1/60,true);
      close(v.camera.position.clone().sub(before).setY(0).dot(delta),pace*.2);
      v.releaseKeys();
      if(keys.length>1)continue;
      for(const paused of [true,false]){
        const p=v.camera.position.clone();
        if(paused)v.walk.step(keys[0]);
        else {v.walk.key(keys[0],true);v.walk.key(keys[0],false)}
        for(let j=0;j<60;j++)v.update(2+j/60,1/60,true);
        assert.ok(v.camera.position.clone().sub(p).setY(0).dot(delta)>.035||Math.abs(v.walk.side)>.835);
      }
    }
  }
});
test('sliding along either verge never reverses a step, even at bends and both trail ends',()=>{
  const walk=new Walk();
  // Sweep headings every 10 degrees at the centre and both edges. Running
  // gives the largest per-frame displacement through the sharpest bends.
  for(const fps of [24,60,120])for(let i=0;i<=112;i++)for(const edge of [-1,0,1]){
    const place=routeLength*i/112,step=pace*2.35/fps;
    for(let j=0;j<36;j++){
      walk.seek(place);
      if(edge){
        walk.key(edge<0?'KeyA':'KeyD',true);
        walk.advance(1,true,1.5);walk.release();
        close(walk.side,edge*.84);
      }
      const z=zAt(walk.distance),x=trailX(z)+walk.side,bearing=j*Math.PI/18;
      walk.face(bearing);
      walk.key('KeyW',true);walk.key('Shift',true);
      const {eye}=walk.advance(1/fps,true,1.5);
      const dx=eye.x-x,dz=eye.z-z;
      assert.ok(dx*Math.sin(bearing)-dz*Math.cos(bearing)>=-1e-9);
      assert.ok(Math.abs(walk.side)<=.84&&walk.distance>=0&&walk.distance<=routeLength);
      // The boundary follows a curve. Its short tangent projection may
      // lengthen a chord slightly. Unconstrained steps retain exact speed.
      if(edge||i===0||i===112)assert.ok(Math.hypot(dx,dz)<=step*1.001);
      else close(Math.hypot(dx,dz),step);
    }
  }
});
test('turning towards old tracks reverses travel, including toes, and G restores the guide',()=>{
  const v=new View(new V()),w=v.walk;
  v.enter(67,true);
  for(let j=0;j<240;j++)v.update(j/60,1/60,false);
  const m=w.distance;
  v.glanceBack();v.update(4,0,true);
  const heading=v.camera.getWorldDirection(new V()).setY(0).normalize(),before=v.camera.position.clone();
  w.tracks.clear();w.key('KeyW',true);
  for(let j=0;j<60;j++)v.update(4+j/60,1/60,true);
  assert.ok(w.distance<m-1.4&&v.camera.position.clone().sub(before).dot(heading)>1.6);
  assert.equal(w.footfalls,2);
  for(let i=0;i<w.tracks.data.length;i+=4){
    const [,,x,c]=w.tracks.data.subarray(i,i+4);
    if(c)assert.ok(x*heading.x+(2-Math.abs(c))*heading.z>.98);
  }
  v.resume();v.update(6,1,false);assert.ok(w.auto&&w.distance>m-.12);
});
test('all nine wildlife stops are on the trail, and a full turn cannot lift the hiker',()=>{
  const view=new View(new V(-3,29,60));
  for(const aspect of [390/844,16/9]){
    view.size(aspect);
    for(const [index,s] of sights.entries()){
      view.observe(index);view.update(1,0,false);
      const loc=lookout(index,aspect,1);
      close(loc.eye.distanceTo(view.camera.position),0);
      close(loc.eye.z,s.z);
      close(loc.eye.y-ground(loc.eye.x,loc.eye.z),eyeHeight);
      const p=loc.subject.clone().project(view.camera);
      close(p.x,0);close(p.y,0);assert.ok(p.z>0&&p.z<1);
      view.enter();view.update(1,0,false);
      close(view.walk.distance,distanceAt(s.z));
      close(view.camera.position.distanceTo(loc.eye),0);
    }
    view.enter(routeLength);
    view.update(1,0,false);
    const star=new V(0,TOP,0).project(view.camera);
    assert.ok(Math.max(Math.abs(star.x),Math.abs(star.y))<.23);
    const eye=view.camera.position.clone();
    view.turn(7*Math.PI,3);view.update(2,0,false);
    assert.ok(view.camera.projectionMatrix.elements.every(Number.isFinite));
    close(eye.distanceTo(view.camera.position),0);
    view.resume();view.update(3,0,false);
    assert.ok(view.walk.auto);close(view.walk.distance,0);
  }
});
test('the long take follows the full route at walking pace and rests below the crown',()=>{
  let last=0;
  for(let frame=0;frame<fullDuration*30;frame++){
    const t=frame/30,d=traverse(t);
    assert.ok(d>=last-1e-9&&d-last<=pace/30+1e-9);
    if(t<30){
      const {eye,wide}=film(t,1.5);
      close(eye.y-ground(eye.x,eye.z),eyeHeight,.0191);
      assert.ok(wide>4&&wide<100);
    }
    last=d;
  }
  close(traverse(0),0);close(traverse(fullDuration-4),routeLength);close(last,routeLength);
});
test('flocks occupy separate perches and the nine shuttles both take flight and fold their wings',()=>{
  const birds=flock();
  assert.equal(birds.length,31);assert.equal(creatures.length,12);
  assert.equal(new Set(birds.map(b=>b.kind)).size,4);
  const shuttles=birds.slice(0,9),flags=shuttles.map(()=>0);
  let last=birds.map(b=>b.at(0));
  for(let i=0;i<fullDuration*30;i++){
    const now=birds.map(b=>b.at(i/30));
    for(const [j,b] of now.entries()){
      assert.ok([b.yaw,b.pitch,b.bank,b.phase,b.effort].every(Number.isFinite));
      assert.ok(b.wings>=0&&b.wings<=1&&b.grip>=0&&b.grip<=1);
      assert.ok(b.p.distanceTo(last[j].p)<.64);
      if(j>=shuttles.length)continue;
      flags[j]|=b.wings===0?1:b.wings===1?2:4;
      for(let k=0;k<j;k++)assert.ok(b.p.distanceTo(now[k].p)>.24);
    }
    last=now;
  }
  assert.ok(flags.every(n=>n===7));
});
test('animal binaries contain indexed meshes with paired colour and normal maps',async()=>{
  const read=name=>readFile(new URL('../public/animals/'+name,import.meta.url));
  for(const [name,triangles] of Object.entries({owl:17750,fox:23912,hare:17614,squirrel:17014,stag:31186})){
    const bin=await read(name+'.bin');
    const hasPads=name==='hare';
    assert.equal(bin.readUInt32LE(),hasPads?0x32574146:0x31574146);
    const n=bin.readUInt32LE(4),indices=bin.readUInt32LE(8);
    assert.ok(n>0&&n<65536);assert.equal(indices,3*triangles);
    assert.equal(bin.length,12+(hasPads?18:17)*n+indices*2);
    if(hasPads){
      const group=[0,0];
      for(let j=0;j<n;j++){
        const w=bin[bin.length-n+j];
        if(!w)continue;
        const x=bin.readInt16LE(12+6*j)/65534;
        const y=bin.readInt16LE(14+6*j)/65534;
        const z=bin.readInt16LE(16+6*j)/65534;
        assert.ok(w===255&&Math.abs(x)>.09&&y<-.372&&z<.111);
        group[Number(x>0)]++;
      }
      for(const count of group)assert.ok(count>=376&&count<620);
    }
    for(let i=0;i<indices;i++)assert.ok(bin.readUInt16LE(12+10*n+2*i)<n);
    for(const suffix of ['','-n']){
      const image=await read(name+suffix+'.webp');
      assert.equal(image.toString('ascii',8,12),'WEBP');
      assert.equal(image.readUInt32LE(4)+8,image.length);
    }
  }
});
test('the moving lookout follows a live eagle and keeps its full wingspan visible',()=>{
  const view=new View(new V(-3,29,60));
  const lowEagle=flock().find(b=>b.kind==='eagle');
  const track=sights.findIndex(s=>'track' in s);
  assert.ok(lowEagle&&track>=0);
  for(const aspect of [320/568,390/844,1,1.5,16/9,2.4]){
    view.size(aspect);
    view.observe(track);
    const base=lookout(track,aspect).eye;
    for(let k=0;k<1400;k++){
      const t=k/10;
      view.update(t,.1,false);
      const {camera}=view,flight=lowEagle.at(t);
      close(camera.position.distanceTo(base),0);
      const centre=flight.p.clone().project(camera);
      assert.ok(Math.hypot(centre.x,centre.y)<.035);
      // Circumscribe the outermost tilted primaries, including the carpal arc.
      const margin=1.42/base.distanceTo(flight.p);
      const clearance=camera.getEffectiveFOV()*Math.PI/360;
      assert.ok(Math.asin(margin)<Math.atan(Math.min(1,aspect)*Math.tan(clearance)));
    }
  }
});
