// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Vector3 as V} from 'three';
import {Sky,C,limit} from '../src/solar.ts';
import {Traffic,safe} from '../src/objects.ts';
import {Pilot} from '../src/pilot.ts';
import {presets,detents,railSpeed,railPosition,thrustSpeed,speedAt,dialFor,clockCap,adjust,velocityReading} from '../src/throttle.ts';
import {Passage,environment,apparentSpeed} from '../src/encounters.ts';

const close=(a,b,e=1e-9)=>assert(Math.abs(a-b)<e,a+' != '+b);
let last=0,lastClock=0,apparent=0;
for(let index=0;index<=15000;index++){
  const speed=speedAt(index),clock=clockCap(speed);
  assert(speed>last&&speed<=limit&&clock>=lastClock&&clock<=1800);
  assert.equal(dialFor(speed),index);
  assert(apparentSpeed(speed,clock)>apparent);
  apparent=apparentSpeed(speed,clock);
  for(const fine of [true,false]){
    const up=adjust(speed,1,fine),down=adjust(speed,-1,fine);
    assert(up>=speed&&up<=limit&&down<=speed&&down>=presets[0]);
    if(index>0)assert(down<speed);
    if(index<15000)assert(up>speed);
  }
  last=speed;lastClock=clock;
}
assert.deepEqual(detents.map(speedAt),presets);
close(speedAt(10000),C*.5);
close(adjust(C*.5,1,true),C*.5001);
close(adjust(C*.5,-1,false),C*.49);
close(adjust(limit,-1,true),C*.9999);
assert.deepEqual(velocityReading(.009),['9.0','m/s']);
assert.deepEqual(velocityReading(3200.000472),['3200.00','km/s']);
assert.deepEqual(velocityReading(3200.006),['1.0674','% c']);
assert.deepEqual(velocityReading(limit),['99.9999','% c']);
console.log('15,001 stops · increasing speed and clock · precise trim OK');

// Snap only on the visible scale. Direct input and fine adjustments
// must still reach both sides of every stop.
const marks=[.009,18,3200,C*.05,C*.1,C*.25,C*.5,C*.75,limit];
for(const [i,v] of marks.entries()){
  close(railPosition(v),i);
  close(railSpeed(i+.12),v);close(railSpeed(i-.12),v);
  if(i>0)assert(railSpeed(i-.4)<v);
  if(i<8)assert(railSpeed(i+.4)>v);
}
for(let i=1;i<=8000;i++)assert(railSpeed(i/1000)>=railSpeed((i-1)/1000));
for(const hz of [10,30,60,120]){
  let speed=0;
  for(let i=0;i<10*hz;i++)speed=thrustSpeed(speed,1,i/hz,1/hz);
  close(speed,thrustSpeed(0,1,0,10),1e-6);
  assert(speed>3200&&speed<limit);
  for(let i=0;i<11*hz;i++)speed=thrustSpeed(speed,-1,i/hz,1/hz);
  assert.equal(speed,0);
}
assert.equal(thrustSpeed(limit,1,0,1),limit);
assert.equal(thrustSpeed(0,-1,0,.1),0);
console.log('Nine rail marks, interstitial speeds and frame-independent key holds OK');

const leo=environment(1,0,735),deep=environment(1.6,.05,1e7),belt=environment(2.6,0,2e8);
assert.equal(belt.belt,1);assert.equal(environment(2.6,-.6,2e8).belt,0);
assert.equal(leo.orbit,1);assert.equal(deep.orbit,0);
const origin=new V(),forward=new V(0,0,-1);
function survey(region){
  const volume=new Passage(),detected=new Set();
  let count=0,peak=0;
  for(let i=0;i<300;i++){
    volume.advance(1/30,origin,forward,C/2,227,region,true);
    if(i<30)continue;
    count+=volume.visible.length;
    let seen=0;
    for(const c of volume.visible){
      assert(c.flyby&&c.r>0&&c.opacity>0&&c.opacity<=1);
      if(region===leo)assert(c.kind!=='rock');else assert.equal(c.kind,'rock');
      if(c.p.z<0&&Math.abs(c.p.x)<-.8*c.p.z&&Math.abs(c.p.y)<-.5*c.p.z){
        detected.add(c.id);seen++;
      }
    }
    peak=Math.max(peak,seen);
  }
  assert(detected.size>30&&peak>3);
  return {count,detected:detected.size,peak};
}
const orbit=survey(leo),solar=survey(deep),main=survey(belt);
assert(main.count>solar.count*1.55);
console.log('10 s visible contacts · orbit',orbit.detected,'interplanetary',solar.detected,'belt',main.detected);

