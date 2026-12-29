// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3, Scene, Box3, PerspectiveCamera} from 'three';
import {tank, stations, positionEye, home, openingTime} from '../src/dimensions.ts';
import {navigation} from '../src/navigation.ts';
import {createWhales} from '../src/whales.ts';
import {whaleLength} from '../src/whale-model.ts';
import {whaleCourses, whaleSpeed, sizes} from '../src/tracks.ts';
import {cast, lane} from '../src/animals.ts';
import {population} from '../src/shoals.ts';
import {visitorCount} from '../src/visitors.ts';
import {lighting} from '../src/light.ts';
import {compose,bubbleDuration,currents} from '../src/sound.ts';
import {listen} from '../../../projects/shared/tests/mixer.mjs';

test('dimensions, viewpoint limits, reset and independent camera timing',()=>{
  assert.deepEqual([tank.width,tank.depth,tank.height,tank.pane,tank.opening,tank.acrylic],[35,27,10,22.5,8.2,.6]);
  assert.equal(whaleLength,8.8);
  const nav=navigation(99);
  assert.equal(nav.station(),0);
  nav.move(-60,85,2);
  assert.deepEqual(nav.target,{x:-1,y:1,approach:1});
  assert.equal(nav.ease(1/60,false),true);
  assert.ok(nav.eye.approach>0&&nav.eye.approach<.2);
  nav.snap(stations[0]);
  const camera=new PerspectiveCamera();
  for(const aspect of [.43,1,1.78,2.4,3.56]){
    camera.aspect=aspect;
    for(const v of [...stations,{x:1,y:-1,approach:1},{x:-1,y:1,approach:1}]){
      nav.choose(v);
      assert.equal(nav.ease(0,true),false);
      positionEye(camera,nav.eye);
      assert.ok(camera.position.z>tank.acrylic+1.2);
      assert.ok(camera.position.y>=1.57&&camera.position.y<=2.55);
      assert.ok(camera.getWorldDirection(new Vector3()).z<0);
      assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
    }
  }
  assert.equal(population,1774);
  assert.equal(visitorCount,36);
});

test('initial framing keeps the nearer shark inside the opening on portrait and landscape screens',()=>{
  const whales=createWhales(new Scene(),lighting()),camera=new PerspectiveCamera(),p=new Vector3();
  for(const aspect of [.43,.46,.52,.66,.719,.72,.75,.9,1,1.11,1.33,1.78,2.35]){
    camera.aspect=aspect;
    positionEye(camera,home);
    const whale=whales[aspect<.72?1:0];
    whale.update(openingTime(aspect));
    for(const m of whale.spine){
      p.setFromMatrixPosition(m);
      p.z=p.z*.752+.18; // Same refractive depth as throughPane().
      p.project(camera);
      assert.ok(Math.abs(p.x)<.98&&Math.abs(p.y)<.72,`${aspect} at ${p.x},${p.y}`);
    }
  }
});

test('rays and reef sharks return on continuous courses with staggered crossings',()=>{
  const routes=cast.map(lane),p=routes.map(()=>new Vector3());
  assert.deepEqual(['manta','eagle','reef'].map(type=>cast.filter(r=>r.type===type).length),[3,6,6]);
  for(const route of routes)
    assert.ok(route(0,new Vector3()).distanceTo(route(176,new Vector3()))<1e-6);
  for(let frame=0;frame<=880;frame++){
    for(const [j,route] of routes.entries()){
      const a=route(frame/5,p[j]);
      assert.ok(a.y>1&&a.y<tank.height&&a.z<0&&a.z>-tank.depth&&Math.abs(a.x)<tank.width/2);
      for(let k=0;k<j;k++)assert.ok(a.distanceTo(p[k])>.75);
    }
  }
});

