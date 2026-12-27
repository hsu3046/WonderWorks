// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {footpath,Walker,walkEnd} from '../src/walk.ts';

const still={focus:0,x:0,y:0,z:0,scale:1};
const camera=()=>new PerspectiveCamera(35,1.9,.025,14);
const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' differs from '+b);
function pose(w,c,walk,elevation=.29,zoom=1){
  Object.assign(w.aim,{walk,elevation,zoom});
  w.advance(0,true);w.place(c,still);c.updateMatrixWorld();
}

test('the walking route runs along both straight panes and stays outside the corners',()=>{
  close(footpath(.4).z,footpath(0).z);
  close(footpath(walkEnd-.3).x,footpath(walkEnd).x);
  const w=new Walker(),c=camera();
  for(let i=1;i<=600;i++){
    const s=i*walkEnd/600;
    const a=footpath(s),b=footpath(s-walkEnd/600),left=footpath(-s);
    close(a.x,-left.x);close(a.z,left.z);
    close(Math.hypot(a.x-b.x,a.z-b.z),walkEnd/600);
    close(Math.hypot(a.nx,a.nz),1);
    pose(w,c,s,.53,1.94);
    assert.ok(Math.hypot(Math.max(0,c.position.x-.737),Math.max(0,c.position.z-.421))>.39);
  }
});

test('a sidestep creates parallax across the glass, cabinet and distant arcade at a fixed focal length',()=>{
  const w=new Walker(),c=camera();
  const project=z=>new Vector3(0,.376,z).project(c).x;
  pose(w,c,0);
  const fov=c.fov,eye=c.position.y;
  for(const z of [.34,.02,-3])close(project(z),0);
  pose(w,c,.4);
  // Measure perspective in camera space so the wider vertical framing of
  // the taller game does not change the minimum physical parallax.
  const slope=c.aspect*Math.tan(c.fov*Math.PI/360);
  assert.ok((project(.02)-project(.34))*slope>.055);
  assert.ok(project(.02)*slope<-.085&&project(-3)*slope>.063);
  close(c.position.y,eye);close(c.fov,fov);
  pose(w,c,-walkEnd);
  close(c.position.x,-1.895);close(c.position.z,-.0427);
  close(c.position.y,eye);close(c.fov,fov);
  pose(w,c,0,.06,1.8);
  assert.ok(c.position.z<1.1&&c.position.y<eye-.25);
  close(c.fov,fov);
});

test('walking has bounded speed, a level horizon, subtle footfall and a stable stop at each frame rate',()=>{
  for(const hz of [30,60,120]){
    const w=new Walker(),c=camera();
    w.walkTo(walkEnd);
    const heights=[];
    let midpoint=0;
    for(let i=0;i<3*hz;i++){
      const old=w.distance;
      w.advance(1/hz);w.place(c,still);
      if(i+1===hz/2)midpoint=w.distance;
      assert.ok(w.distance>=old&&w.distance-old<2.18/hz);
      close(new Vector3(1,0,0).applyQuaternion(c.quaternion).y,0);
      heights.push(c.position.y);
    }
    assert.ok(midpoint>.7&&midpoint<.8);
    const amplitude=Math.max(...heights)-Math.min(...heights);
    assert.ok(amplitude>.008&&amplitude<.015);
    close(w.distance,walkEnd);close(c.position.y,.805);
    assert.ok(!w.moving);
  }
});

test('a manual step can interrupt a crossing and reduced motion lands without residual sway',()=>{
  const w=new Walker(),c=camera();
  w.walkTo(walkEnd);
  for(let i=0;i<25;i++)w.advance(1/60);
  const where=w.distance;
  w.interrupt();close(w.aim.walk,where);
  w.key(-1);
  for(let i=0;i<30;i++)w.advance(1/60);
  w.key(0);
  for(let i=0;i<60;i++)w.advance(1/60);
  close(w.distance,where-.78);
  w.walkTo(-walkEnd);w.advance(1/60,true);w.place(c,still);
  close(w.distance,-walkEnd);close(c.position.y,.805);assert.ok(!w.moving);
});
