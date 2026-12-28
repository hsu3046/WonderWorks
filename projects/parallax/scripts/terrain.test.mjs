// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Vector3 as V,Quaternion} from 'three';
import {Sky,attitude,limit} from '../src/solar.ts';
import {Traffic} from '../src/objects.ts';
import {Pilot} from '../src/pilot.ts';
import {Terrain,positionOn,surfaceAt,vertical,cloudTop,terrainFloor} from '../src/terrain.ts';
import {surfaceSpeed,crossesRings} from '../src/low-flight.ts';
import {sites,siteStart} from '../src/sites.ts';

const load=file=>readFileSync(new URL('../public/'+file,import.meta.url)).buffer;
const t=Date.UTC(2026,11,28);
const terrain=await Terrain.decode(load('terrain.bin'));
const sky=new Sky(load('de440.bin'),load('satellites.bin'));
const traffic=new Traffic(sky,load('objects.json'),t,terrain);
const p=new Pilot(traffic);
const world=id=>traffic.planets.find(c=>c.id===id);
const near=(actual,expected,tol=1e-6)=>assert(Math.abs(actual-expected)<tol,actual+' vs '+expected);
const heights=[5.5032,1.058,1.55468,1.1308,-3.47231,-1.664,18.00679,-2.567,.01360];
// Measured samples include below-datum basins. AGL is always above the DEM.
assert.equal(heights.length,sites.length);
for(const [i,site] of sites.entries()){
  const b=world(site.body).body;
  const g=terrain.detail(b,site.lon,site.lat);
  assert(g);
  near(terrain.elevation(b,site.lon,site.lat),heights[i],.002);
  const [x,y,w,h]=g.bounds;
  for(const [lon,lat] of [[x,y-h/2],[x+w,y-h/2],[x+w/2,y],[x+w/2,y-h]]){
    const z=terrain.elevation(b,lon,lat);
    near(terrain.elevation(b,lon+1e-8,lat-1e-8),z,1e-5);
    near(terrain.elevation(b,lon-1e-8,lat+1e-8),z,1e-5);
  }
}
for(const {body:b} of traffic.planets.slice(1)){
  for(const lat of [-90,-89.997,-45,0,50,89.992,90]){
    near(terrain.elevation(b,-180,lat),terrain.elevation(b,180,lat));
    if(Math.abs(lat)===90)near(terrain.elevation(b,0,lat),terrain.elevation(b,180,lat));
    for(const lon of [-180,-162.67,0,98,180]){
      const g=terrain.elevation(b,lon,lat);
      const pt=positionOn(b,vertical(lat,lon),g+.22);
      const s=surfaceAt(terrain,b,pt);
      near(s.clearance,.22);near(s.lat,lat,1e-5);
    }
  }
}
near(terrain.elevation(world(399).body,-150,0),0);
assert(surfaceSpeed(.05)<surfaceSpeed(.22)&&surfaceSpeed(.22)<surfaceSpeed(1));
assert(surfaceSpeed(1)<surfaceSpeed(100)&&surfaceSpeed(100)<surfaceSpeed(1000));
for(const [x,pass] of [[1.06,true],[1.65,false],[2.55,true]]){
  const b=world(6),s={c:b,local:new V(b.r*x,2,0),q:new Quaternion()};
  assert.equal(crossesRings(s,new V(0,-4,0)),!pass);
  assert.equal(crossesRings(s,new V(0,3,0)),false);
}
console.log('DEM samples, tile seams, equator, poles, antimeridian, Saturn ring plane OK');

// Other catalogues are covered by pilot.test and avoidance.test. Keep actual
// planetary ephemerides, spin and relief throughout these long flight checks.
traffic.all=traffic.planets;traffic.rocks=[];traffic.artificial=[];
p.assist(false);
let descents=0,flights=0;
for(const dt of [.1,1/30]){
  for(const manual of [false,true])for(const b of traffic.planets.slice(1)){
    traffic.reset(t);
    const a=positionOn(b.body,vertical(21,32),b.r*(b.id===6?4.9:1.96)).applyQuaternion(attitude(b.body,t));
    p.take(a.clone().add(b.p),new Quaternion().setFromUnitVectors(new V(0,0,-1),a.normalize().negate()),b);
    p.gear=3;
    if(!manual)assert(p.skim());
    let ms=t,peak=0;
    for(let i=0;i<Math.ceil(41/dt);i++){
      const before=p.low.here;
      ms=p.step(ms,dt,new V(0,0,manual?-1:0),manual,21600);
      assert.equal(p.text,'');
      if(b.id===399&&before.height<290&&before.clearance>.85){
        assert(p.scale>=1&&p.scale<=20);
      }else assert.equal(p.scale,1);
      assert.equal(p.low.here.c,b);
      assert(p.low.here.clearance>=terrainFloor(b.body)-1e-5);
      assert(p.speed<=limit+.00001);peak=Math.max(peak,p.speed);
    }
    assert(p.low.hold&&peak>100&&p.speed<2);
    near(p.low.here.clearance,cloudTop(b.body)?2:.22,.012);
    descents++;
  }
  for(const site of sites){
    const b=world(site.body);
    const start=siteStart(site,b,t,sky,terrain);
    let ms=start.ms;
    traffic.reset(ms);p.take(start.at,start.rot,b);p.setting=.22;p.skim(site.height);
    near(p.low.here.clearance,site.height);
    for(let i=0;i<Math.ceil(130/dt);i++){
      const elapsed=i*dt;
      const y=elapsed>=20&&elapsed<23?-1:elapsed>=110&&elapsed<111?1:0;
      ms=p.step(ms,dt,new V(0,y,0),false,1);
      assert.equal(p.text,'');
      assert(p.low.here.clearance>=.04-1e-5);
      assert(p.speed<.3&&p.low.here.clearance<2);
      if(elapsed>=23&&elapsed<110)near(p.low.target,.05);
    }
    assert(p.low.target>.22);
    p.brake();const after=p.low.here.local.clone(),at=p.at.clone();
    assert.equal(p.step(ms,0,new V(0,-1,0),false,1),ms);
    assert.equal(p.at.distanceTo(at),0);
    for(let i=0;i<80;i++)ms=p.step(ms,dt,new V(),false,21600);
    assert(p.low.here.local.distanceTo(after)<.00005);
    assert.equal(p.speed,0);flights++;
    // A hidden destination initially calls for an orbital tangent. Lift
    // clear of mountain walls before attempting that shallow part of the leg.
    p.choose(world(site.body===4?399:4));p.gear=2;p.cruise=true;
    for(let i=0;i<Math.ceil(35/dt)&&p.low.here?.c===b;i++){
      ms=p.step(ms,dt,new V(),false,1);
      assert.equal(p.text,'',site.name);
    }
    assert.notEqual(p.low.here?.c,b,site.name+' could not climb out');
    assert(p.cruise);
  }
}
console.log(descents,'full-power descents,',flights,'low passes, clearance changes, body-fixed hover and valley departures OK');
