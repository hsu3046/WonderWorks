// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {unpack, isLake, BRIENZ} from '../src/relief.ts';
import {Flight, STEP, TRIM, sites} from '../src/flight.ts';
import {footstep,launchStride} from '../src/stride.ts';
import {planRun} from '../src/runout.ts';
import {bounds} from '../src/bounds.ts';

const ground = unpack(inflateSync(readFileSync(new URL('../assets/terrain.bin',import.meta.url))).buffer,inflateSync(readFileSync(new URL("../assets/sites.bin",import.meta.url))).buffer);
function fly(f, seconds, turn = 0, bar = 0) {
  const input = {turn,bar};
  for (let i = 0; i < Math.round(seconds/STEP); i++) f.step(input);
  return f;
}

test('LV95 control points align in both height grids', () => {
  for (const [x,z,h,delta] of [
    [0,-6000,BRIENZ,.1], [-1590,-5040,BRIENZ,.1], [-7459,-1519,569,3],
    [-2555,-7905,2136.1,.3], [6455,-12955,2347.64,.3], [3430,10360,3967,55],
  ]) assert.ok(Math.abs(ground.height(x,z)-h)<delta, 'survey height at '+[x,z]+' = '+ground.height(x,z));
  assert.ok(isLake(0,-6000,ground.height(0,-6000)));
  assert.throws(() => unpack(new ArrayBuffer(0)));
});

test('starts clear the slopes and trim flight can intercept the marked lift', () => {
  for (let i=0; i<sites.length; i++) {
    const f = new Flight(ground,i);
    let climb = 0;
    for (let t=0; t<60; t++) {
      fly(f,1);
      climb = Math.max(climb,f.vario);
      assert.equal(f.end,null);
      assert.ok(f.clearance > 25);
      assert.ok(Math.abs(f.airspeed - TRIM) < .1);
    }
    if (i<3) assert.ok(climb > .55, 'lift at '+sites[i].name);
    assert.ok(f.distance > 410);
  }
});

test('the ridge stays close for the opening pass, with room to clear it at trim and full bar',()=>{
  for(const bar of [0,1]){
    const f=new Flight(ground);
    for(let i=0;i<120;i++){
      fly(f,.1,0,bar);
      assert.ok(f.clearance>18);
      if(i<50)assert.ok(f.clearance<62);
    }
    assert.ok(f.distance>95);
  }
});

test('the two toggles bank in opposite directions, then recover', () => {
  for (const sign of [-1,1]) {
    const f = new Flight(ground);
    const initial = f.heading;
    fly(f,.12,sign);
    assert.ok(Math.abs(f.heading-initial)<.01);
    fly(f,2,sign);
    assert.ok(f.roll*sign > .45 && (f.heading-initial)*sign>.3);
    fly(f,4);
    assert.ok(Math.abs(f.roll)<.06 && Math.abs(f.turn)<.05);
  }
});

test('speed bar costs height, braking trades speed for a brief flare', () => {
  const trim = fly(new Flight(ground),6);
  const fast = fly(new Flight(ground),6,0,1);
  const slow = fly(new Flight(ground),6,0,-1);
  assert.ok(fast.airspeed>14 && slow.airspeed<7);
  assert.ok(fast.y<trim.y && slow.vario<trim.vario);
  const flare = fly(new Flight(ground),.55,0,-1);
  assert.ok(flare.vario>-.4);
  assert.equal(trim.y,fly(new Flight(ground),6).y);
});

test('a held brake settles after the flare without blocking steering or release',()=>{
  const f=fly(new Flight(ground,1),3);
  let peak=0;
  for(let n=0;n<4/STEP;n++){
    f.step({turn:0,bar:-1});
    peak=Math.max(peak,f.pitch);
  }
  assert.ok(peak>.12&&peak<.2&&f.brakeHold>.99);
  for(let n=0;n<12/STEP;n++){
    f.step({turn:0,bar:-1});
    assert.ok(Math.abs(f.roll)<.009&&Math.abs(f.pitch-.078)<.004);
  }
  fly(f,1.5,1,-1);
  assert.ok(f.roll>.35);
  fly(f,2);
  assert.ok(f.brakeHold<.01&&f.airspeed>9);
  // Decaying input must converge to the same response as neutral.
  const recover=bar=>{
    const glider=new Flight(ground,1);
    glider.airspeed=8;
    glider.bar=bar;
    return fly(glider,.5).airspeed;
  };
  assert.ok(Math.abs(recover(-1e-8)-recover(0))<1e-6);
});

