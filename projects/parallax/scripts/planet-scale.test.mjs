// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix4,Vector3 as V} from 'three';
import {begin,end,tdb,north,Sky} from '../src/solar.ts';
import {SatelliteTable} from '../src/moons.ts';
import {Traffic,safe} from '../src/objects.ts';
import {normal} from '../src/planet-nav.ts';
import {Pilot,approachGear} from '../src/pilot.ts';
import {atPlanet,localProjection,parentOf,PlanetScale,zones} from '../src/planet-scale.ts';

const load=name=>readFileSync(new URL('../public/'+name,import.meta.url)).buffer;
const epoch=Date.UTC(2026,11,28),data=load('satellites.bin');
const sky=new Sky(load('de440.bin'),data),t=new Traffic(sky,load('objects.json'),epoch);
const [sun,,,earth,luna,mars,jupiter]=t.planets;
const worlds=t.planets.filter(p=>zones[p.id]);
const moons=[luna,...t.moons];
const host=c=>worlds.find(p=>p.id===parentOf(c));
const local=p=>moons.filter(c=>parentOf(c)===p.id);
const map=new PlanetScale(t),pilot=new Pilot(t);
assert.equal(worlds.length,8);
assert.equal(t.worlds.length,33);
assert.deepEqual(worlds.map(p=>local(p).length),[0,0,1,2,4,9,5,3]);
assert.equal(host(t.spacecraft.find(c=>c.vehicle==='iss')),earth);
assert.throws(()=>new SatelliteTable(data.slice(0,-20)));
assert.throws(()=>new SatelliteTable(new ArrayBuffer(30)));
assert.throws(()=>sky.satellites.at(100,tdb(epoch)));
assert.throws(()=>sky.satellites.at(501,tdb(begin)-1e8));

// Independent forward Chebyshev evaluation on original SPK records, before
// quantisation. Test each local centre and moon, seeking out of sequence.
const reference=JSON.parse(readFileSync(new URL('./satellite-vectors.json',import.meta.url),'utf8'));
assert.equal(Object.keys(reference).length,28);
let checked=0,maxError=0;
for(const [id,samples] of Object.entries(reference)){
  for(const [seconds,...xyz] of [samples[1],samples[0],samples[2]]){
    const p=sky.satellites.at(+id,seconds);
    const error=p.distanceTo(new V(...xyz));
    assert(error<.009,id+' local SPK error in km '+error);
    maxError=Math.max(error,maxError);checked++;
  }
}
console.log(checked,'SPK sample positions, largest vector difference',(1000*maxError).toFixed(3),'m');
for(const ms of [begin,epoch,end,Date.UTC(2039,4,4),begin]){
  t.update(ms);
  for(const c of t.moons){
    const planet=host(c);
    const relative=sky.satelliteVector(c.id,ms);
    assert(relative.distanceTo(c.p.clone().sub(planet.p))<.000003,c.name+' world to local');
    assert(relative.length()<atPlanet(planet)&&relative.length()>planet.r+safe(c),c.name+' inside coverage');
    assert(planet.p.distanceTo(sky.pos(planet.body,ms))<.000003);
  }
  for(const p of worlds){
    const pole=north(p.body,ms),eye=p.p.clone().addScaledVector(pole,p.r+735);
    const chart=localProjection(p,ms,eye,local(p));
    assert(Math.abs(chart.altitude-735)<.000002);
    assert(chart.project(eye).rad>chart.radius&&chart.project(eye).rad<135);
    assert(chart.project(p.p).rad===0);
    for(const c of local(p)){
      const point=chart.project(c.p);
      assert(Math.hypot(point.x,point.y)>chart.radius&&point.rad<135);
      assert(Math.abs(point.rad-chart.radial(c.p.distanceTo(p.p)))<.000001);
    }
    let last=0;
    for(let i=0;i<=20;i++){
      const d=p.r*(1+.08*i);
      const next=chart.radial(d);
      assert(next>last);last=next;
    }
  }
}
t.reset(epoch);
const radial=(p,amount)=>p.p.clone().addScaledVector(normal,amount*atPlanet(p));
for(const p of worlds){
  map.reset();
  // Identical solar-map positions at arbitrary heights above a planet.
  map.update(radial(p,2.5));assert.equal(map.zoom,0);
  map.update(radial(p,.999));assert.equal(map.zoom,1);assert.equal(map.center,p);
  map.update(radial(p,1.29));assert.equal(map.zoom,1);
  map.view(2);map.update(radial(p,.65));assert.equal(map.zoom,2);
  map.update(radial(p,1.31));assert.equal(map.zoom,0);
  map.update(radial(p,1.1));assert.equal(map.zoom,0);
  map.update(radial(p,.9));assert.equal(map.zoom,1);
  map.view(1);map.update(sun.p);assert.equal(map.zoom,0);
  map.view(2);map.update(radial(p,.1));assert.equal(map.zoom,1);assert.equal(map.center,p);
}
map.reset();map.update(t.origin);assert.equal(map.center,earth);assert.equal(map.zoom,1);
map.focus(mars);assert.equal(map.zoom,1);assert.equal(map.center,earth);
map.update(mars.p);assert.equal(map.center,mars);
map.view(0);map.focus(t.moons[0]);assert.equal(map.zoom,1);
map.focus(t.nearby[0]);assert.equal(map.zoom,2);
map.update(jupiter.p);assert.equal(map.zoom,1);assert.equal(map.center,jupiter);
map.reset();assert.equal(map.zoom,0);
console.log('8 real-distance transitions, hysteresis, manual views, polar altitudes and projection OK');

