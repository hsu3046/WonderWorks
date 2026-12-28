// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Vector3 as V} from 'three';
import {Sky,limit,begin,end} from '../src/solar.ts';
import {orbitalPath,contactPath} from '../src/chart-orbits.ts';
import {Traffic,safe} from '../src/objects.ts';
import {approachGear,intercept,Pilot} from '../src/pilot.ts';

const load=file=>readFileSync(new URL('../public/'+file,import.meta.url)).buffer;
const sky=new Sky(load('de440.bin'),load('satellites.bin'));
const epoch=Date.UTC(2026,11,27,15);
const traffic=new Traffic(sky,load('objects.json'),epoch);
assert.equal(traffic.rocks.length,4853);
assert.equal(traffic.artificial.filter(c=>c.kind==='sat').length,2127);
assert.equal(traffic.artificial.filter(c=>c.kind==='debris').length,688);
for(const t of [begin,end,epoch]){
  traffic.update(t);
  for(const world of traffic.planets.slice(1)){
    const reference=traffic.planets[world.id===301?3:0];
    const orbit=orbitalPath(sky,world.body,t);
    assert(orbit[0].distanceTo(world.p.clone().sub(reference.p))<.00005);
    assert(orbit.every(v=>Number.isFinite(v.length())&&v.length()>reference.r));
  }
  for(const c of [traffic.cluster,...traffic.spacecraft.filter(c=>c.vehicle)]){
    const curve=contactPath(c,traffic);
    assert(curve.length>50&&curve.every(v=>Number.isFinite(v.length())));
  }
  assert(traffic.all.every(c=>Number.isFinite(c.p.length())&&c.r>0));
}
const pilot=new Pilot(traffic);
assert.equal(intercept(new V(10,0,0),new V(-100,0,0),1),.09);
assert.equal(intercept(new V(10,2,0),new V(-100,0,0),1),1);
assert.equal(intercept(new V(1,0,0),new V(10,0,0),1),1);
const initial=pilot.at.clone();
pilot.step(epoch,0,new V(0,0,-1),true,1);
assert(pilot.at.equals(initial));
pilot.turn(.1,.1,.2);
assert(!pilot.tracking);
pilot.brake();assert.equal(pilot.speed,0);
const medium=traffic.spacecraft.find(c=>c.p.distanceTo(traffic.origin)>1000&&c.p.distanceTo(traffic.origin)<2500);
assert(medium);
assert.deepEqual([.068,.9,128,2300,90000,3e8].map(approachGear),[0,1,1,2,2,3]);
const visits=[medium,...traffic.artificial.filter(c=>[44718,42838,33764].includes(c.id)),
 ...traffic.nearby.slice(0,6),...traffic.artificial.filter(a=>[25544,20580,33757].includes(a.id)),
 ...traffic.planets,traffic.cluster,...['Bennu','Eros','Itokawa','Vesta','Toutatis','Kleopatra'].map(name=>traffic.rocks.find(c=>c.name===name))
];
function hop(c,ms){
  assert(c);
  pilot.choose(c);
  assert.equal(pilot.speed,0);
  assert.equal(pilot.cruise,false);
  const d=c.p.distanceTo(pilot.at);
  pilot.gear=approachGear(d);
  pilot.cruise=true;
  for(let i=0;pilot.cruise&&i<850;i++){
    ms=pilot.step(ms,.05,new V(),false,1);
    assert(pilot.speed<=limit+1e-8);
    assert(Number.isFinite(pilot.at.length()));
    for(const world of traffic.planets)assert(pilot.at.distanceTo(world.p)>world.r);
  }
  assert(!pilot.cruise,c.name+' did not brake');
  assert.equal(pilot.text,'근접 정지',c.name);
  assert(pilot.at.distanceTo(c.p)>=safe(c),c.name+' breached safety sphere');
  assert(pilot.at.distanceTo(c.p)<(c.body?.key==='saturn'?5.91:5)*c.r+.005,c.name+' did not arrive');
  return ms;
}
for(const c of visits){pilot.reset(epoch);hop(c,epoch)}
let ms=epoch;pilot.reset(ms);
const chain=[-1,-2,-3,-4,-900,-901,-905,-909,'Eros','Bennu','Vesta','달','지구',25544,20580,33757,-1,'토성','해왕성','태양','화성','수성','금성','지구','달',-900,-2];
for(const key of chain)ms=hop(traffic.all.find(c=>c.name===key||c.id===key),ms);
assert.equal(traffic.spacecraft.length,2812);
assert.equal(traffic.spacecraft.filter(c=>c.vehicle).length,2);
console.log(chain.length,'continuous legs · elliptical chart paths OK');
console.log(visits.length,'approaches · camera, brakes, velocity, collision and catalogue OK');