test('the approach ends once and the wind cannot drag a grounded pilot', () => {
  const f=fly(new Flight(ground,3),140);
  assert.equal(f.end,'landed');
  const point=[f.time,f.x,f.y,f.z,f.distance];
  fly(f,1,1,1);
  assert.deepEqual([f.time,f.x,f.y,f.z,f.distance],point);
  assert.equal(new Flight(ground,3).end,null);
});

test('water and a steep bank end differently from a field', () => {
  const f=new Flight(ground);
  Object.assign(f,{x:0,z:-6000,y:BRIENZ+1.21,clearance:1.21});
  assert.equal(fly(f,.5).end,'lake');
  const high=new Flight(ground);
  high.y=ground.height(high.x,high.z)+1;
  high.roll=.5;
  assert.equal(fly(high,.1).end,'hard');
});

import {Vector3} from 'three';
import {loops,traffic,vesselContact,ferrySound} from '../src/routes.ts';
import {lakebed} from '../src/relief.ts';
const chart=lakebed(inflateSync(readFileSync(new URL('../assets/basins.bin',import.meta.url))).buffer);

test('boat routes including their turns stay offshore on both lakes',()=>{
  const v=new Vector3();
  for(const path of loops){
    for(let s=0;s<36000;s+=16){
      path(s,v);
      const k=(Math.floor((v.z+10000)/10)*3400+Math.floor((v.x+26000)/10))*2;
      assert.ok(chart[k]>20 && chart[k+1]>45, 'insufficient water at '+v.toArray());
    }
  }
});

test('the low launch flies over deep surveyed water until splashdown',()=>{
  const f=fly(new Flight(ground,4),120);
  assert.equal(f.end,'lake');
  assert.ok(f.time>85 && f.time<115);
});

test('joining the sunset approach preserves the breeze, waves and ferry timing and clears the log',()=>{
  const full=fly(new Flight(ground,4),78);
  const short=Flight.besideFerry(ground);
  assert.equal(short.elapsed,0);
  assert.equal(short.distance,0);
  assert.equal(short.gain,0);
  assert.ok(short.byFerry&&!full.byFerry);
  assert.equal(short.course,5);
  assert.equal(full.course,4);
  for(const f of [full,short])fly(f,16);
  for(const key of ['x','y','z','time','windX','windZ','vario','roll'])assert.equal(short[key],full[key]);
  assert.ok(!short.end&&short.clearance<10&&short.clearance>1);
  fly(short,10);
  assert.equal(short.end,'lake');
  assert.ok(short.elapsed>18&&short.elapsed<23);
  const log=[short.elapsed,short.distance,short.gain];
  const speed=short.groundspeed;
  short.settle(.6);
  assert.ok(short.settling&&short.groundspeed>speed*.35&&short.groundspeed<speed*.5);
  assert.ok(short.clearance<.48);
  const travel=()=>Math.hypot(short.x-short.contact.x,short.z-short.contact.z);
  assert.ok(travel()>4&&travel()<4.3);
  short.settle(3.4);
  assert.ok(short.settling);
  short.settle(5);
  assert.ok(!short.settling&&short.groundspeed<.001);
  assert.ok(travel()>5.5&&travel()<5.7);
  assert.deepEqual([short.elapsed,short.distance,short.gain],log);
});

test('the passing ferry is heard on the camera side, fades with distance and is silent at altitude',()=>{
  const f=Flight.besideFerry(ground);
  const right=[Math.cos(f.heading),0,Math.sin(f.heading)];
  const ear=new Vector3(f.x,f.y,f.z);
  const distant=ferrySound(ear,right,f.time);
  fly(f,18);
  ear.set(f.x,f.y,f.z);
  const approach=ferrySound(ear,right,f.time);
  const lookBack=ferrySound(ear,right.map(v=>-v),f.time);
  assert.ok(distant.range>260&&approach.range<46&&approach.pan>.7);
  assert.equal(approach.range,lookBack.range);
  assert.equal(approach.pan,-lookBack.pan);
  ear.y=2000;
  assert.deepEqual(ferrySound(ear,right,f.time),{range:550,pan:0});
});

test('the moving hull and mast envelopes follow each boat at simulation time',()=>{
  const now=241.15;
  for(const [basin,liner,offset,speed] of traffic){
    const point=loops[basin](offset+speed*now,new Vector3());
    const {x,z,y}=point;
    assert.equal(vesselContact(x,y+2,z,now),true);
    assert.equal(vesselContact(x,y+4,z,now),liner);
    assert.equal(vesselContact(x,y+15,z,now),false);
    const f=new Flight(ground,4);
    Object.assign(f,{time:now,x,y:y+1.95,z,clearance:2.3});
    fly(f,.1);
    assert.equal(f.end,'vessel');
  }
});