const volume=new Passage();
for(let i=0;i<60;i++)volume.advance(1/60,origin,forward,18,1,deep,true);
for(let i=0;i<150;i++)volume.advance(1/60,origin,forward,0,1,deep,true);
const offsets=new Map(volume.visible.map(c=>[c.id,c.p.clone()]));
assert.equal(offsets.size,volume.visible.length,'unique local IDs across quadrants');
const center=volume.center.clone(),fov=volume.intensity,age=volume.seconds;
volume.advance(0,origin,new V(1,0,0),C*.3,100,belt,true);
assert(volume.center.equals(center)&&volume.intensity===fov&&volume.seconds===age);
for(const c of volume.visible)assert(c.p.equals(offsets.get(c.id)));
const right=new V(1,0,0);
for(const s of [1,-1])for(let i=0;i<90;i++)volume.advance(1/30,origin,right.clone().multiplyScalar(s),C*.8,800,deep,true);
assert(volume.center.distanceTo(center)<1e-10);
assert.equal(volume.visible.length,offsets.size);
for(const c of volume.visible)assert(c.p.distanceTo(offsets.get(c.id))<1e-10);
volume.enabled=false;volume.advance(.01,origin,forward,1,1,deep,true);
assert.equal(volume.visible.length,0);assert.equal(volume.intensity,0);
console.log('pause, reversal, density, stable geometry and effects switch OK');

const load=f=>readFileSync(new URL('../public/'+f,import.meta.url)).buffer;
const epoch=Date.UTC(2026,11,27,16,30);
const traffic=new Traffic(new Sky(load('de440.bin'),load('satellites.bin')),load('objects.json'),epoch);
const pilot=new Pilot(traffic);
for(const c of traffic.nearby){
  const clearance=c.local.clone().cross(forward).length();
  assert(clearance>safe(c),c.name+' blocks the launch corridor');
}
const stick=new V();
let ms=epoch;
const step=(dt=1/30)=>{
  ms=pilot.step(ms,dt,stick.setScalar(0),false,1);
  assert(pilot.speed<=limit+1e-8);
};
for(const gear of [0,1,2,3]){
  pilot.reset(epoch);ms=epoch;pilot.gear=gear;pilot.cruise=true;
  for(let i=0;i<(gear===0?220:60);i++){
    step(.1);assert(pilot.cruise,'braking during launch at gear '+gear);
  }
  close(pilot.speed,presets[gear],1e-6);
}
for(const command of [C*.25,C*.5,C*.85,3200,limit]){
  const initial=pilot.speed;pilot.setting=command;step();
  assert(pilot.speed>Math.min(initial,command)&&pilot.speed<Math.max(initial,command));
  for(let i=0;i<85;i++)step();
  close(pilot.speed,command,1e-6);
}
pilot.brake();assert.equal(pilot.speed,0);assert.equal(pilot.scale,1);
assert(!pilot.cruise);assert.equal(pilot.setting,limit);
console.log('all four departures · changing commanded speed during flight · X OK');

const passage=traffic.passage;
for(let i=0;i<60;i++)passage.advance(1/60,pilot.at,forward,18,1,deep,true);
const picked=passage.visible.find(c=>c.r>.01&&c.p.distanceTo(pilot.at)>.18&&c.opacity>.8);
assert(picked&&!traffic.all.includes(picked));
pilot.choose(picked);pilot.setting=.18;pilot.cruise=true;
for(let i=0;i<350&&pilot.cruise;i++){
  step();
  passage.advance(1/30,pilot.at,pilot.velocity.clone().normalize(),pilot.speed,pilot.scale,deep,true,picked,true);
}
assert.equal(pilot.text,'근접 정지');
assert(pilot.at.distanceTo(picked.p)>=safe(picked));
assert(pilot.tracking&&!pilot.cruise&&pilot.speed===0);
assert(!pilot.anchor?.flyby);
pilot.releasePassage();assert(!pilot.tracking&&!pilot.focus.flyby);
console.log('flyby inspection · guided stop · safe reference frame OK');
