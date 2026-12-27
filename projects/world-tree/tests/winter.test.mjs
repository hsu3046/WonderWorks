// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Budget} from '../src/budget.ts';
import {footwork} from '../src/stride.ts';
import {bound,behaviour} from '../src/instinct.ts';
import {ground,trailX,trailY} from '../src/land.ts';
import {creatures,residents} from '../src/habitat.ts';
import {flock} from '../src/flyway.ts';

const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' differs from '+b);

test('quality reacts to sustained load, ignores transients and recovers more slowly',()=>{
  const budget=new Budget();
  const feed=(n,dt)=>{for(let i=0;i<n;i++)budget.frame(dt)};
  feed(30,16);feed(1,211);feed(5,1000);feed(90,16);
  assert.equal(budget.scale,1);
  feed(82,33);
  assert.ok(budget.scale<1);
  feed(180,65);const low=budget.scale;
  assert.equal(low,.54);
  budget.reset();
  feed(320,16);assert.equal(budget.scale,low);
  feed(250,16);assert.ok(budget.scale>low);
  feed(2700,16);assert.equal(budget.scale,1);
});

test('independent stags carry their weight over fixed contacts and lift each hoof',()=>{
  for(const white of [false,true]){
    const period=17.6/(white?.89:1);
    let before=footwork(0,white);
    const lifted=[0,0,0,0];
    let movingOnContacts=0;
    for(let i=1;i<=2600;i++){
      const now=footwork(i/120,white),loop=footwork(i/120+period,white);
      close(now.body,loop.body);
      let planted=0;
      for(const [j,hoof] of now.feet.entries()){
        const previous=before.feet[j];
        close(hoof.x,loop.feet[j].x);
        assert.ok(hoof.lift>=0&&hoof.lift<.08);
        if(hoof.lift>.001)lifted[j]++;
        if(hoof.lift<1e-8&&previous.lift<1e-8){
          close(hoof.x,previous.x);planted++;
          if(now.body!==before.body)movingOnContacts++;
        }
        assert.ok(Math.abs(hoof.x-previous.x)<.004);
      }
      assert.ok(planted>=2);before=now;
    }
    assert.ok(lifted.every(n=>n>=80)&&movingOnContacts>320);
  }
});

test('hares settle on the actual snow and each run contains four distinct bounds',()=>{
  const hares=creatures.filter(a=>a.name==='hare');
  assert.equal(hares.length,5);
  for(const [j] of hares.entries()){
    let last=bound(j,0),landings=0,peak=0;
    const phases=new Set();
    for(let i=1;i<=120*19;i++){
      const t=i/120,now=bound(j,t);
      assert.ok(now.p.distanceTo(last.p)<.025);
      if(now.rise<1e-8)close(now.p.y,ground(now.p.x,now.p.z));
      if(last.rise>0&&now.rise===0)landings++;
      if(now.phase>.337&&now.phase<.36){
        assert.ok(now.drive>.95&&now.reach<.15&&now.gather<.01);
        phases.add('drive');
      }
      if(now.phase>.827&&now.phase<.87){
        assert.ok(now.drive===0&&now.reach>.98&&now.gather>.98);
        phases.add('reach');
      }
      if(now.phase===1&&now.contact>.128&&now.contact<.137){
        assert.ok(now.gather>.31&&now.reach<.01&&now.press>.66);
        phases.add('land');
      }
      if(now.phase>.20&&now.phase<.82){
        const acceleration=(last.p.y-2*now.p.y+bound(j,t+1/120).p.y)*120**2;
        close(acceleration,-9.81,1e-6);
      }
      peak=Math.max(peak,now.rise);
      if(i%97===0)assert.deepEqual(bound(j,t),now);
      last=now;
    }
    assert.ok(landings>=8&&landings<=12);
    assert.ok(peak>.29&&peak<.35);
    assert.equal(phases.size,3);
  }
});

test('snow supports all four landing sites per hare without a ledge across the path',()=>{
  const hares=creatures.filter(a=>a.name==='hare');
  for(const [i] of hares.entries()){
    const beds=new Map();
    for(let n=0;n<600;n++){
      const {p,rise}=bound(i,n/60);
      if(!rise)beds.set(p.x,p);
    }
    assert.equal(beds.size,4);
    // Check the entire extent of each landing, not only the centre of mass.
    for(const {x,y,z} of beds.values()){
      close(ground(trailX(z),z),trailY(z));
      for(let k=0;k<16;k++){
        const a=k*Math.PI/8;
        close(ground(x+.24*Math.cos(a),z+.24*Math.sin(a)),y,.006);
      }
    }
  }
});

test('the three twig residents hop between real sockets and land with folded wings',()=>{
  for(const [i,bird] of flock().slice(9,12).entries()){
    const {p,next,size}=residents[i];
    let flags=0;
    for(let frame=0;frame<16*120;frame++){
      const pose=bird.at(frame/120);
      const foot=pose.p.clone();foot.y-=size*.289;
      if(foot.distanceTo(p)<1e-6)flags|=1;
      if(foot.distanceTo(next)<1e-6)flags|=2;
      if(pose.wings>.76&&pose.grip<.5)flags|=4;
      if(pose.bow>.67)flags|=8;
      if(pose.grip===1&&pose.wings===0){
        assert.ok(Math.min(p.distanceTo(foot),next.distanceTo(foot))<1e-6);
      }
    }
    assert.equal(flags,15);
  }
});
test('nearby wildlife blink, scan and return to activity in front of a stationary hiker',()=>{
  for(const [i] of creatures.entries()){
    const values=Array.from({length:600},(_,j)=>behaviour(i,j/60,.27,1,0));
    assert.ok(values.every(p=>Object.values(p).every(Number.isFinite)));
    for(const field of ['blink','action','yaw','nod']){
      const list=values.map(p=>p[field]);
      assert.ok(Math.max(...list)-Math.min(...list)>.13);
    }
  }
});