import {Districts} from '../src/districts.ts';
import {meadowCentre} from '../src/flight.ts';
const buildings = new Int16Array(inflateSync(readFileSync(new URL('../assets/towns.bin',import.meta.url))).buffer);
const towns = new Districts(ground,buildings);

test('launch strides transfer weight, clear both soles and settle after takeoff',()=>{
  for(const site of [0,1,2]){
    const f=new Flight(ground,site,towns,true);
    const sides=[],heights=[];
    assert.equal(launchStride(f).weight,0);
    let previous;
    while(f.onFoot&&f.time<4){
      const gait=launchStride(f);
      sides.push(gait.side);heights.push(gait.bounce);
      const boots=[-1,1].map(s=>footstep(f,gait,s));
      for(const [i,p] of boots.entries()){
        if(previous)assert.ok(Math.hypot(p.x-previous[i].x,p.y-previous[i].y,p.z-previous[i].z)<.1);
        const c=Math.cos(f.heading),d=Math.sin(f.heading);
        const floor=ground.height(f.x+c*p.x-d*p.z,f.z+d*p.x+c*p.z);
        assert.ok(f.y+p.y-floor>=.151);
      }
      previous=boots;
      f.step({turn:0,bar:0});
    }
    for(const track of [sides,heights]){
      assert.ok(Math.min(...track)<-.9&&Math.max(...track)>.9);
    }
    assert.equal(launchStride(fly(f,.5)).weight,0);
    assert.equal(launchStride(fly(f,.7)).running,0);
  }
  assert.equal(launchStride(new Flight(ground)).weight,0);
});

test('all three on-foot starts accelerate down a clear slope and lift off into the thermal',()=>{
  for(const index of [0,1,2]){
    const f=new Flight(ground,index,towns,true);
    assert.ok(f.onFoot);
    assert.equal(f.groundspeed,0);
    assert.equal(f.vario,0);
    const initial=f.y;
    while(f.onFoot&&f.time<4){
      assert.ok(ground.woods(f.x,f.z)<.5);
      assert.equal(towns.roof(f.x,f.z),0);
      assert.ok(Math.abs(f.y-ground.height(f.x,f.z)-f.clearance)<.0001);
      f.step({turn:0,bar:0});
    }
    assert.ok(f.launchedAt>2&&f.launchedAt<3.1);
    assert.ok(f.y<initial-1);
    assert.ok(f.airspeed>=7.45&&f.distance>=7.6);
    assert.ok(fly(f,3).clearance>10);
    fly(f,55);
    assert.equal(f.end,null);
    assert.ok(f.gain>3);
  }
  for(const i of [3,4])assert.equal(new Flight(ground,i,towns,true).onFoot,false);
});

test('the surveyed approach clears trees and roofs, and finishes inside the target',()=>{
  assert.equal(buildings.length/6,14191);
  const f=fly(new Flight(ground,3,towns),180);
  assert.equal(f.end,'landed');
  assert.ok(Math.hypot(f.x-meadowCentre.x,f.z-meadowCentre.z)<11);
});

test('landing absorbs the impact, runs out and rests with both boots on the slope',()=>{
  const f=fly(new Flight(ground,3,towns),140);
  const record=[f.elapsed,f.distance,f.gain];
  f.settle(.27);
  assert.ok(f.clearance<.82&&launchStride(f).weight>.9);
  const speed=f.groundspeed;
  f.settle(1);
  assert.ok(f.groundspeed<speed&&f.strides>1.5);
  f.settle(2);
  assert.ok(f.groundspeed>2&&f.groundTravel>16);
  f.settle(.9);
  assert.ok(f.groundspeed>1.5&&f.groundspeed<1.7);
  const walking=f.groundTravel;
  const steps=f.strides;
  f.settle(.9);
  assert.ok(f.groundspeed>1.25&&f.groundspeed<1.5);
  f.settle(.9);
  assert.ok(f.groundspeed>1&&f.groundspeed<1.2);
  assert.ok(f.groundTravel-walking>2&&f.strides-steps>1.4);
  f.settle(1.5);
  assert.ok(f.groundTravel>21&&f.groundTravel<23);
  assert.equal(f.groundspeed,0);
  assert.ok(f.settling&&f.waterTime===0);
  const rest=[f.x,f.y,f.z];
  const gait=launchStride(f);
  assert.equal(gait.weight,0);
  for(const sign of [-1,1]){
    const {x,y,z}=footstep(f,gait,sign);
    const c=Math.cos(f.heading),d=Math.sin(f.heading);
    const floor=ground.height(f.x+c*x-d*z,f.z+d*x+c*z);
    assert.ok(Math.abs(f.y+y-floor-.154)<.005);
  }
  f.settle(1.6);
  assert.ok(f.settling);
  f.settle(2);
  assert.ok(!f.settling);
  assert.deepEqual([f.elapsed,f.distance,f.gain],record);
  assert.deepEqual([f.x,f.y,f.z],rest);
});

