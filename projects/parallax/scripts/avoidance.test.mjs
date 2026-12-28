// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Quaternion,Vector3 as V} from 'three';
import {Sky,attitude} from '../src/solar.ts';
import {Traffic} from '../src/objects.ts';
import {Pilot} from '../src/pilot.ts';
import {envelope,forecast,intercept} from '../src/avoidance.ts';

const load=file=>readFileSync(new URL('../public/'+file,import.meta.url)).buffer;
const t=Date.UTC(2026,11,28);
const traffic=new Traffic(new Sky(load('de440.bin'),load('satellites.bin')),load('objects.json'),t);
const p=new Pilot(traffic),pass=traffic.passage;
const panel={kind:'debris',r:.002,id:-123,name:'crossing',p:new V()};
const start=new V(1,0,0),across=new V(-2,0,0);
const near=(a,b,epsilon=1e-6)=>assert(Math.abs(a-b)<epsilon,a+' vs '+b);
const f=forecast(panel,start,across,.1,.2);
near(f.time,.05);near(f.gap,-envelope(panel));near(f.speed,10);
assert(f.critical);
near(intercept(start,across,envelope(panel)),.4982);
for(const [a,d] of [[start,new V()],[start,start],[new V(1,0,.03),across]]){
  assert.equal(forecast(panel,a,d,.1,.1),undefined);
  assert.equal(intercept(a,d,envelope(panel)),1);
}
assert.equal(forecast(panel,start,new V(-.001,0,0),.1,.1),undefined);

// The rendering and physical encounter clocks must agree, including on the
// last partial step. Run the actual training pass with the catalogue enabled.
for(const dt of [.1,.05,1/60])for(const action of ['auto','manual','risk']){
  p.practice(t);p.guard.enabled=action==='auto';
  let ms=t,min=Infinity,alert=false,burn=false,dodge=0;
  const c=pass.drill;
  for(let i=0;i<8/dt;i++){
    const stick=new V(action==='manual'&&i*dt>2&&i*dt<4?1:0,0,0);
    ms=p.step(ms,dt,stick,false,1);
    pass.advance(p.guard.impact?0:dt,p.at,p.velocity.clone().normalize(),p.speed,p.scale,{belt:0,orbit:1},true,p.focus);
    if(pass.drill){
      min=Math.min(min,p.at.distanceTo(c.p));assert(c.opacity>0);
    }
    alert||=!!p.guard.alert;burn||=!!p.guard.burn;dodge+=p.guard.shift.length();
    if(p.guard.impact)break;
  }
  assert(alert);assert.equal(burn,action==='auto');
  if(action==='auto')near(dodge,.01765,.0001);
  else near(dodge,0);
  assert.equal(!!p.guard.impact,action==='risk');
  if(action==='risk'){
    near(min,envelope(c));near(p.guard.impact.speed,.059,.0001);near(pass.seconds,4.88,.025);
    assert(p.guard.impact.local);assert.equal(p.speed,0);
    assert.equal(p.step(ms,dt,new V(0,0,-1),true,1800),ms);
    assert(p.hull.integrity>0&&p.hull.integrity<100&&p.hull.bumper===0);
    const integrity=p.hull.integrity;
    assert(p.isolate());assert(!p.guard.impact&&p.guard.enabled&&!pass.drill);
    assert(!p.isolate());assert.equal(p.hull.integrity,integrity);
    for(let j=0;j<2/dt;j++)ms=p.step(ms,dt,new V(0,0,-1),true,1800);
    assert(p.speed>.1&&p.speed<=p.hull.limit+1e-8&&p.scale===1);
    p.reset(t);assert.equal(p.hull.integrity,100);assert.equal(p.hull.limit,Infinity);
  }else{
    assert(min>envelope(c)+.008);
    assert(p.guard.passed);
    near(p.guard.drillGap,min-envelope(c),.0004);
    assert(p.guard.drillGap>.008);
  }
}
console.log('CPA and swept contact, 9 training passes with auto/manual/no correction OK');

// Also exercise the catalogue path (not an illustrative flyby). The panel
// crosses a stationary craft in a moving Earth frame. An instantaneous sample
// at either end of the 10 km/s step alone would miss this event.
traffic.all=[...traffic.planets,panel];
traffic.artificial=[];traffic.rocks=[];
const earth=traffic.planets[3],offset=new V(0,0,earth.r+1150);
const fromEpoch=attitude(earth.body,t).invert();
const localOrigin=ms=>offset.clone().applyQuaternion(attitude(earth.body,ms).multiply(fromEpoch)).add(earth.p);
const update=traffic.update.bind(traffic);
for(const enabled of [true,false]){
  traffic.update=ms=>{
    update(ms);
    panel.p.copy(localOrigin(ms)).addScaledVector(new V(0,1,0),(4.95-(ms-t)/1000)*10);
  };
  traffic.reset(t);p.take(earth.p.clone().add(offset),new Quaternion(),earth);
  p.guard.enabled=enabled;
  let ms=t,warning=false,shift=0;
  for(let i=0;i<60&&!p.guard.impact;i++){
    ms=p.step(ms,.1,new V(),false,1);
    warning||=!!p.guard.alert;
    shift+=p.guard.shift.length();
  }
  assert(warning);
  if(enabled){
    assert(!p.guard.impact);assert(shift>.01);
    assert(p.at.distanceTo(localOrigin(ms))>.01);
  }else{
    assert.equal(p.guard.impact.c,panel);near(p.guard.impact.speed,10,.00001);
    assert(!p.guard.impact.local);near(p.at.distanceTo(panel.p),envelope(panel));
    assert.equal(shift,0);assert(p.hull.lost);assert(!p.isolate());
  }
}
console.log('Moving catalogue contact at 10 km/s, automatic avoidance and impact OK');
