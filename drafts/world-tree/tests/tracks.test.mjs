// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {footprints,View} from '../src/flight.ts';
import {ground,trailX} from '../src/land.ts';
import {band,columns,relief,rows,soleWidth,soleHeight,stride,Tracks} from '../src/tracks.ts';
import {eyeHeight,onFoot,pace,routeLength,stature,Walk,zAt} from '../src/trail.ts';
const close=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,a+' differs from '+b);

test('one metre of snow is one world unit and the gaze stays below the crown',()=>{
  close(stature,1.60);close(eyeHeight,1.50);
  for(let m=0;m<routeLength;m+=.28){
    for(const side of [-.84,0,.84]){
      const {eye}=onFoot(m,1,0,side);
      close(eye.y-ground(eye.x,eye.z),1.5);
    }
  }
});

test('boots alternate with the audio clock and land in the same place at 24, 60 and 120 Hz',()=>{
  const reference=new Tracks();
  reference.move(0,routeLength,0,0,zAt);
  assert.equal(reference.count,Math.floor(routeLength/stride));
  const seen=new Map();
  for(let i=0;i<rows;i++){
    const first=i*columns*4,n=reference.data[first];
    assert.ok(n>=0&&n<columns);
    for(let j=0;j<n;j++){
      const k=first+4+j*4;
      const [x,z,s,c]=reference.data.subarray(k,k+4);
      close(Math.hypot(s,Math.abs(c)-2),1);
      assert.ok(i>=band(z-.20)&&i<=band(z+.20));
      assert.ok(Math.sign(c)*(x-trailX(z))>.06);
      seen.set(z,c);
    }
  }
  assert.equal(seen.size,reference.count);
  Array.from(seen.entries()).sort(([a],[b])=>b-a).forEach(([,c],i)=>assert.equal(Math.sign(c),i%2?-1:1));
  for(const fps of [24,60,120]){
    const t=new Tracks();
    for(let m=0;m<routeLength;m+=pace/fps)t.move(m,Math.min(routeLength,m+pace/fps),0,0,zAt);
    assert.equal(t.count,reference.count);
    assert.deepEqual(t.data,reference.data);
  }
});

test('sidesteps and reverse travel leave marks, waiting, scrubbing and teleporting do not',()=>{
  const w=new Walk();
  w.seek(52);w.advance(2,false,1);assert.equal(w.footfalls,0);
  w.key('KeyA',true);w.advance(.57,false,1);w.release();
  assert.equal(w.footfalls,1);
  w.key('KeyS',true);w.advance(1.9,false,1);w.release();
  const z=zAt(w.distance),last=w.tracks.behind(trailX(z)+w.side,z);
  assert.ok(last&&last.z<z);
  const previous=w.footfalls;
  w.seek(211);w.wheel(-34,true);w.advance(0,false,1);
  assert.equal(w.footfalls,previous);
  assert.equal(w.tracks.behind(trailX(z)+w.side,z),undefined);
  assert.ok(w.tracks.data.some(x=>x!==0));
  for(let j=0;j<160;j++)w.tracks.move(200,200,-.84,.84,zAt);
  for(let i=0;i<rows;i++)assert.ok(w.tracks.data[i*columns*4]<columns);
  w.tracks.clear();assert.equal(w.footfalls,0);
  assert.ok(w.tracks.data.every(x=>x===0));
});
test('glancing back pauses the guide and returns a manual camera to its previous angle and magnification',()=>{
  const view=new View(new Vector3()),walk=view.walk;
  view.size(1.42);
  for(let i=0;i<600;i++)view.update(i/60,1/60,false);
  const m=walk.distance;
  view.glanceBack();
  for(let i=0;i<72;i++)view.update(10+i/60,1/60,false);
  close(walk.distance,m);assert.ok(!walk.auto);
  const shot=footprints(onFoot(m,1.42,0),walk,1.42);
  const d=shot.subject.clone().sub(shot.eye).normalize();
  assert.ok(view.camera.getWorldDirection(new Vector3()).dot(d)>.999);
  close(view.camera.rotation.x,-.76,.002);
  view.glanceBack();view.update(12,.04,false);
  assert.ok(walk.auto&&walk.distance>m);
  view.turn(.82,.43);view.scale(1.48);view.update(13,0,false);
  const look=view.camera.quaternion.clone();
  view.glanceBack();view.update(13,0,false);
  view.glanceBack();view.update(13,0,false);
  assert.ok(!walk.auto);
  close(view.camera.zoom,1.48);close(look.angleTo(view.camera.quaternion),0);
});
test('the snow relief has a clean border, compressed tread, both slopes and a raised lip',()=>{
  const data=relief();
  assert.equal(data.length,soleWidth*soleHeight*4);
  for(let k=0;k<data.length;k+=4){
    const x=k/4%soleWidth,y=Math.floor(k/4/soleWidth);
    if(x===0||y===0||x===soleWidth-1||y===soleHeight-1){
      assert.equal(data[k+2]+data[k+3],0);
    }
  }
  const channel=n=>Array.from(data.filter((_,index)=>index%4===n));
  for(const i of [0,1])assert.ok(Math.min(...channel(i))<56&&Math.max(...channel(i))>200);
  assert.ok(Math.max(...channel(2))>213&&Math.max(...channel(3))>153);
});
test('all three snow impressions have empty borders and discontinuous loose powder',()=>{
  for(const kind of ['boot','paw','hoof']){
    const data=relief(kind);
    let below=0,above=0,open=0;
    for(let k=0;k<data.length;k+=4){
      const i=k/4%soleWidth,j=Math.floor(k/(soleWidth*4));
      const down=data[k+2],up=data[k+3];
      if(i===0||j===0||i===soleWidth-1||j===soleHeight-1)assert.equal(down+up,0);
      if(down>20)below++;
      if(up>20)above++;
      if(down>9&&down<40&&up<3)open++;
    }
    assert.ok(below>3000&&above<below*.58&&above>800&&open>55,kind);
  }
});

test('W follows a continuous arrow turn through 180 degrees and can return to the entrance',()=>{
  for(const hz of [24,60,120]){
    const view=new View(new Vector3());
    view.enter(74);view.update(0,0,true);
    const {walk,camera}=view;
    const initial=camera.rotation.y;
    walk.key('KeyW',true);
    view.arrow('ArrowLeft',true);
    let total=0;
    for(let i=0;i<hz*2;i++){
      const p=camera.position.clone();
      const axis=camera.getWorldDirection(new Vector3()).setY(0).normalize();
      view.update(i/hz,1/hz,true);
      const delta=camera.position.clone().sub(p).setY(0);
      assert.ok(delta.dot(axis)>-1e-7);
      assert.ok(Math.abs(walk.side)<=.84);
      total+=delta.length();
    }
    assert.ok(total>1.6);
    assert.ok(Math.cos(camera.rotation.y-initial)<-.99);
    view.arrow('ArrowLeft',false);
    const stop=walk.distance;
    for(let j=0;j<hz;j++)view.update(2+j/hz,1/hz,true);
    assert.ok(walk.distance<stop-1);
    walk.release();view.enter(0);view.update(4,0,true);
    view.turn(Math.PI-camera.rotation.y,0);view.update(5,0,true);
    walk.key('KeyW',true);view.update(6,.1,true);
    close(walk.distance,0);
    walk.key('KeyW',false);walk.key('KeyS',true);view.update(6.1,.1,true);
    assert.ok(walk.distance>.16);
  }
});