test('braking shortens the run and an obstruction limits even a fast touchdown',()=>{
  const f=new Flight(ground,3,towns);
  for(let n=0;n<150/STEP&&!f.end;n++)f.step({turn:0,bar:f.clearance<6?-1:0});
  assert.equal(f.end,'landed');
  f.settle(12);
  assert.ok(f.groundTravel>6&&f.groundTravel<11);
  for(const limit of [0,2,7]){
    const run=planRun(9,false,d=>d<=limit);
    assert.equal(run.sample(12).distance,limit);
    assert.equal(run.sample(12).speed,0);
    assert.ok(run.steps.every(p=>Number.isFinite(p.time)));
  }
});

test('footfalls stay planted in the field and the run is independent of frame rate',()=>{
  const a=fly(new Flight(ground,3,towns),140),b=fly(new Flight(ground,3,towns),140);
  const stamps=[0,0];
  let pairs=0;
  for(let i=1;i<=6*120;i++){
    a.settle(STEP);
    const gait=launchStride(a);
    const step=Math.floor(2*a.strides);
    if(a.landTime>.6&&a.landTime<5.3&&2*a.strides-step<.32){
      const side=step%2===0?1:-1;
      const plant=a.groundTravel-footstep(a,gait,side).z;
      if(stamps[0]===step){
        assert.ok(Math.abs(plant-stamps[1])<1e-6);
        pairs++;
      }
      stamps[0]=step;stamps[1]=plant;
    }
    if(i%5===0){
      b.settle(1/24);
      for(const key of ['x','y','z','groundspeed','strides'])assert.ok(Math.abs(a[key]-b[key])<1e-8);
    }
  }
  assert.ok(pairs>100);
});

test('a town, a forest and the outer boundary trigger separate stops',()=>{
  const first=towns.cells.values().next().value[0];
  const roof=towns.roof(first.x,first.z);
  assert.ok(roof>first.y);
  const at=(x,z,y)=>{
    const f=new Flight(ground,0,towns);
    Object.assign(f,{x,y,z,clearance:y-ground.height(x,z)});
    return fly(f,.1).end;
  };
  assert.equal(at(first.x,first.z,roof+.65),'roof');
  let forest;
  for(let x=-6000;x<-1000&&!forest;x+=50){
    const z=-6000;
    if(ground.woods(x,z)>.84&&towns.roof(x,z)===0)forest=at(x,z,ground.height(x,z)+6);
  }
  assert.equal(forest,'trees');
  assert.equal(at(18201,0,3400),'boundary');
  assert.throws(()=>new Districts(ground,new Int16Array(7)));
  assert.throws(()=>lakebed(new ArrayBuffer(2048)));
});

test('a recorded flight gives identical results across 30, 60 and 120 Hz frame boundaries',()=>{
  function replay(fps){
    const f=new Flight(ground,0,towns);
    for(let frame=0;frame<fps*30;frame++){
      const t=frame/fps;
      fly(f,1/fps,t>=12&&t<14?.52:t>=19&&t<20?-.55:0,t>=2&&t<5?.67:0);
    }
    return [f.time,f.x,f.y,f.z,f.distance,f.heading,f.steer,f.end];
  }
  assert.deepEqual(replay(30),replay(60));
  assert.deepEqual(replay(30),replay(120));
});

test('every visible slope fits the culling bounds, including filtered survey edges and the lowered lake bed',()=>{
  const extents=bounds(ground);
  const locations=[...sites,{x:-21814,z:15470},{x:9940,z:-14920},{x:-10005,z:4982},{x:7100,z:1020}];
  for(const p of locations)for(const side of [10,20,40,80,160,320,640]){
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      const x=(Math.floor(p.x/side)+i)*side,z=(Math.floor(p.z/side)+j)*side;
      const [lo,hi]=extents(x,z,side);
      for(let m=0;m<=6;m++)for(let k=0;k<=6;k++){
        const h=ground.height(x+m*side/6,z+k*side/6);
        assert.ok(lo<=h-5.5&&hi>=h);
      }
    }
  }
});