// A free pass through the local chart boundary must preserve the heading,
// throttle and motion even with no planet selected and steering disabled.
pilot.reset(epoch);pilot.assist(false);pilot.anchor=mars;pilot.at.copy(radial(mars,1.02));
pilot.rot.setFromRotationMatrix(new Matrix4().lookAt(pilot.at,mars.p,new V(1,0,0)));
pilot.gear=2;pilot.cruise=true;
let ms=epoch;
map.reset();map.update(pilot.at);assert.equal(map.zoom,0);
for(let n=0;n<42&&map.zoom===0;n++){
  ms=pilot.step(ms,.1,new V(),false,1);
  const at=pilot.at.clone(),rot=pilot.rot.clone(),speed=pilot.speed;
  map.update(pilot.at);
  assert(pilot.at.equals(at)&&pilot.rot.equals(rot)&&pilot.speed===speed&&pilot.cruise&&!pilot.tracking);
}
assert.equal(map.zoom,1);assert.equal(map.center,mars);
pilot.assist(true);
for(const c of [...moons,...t.spacecraft.filter(c=>c.vehicle)]){
  pilot.reset(epoch);ms=epoch;const planet=host(c);
  pilot.anchor=c;pilot.at.copy(c.p).lerp(planet.p,c.r*3.55/c.p.distanceTo(planet.p));
  pilot.rot.setFromRotationMatrix(new Matrix4().lookAt(pilot.at,planet.p,new V(0,1,0)));
  pilot.choose(c);pilot.track(false);pilot.gear=c.vehicle?0:1;
  for(let n=0;n<6;n++){
    ms=pilot.step(ms,.1,new V(0,0,-1),false,1);
    assert(!pilot.tracking&&pilot.focus===c&&!pilot.guide.hint,'unexpected retarget at '+c.name);
  }
}
console.log('Free entry, manual moon and spacecraft inspection OK');

// Keep the full contact catalogue for the two small Martian moons. Repeat
// equivalent tests for each other planet using all 33 massive bodies.
let visits=0;
for(const p of [mars,earth,jupiter,...worlds.filter(o=>o.id>5&&o.id<9)]){
  pilot.reset(epoch);map.reset();ms=epoch;map.update(pilot.at);
  if(p===earth){t.all=t.worlds;t.rocks=[];t.artificial=[]}
  for(const c of [...(p===earth?[]:[p]),...local(p)]){
    pilot.choose(c);pilot.gear=approachGear(c.p.distanceTo(pilot.at));pilot.cruise=true;
    for(let i=0;i<1000&&pilot.cruise;i++){
      ms=pilot.step(ms,.05,new V(),false,1);
      map.update(pilot.at);
    }
    assert.equal(pilot.text,'근접 정지',c.name);
    assert.equal(pilot.anchor,c);assert(pilot.tracking&&!pilot.cruise&&pilot.speed===0);
    assert.equal(map.center,p);assert.equal(map.zoom,1);
    const range=pilot.at.distanceTo(c.p);
    assert(range>=safe(c)&&range<(c.id===6?5.91:2.97)*c.r);
    if(c!==p)visits++;
  }
}
assert.equal(visits,24);
console.log(visits,'moons reachable · parent remains centred through arrival');
