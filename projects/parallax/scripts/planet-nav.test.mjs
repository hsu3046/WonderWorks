// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix4,Vector3 as V} from 'three';
import {Sky,limit} from '../src/solar.ts';
import {AU,Traffic,safe} from '../src/objects.ts';
import {Pilot} from '../src/pilot.ts';
import {normal,solarPoint,readPlanet} from '../src/planet-nav.ts';

const load=name=>readFileSync(new URL('../public/'+name,import.meta.url)).buffer;
const epoch=Date.UTC(2026,11,27,16,45,43);
const traffic=new Traffic(new Sky(load('de440.bin'),load('satellites.bin')),load('objects.json'),epoch);
const sun=traffic.planets[0],mars=traffic.planets[5];
const pilot=new Pilot(traffic),thrust=new V(),zero=new V();
const heading=new V(1,0,0),forward=new V(0,0,-1);
const face=v=>pilot.rot.setFromRotationMatrix(new Matrix4().lookAt(zero,v,normal));
let ms=epoch;
const start=()=>{
  pilot.reset(epoch);pilot.guide.reset();pilot.assist(true);
  ms=epoch;pilot.gear=3;pilot.anchor=sun;
};
const step=(dt,held=false)=>{
  ms=pilot.step(ms,dt,thrust.set(0,0,held?-1:0),false,1);
  assert(pilot.speed<=limit+1e-8);
};
const finish=(body,dt,held=false)=>{
  for(let n=0;n<Math.ceil(25/dt);n++){
    step(dt,held);
    assert(pilot.at.distanceTo(body.p)>safe(body),body.name+' clearance');
    if(pilot.text)break;
  }
  assert.equal(pilot.text,'근접 정지',body.name+' arrival');
  assert.equal(pilot.focus,body);
  assert(pilot.tracking&&!pilot.cruise&&!pilot.guide.active);
  assert.equal(pilot.speed,0);
  assert.equal(pilot.anchor,body);
  const delta=body.p.clone().sub(pilot.at);
  assert(Math.abs(delta.length()/body.r-(body.id===6?5.9:2.96))<.003);
  assert(forward.clone().applyQuaternion(pilot.rot).angleTo(delta)<.005,body.name+' not centred');
};

// Same position on a top-down map, 7.74 million km away, 90 degrees overhead.
start();
const height=normal.dot(mars.p.clone().sub(traffic.origin));
assert(Math.abs(height-7737463)<1);
pilot.at.copy(mars.p).addScaledVector(normal,-height);face(heading);
const fix=readPlanet(mars,pilot.at,heading,sun.p,solarPoint(pilot.at,sun.p));
assert(fix.gap<1e-9&&Math.abs(fix.distance-height)<1e-6&&Math.abs(fix.height-height)<1e-6);
assert(!fix.course&&!fix.inside);
step(0);assert.equal(pilot.guide.hint.body,mars);
step(.05,true);assert(!pilot.tracking,'no forced turn towards a planet overhead');
pilot.choose(pilot.guide.hint.body);pilot.cruise=true;
finish(mars,.05);
console.log('Projected overlap · actual 3D range, bearing, recovery and full-catalogue braking OK');

function inbound(direction=heading,range=26e6,h=height){
  start();face(direction);
  pilot.at.copy(mars.p).addScaledVector(direction,-range).addScaledVector(normal,-h);
  pilot.cruise=true;
}
inbound();step(0);assert(!pilot.tracking,'paused');
step(.05);assert(pilot.guide.active&&pilot.tracking);
pilot.assist(false);assert(pilot.cruise&&!pilot.tracking&&!pilot.guide.active);
for(let i=0;i<12;i++)step(.05);
assert(!pilot.tracking&&pilot.guide.hint.body===mars);
pilot.assist(true);step(.05);assert(pilot.guide.active);
pilot.track(false);
for(let i=0;i<12;i++)step(.05);
assert(!pilot.tracking&&pilot.cruise,'T must stay released');
inbound();step(.05);pilot.turn(.003,0);
for(let i=0;i<12;i++)step(.05);
assert(!pilot.tracking&&pilot.cruise,'manual turn must stay released');
inbound();step(.05);pilot.step(ms,.05,new V(1,0,0),false,1);
assert(!pilot.tracking&&pilot.cruise,'strafe releases automatic assistance');
inbound();pilot.gear=0;step(.05);assert(!pilot.tracking,'inspection thrust');
inbound(heading,-12.5e6);step(.05);
assert(!pilot.tracking&&pilot.guide.hint.body===mars,'no U-turn on a flypast');
inbound();pilot.at.addScaledVector(normal.clone().cross(heading),55e6);step(.05);
assert(!pilot.tracking,'off course');
console.log('Pause, opt-out, T, drag, strafe, close inspection, receding and off-course paths OK');

// Sweep 8 moving worlds at 3 frame rates. Only the planetary contacts are
// needed in this matrix. The scenario above keeps all small bodies active.
traffic.rocks=[];traffic.artificial=[];traffic.all=traffic.planets;
let cases=0;
for(const body of traffic.planets){
  if(body.id===301||body.id===10)continue;
  for(const dt of [1/60,.05,.10]){
    for(const [range,offset] of [[26e6,height],[75e6,18e6],[140e6,55e6],[60e6,0],[.22*AU,-.15*AU]]){
      for(const angle of [0,1.1,3.5,-.5]){
        for(const rolling of [true,false]){
          start();
          const dir=heading.clone().applyAxisAngle(normal,angle);
          face(dir);
          if(rolling){
            // Reach time compression via normal controls out of the orbital plane.
            pilot.at.copy(sun.p).addScaledVector(normal,12*AU);
            pilot.assist(false);pilot.cruise=true;
            for(let i=0;i<60;i++)step(.1);
            assert(pilot.scale>1799&&pilot.speed>limit*.999);
            pilot.assist(true);
          }
          pilot.at.copy(body.p).addScaledVector(dir,-range).addScaledVector(normal,-offset);
          // Use a held W from a standing start and G during a fast pass.
          finish(body,dt,!rolling);cases++;
        }
      }
    }
  }
}
console.log(cases,'planet encounters · both W and G, 10 to 60 fps, up to 1800× · all arrived within limits');