test('the two whale sharks stay behind the pane and clear the Aqua Room as their tails beat',()=>{
  const whales=createWhales(new Scene(),lighting());
  assert.equal(whales.length,2);
  for(const c of whaleCourses)assert.ok(c.at(-1,new Vector3()).distanceTo(c.at(c.length-1,new Vector3()))<1e-6);
  for(const speed of whaleSpeed)assert.ok(speed>.72&&speed<.86);
  const geo=whales[0].fish.geometry;
  for(const v of Object.values(geo.attributes))assert.ok(v.array.every(Number.isFinite));
  let place;
  const bounds=new Box3(),p=new Vector3(),q=new Vector3(),r=new Vector3();
  const samples=whales.map(w=>w.spine.map(()=>new Vector3()));
  let tunnel=99,gap=99;
  // Four circuits at different phases. Sample the actual skinned surface,
  // including the tips of the pectorals, and compare each joint to its neighbour.
  for(let frame=0;frame<=1760;frame++){
    const time=frame*.2;
    for(const [i,w] of whales.entries()) {
      w.update(time);
      const joints=samples[i],{position:xyz,pattern}=w.fish.geometry.attributes;
      const beat=w.fish.material.uniforms.uBeat.value;
      for(let k=0;k<w.spine.length;k++){
        joints[k].setFromMatrixPosition(w.spine[k]);
        if(k){
          const interval=joints[k].distanceTo(joints[k-1]);
          const expected=whaleLength*sizes[i]/28;
          assert.ok(interval>expected*.979&&interval<=expected*1.00001);
        }
      }
      for(let j=frame%13;j<xyz.count;j+=13){
        p.fromBufferAttribute(xyz,j);
        const s=Math.min(27.9999,Math.max(0,p.x*28/whaleLength)),k=Math.floor(s);
        if(pattern.getX(j)===5) {
          const phase=.493*beat+.31*p.x+.81*Math.sign(p.z);
          p.y+=.106*Math.sin(phase)*pattern.getY(j)*Math.max(0,Math.abs(p.z)-.51);
        }
        p.x=0;
        r.copy(p).applyMatrix4(w.spine[k]).lerp(q.copy(p).applyMatrix4(w.spine[k+1]),s-k);
        bounds.expandByPoint(r);
        const dd=Math.max(0,Math.abs(r.z+6.9)-5.01);
        const radius=Math.max(0,Math.hypot(r.x+13.85,r.y-.19)-4.13);
        if(Math.hypot(dd,radius)<tunnel){
          place={id:i,time,part:pattern.getX(j),joint:k,p:r.toArray()};
          tunnel=Math.hypot(dd,radius);
        }
      }
    }
    for(const a of samples[0])for(const b of samples[1])gap=Math.min(gap,a.distanceTo(b));
  }
  console.log('Minimum clearances in m', {glass:-bounds.max.z, surface:10-bounds.max.y, tunnel, gap});
  assert.ok(bounds.max.z<-.23&&bounds.min.z>-tank.depth);
  assert.ok(bounds.min.y>1&&bounds.max.y<9.8);
  assert.ok(Math.max(bounds.max.x,-bounds.min.x)<tank.width/2-1);
  assert.ok(tunnel>.22&&gap>4,JSON.stringify(place));
});

test('the soundtrack uses only the supplied music and sparse air pockets',()=>{
  for(const recorded of [true,false]){
    const desk=listen(compose,{recorded});
    assert.equal(desk.layers.length,1);
    assert.equal(desk.tracks.length,1);
    const [bed]=desk.tracks,[water]=desk.loops;
    assert.equal(bed.url,'./calm-currents.m4a');
    assert.deepEqual(currents,{from:0,loop:[6,134]});
    assert.equal(bed.part,currents);
    assert.equal(water.url,'./bubbles.m4a');
    assert.equal(bubbleDuration,53);
    desk.play({approach:0});
    const start=water.loudness,level=bed.loudness;
    desk.play({approach:1});
    assert.ok(water.loudness>start&&water.loudness<level/4);
    assert.equal(bed.loudness,level);
    assert.equal(bed.changes.length,1);
  }
});

test('WASD walks continuously, normalizes diagonals and stops on reset',()=>{
  const nav=navigation();
  nav.key('KeyW',true);nav.key('KeyD',true);
  for(let i=0;i<60;i++)nav.ease(1/60,true);
  assert.ok(Math.abs(nav.eye.x-.46/Math.SQRT2)<.0001);
  assert.ok(Math.abs(nav.eye.approach-.33*(.075+1/Math.SQRT2))<.0001);
  nav.stop();
  assert.equal(nav.ease(.05,true),false);
  nav.key('KeyA',true);nav.key('KeyS',true);
  for(let i=0;i<40;i++)nav.ease(.05,true);
  assert.ok(nav.eye.x<0&&nav.eye.approach===0);
  nav.snap(home);nav.ease(.05,true);
  assert.deepEqual(nav.eye,home);
});
