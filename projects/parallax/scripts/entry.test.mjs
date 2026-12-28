// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3 as V,Quaternion} from 'three';
import {Sky,attitude} from '../src/solar.ts';
import {Traffic} from '../src/objects.ts';
import {Pilot} from '../src/pilot.ts';
import {Terrain,positionOn,vertical} from '../src/terrain.ts';
import {entryHeight,sites,siteStart} from '../src/sites.ts';
import {EarthEntry,airDensity,entryApproach,entryLimit,entryClock,entryLoad} from '../src/entry.ts';
import {billows} from '../src/clouds.ts';
import {gridOrigins,placeGrid,pitch} from '../src/terrain-grid.ts';

const load=file=>readFileSync(new URL('../public/'+file,import.meta.url)).buffer;
const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
// All four start points and destinations must be covered by the bundled
// regional imagery. Decode the same directory consumed by the viewer.
const regional=readFileSync(new URL('../public/regions.bin',import.meta.url));
const offset=4+regional.readUInt32LE();
const plates=Object.values(JSON.parse(regional.subarray(4,offset).toString('utf8')));
let bytes=0;
for(const sheet of plates){
  assert.equal(sheet.start,bytes);
  assert.equal(sheet.lengths.length,sheet.cols*sheet.rows);
  for(const size of sheet.lengths){
    assert.equal(regional.readUInt16BE(offset+bytes),0xffd8);
    bytes+=size;
    assert.equal(regional.readUInt16BE(offset+bytes-2),0xffd9);
  }
}
assert.equal(offset+bytes,regional.length);
for(const site of sites.filter(s=>s.entry)){
  const [lat,lon]=site.entry;
  const includes=(p,x,y)=>x>=p.x&&x<=p.x+p.cols*2.25&&y<=p.y&&y>=p.y-p.rows*2.25;
  assert(plates.some(p=>includes(p,lon,lat)&&includes(p,site.lon,site.lat)),site.name);
}
const field=billows(load('billows.bin'));
assert.equal(field.image.depth,128);field.dispose();
assert.throws(()=>billows(new ArrayBuffer(12)));
near(airDensity(0),1.225);near(airDensity(60),.0003097);
near(airDensity(45),Math.sqrt(.003996*.001027));
for(let h=1;h<=150;h++)assert(airDensity(h)<airDensity(h-1));
near(entryLoad(0,.2,1).pressure,24.5);
for(const [h,v,incidence] of [[62,0,.3],[62,1.4,1],[53,8,-1],[135,18,.3],[5,.22,1]]){
  near(entryLoad(h,v,incidence).heat,0);
}
const loadAt=(v,x)=>entryLoad(60,v,x);
assert(loadAt(7,.3).heat>loadAt(4,.3).heat*2);
assert(loadAt(7,.8).heat>loadAt(7,.1).heat);
assert(loadAt(7,.8).shake>loadAt(7,.1).shake);
assert(entryLimit(50,.8)>entryLimit(50,.12));
assert.equal(entryLimit(50,-.5),Infinity);
near(entryClock(.7,.7,.5,.2,.34,.35),1);
for(const compact of [false,true]){
  const spacing=pitch(compact);
  const shifts=gridOrigins();
  for(const [lon,lat] of [[179.99999,-59.853],[-112.37,36.172],[-.000014,.000091],[0,90]]){
    placeGrid(shifts,spacing,lon,lat);
    for(let i=0;i<shifts.length-1;i++){
      const a=shifts[i],b=shifts[i+1];
      // At the transition, every fine corner lands on a coarse vertex.
      near(a.x-a.z,2*b.x);near(a.y-a.w,2*b.y);
    }
  }
}

const terrain=await Terrain.decode(load('terrain.bin'));
const sky=new Sky(load('de440.bin'),load('satellites.bin'));
const epoch=Date.UTC(2026,11,28),traffic=new Traffic(sky,load('objects.json'),epoch,terrain);
const p=new Pilot(traffic),earth=traffic.planets[3];
traffic.all=traffic.planets;traffic.rocks=[];traffic.artificial=[];
// A tangential departure can pass below the pre-entry altitude. Only a
// projected intersection should constrain the drive. Include a polar pass.
for(const lat of [0,61.3,-89.9]){
  traffic.reset(epoch);
  const q=attitude(earth.body,epoch);
  const outward=vertical(lat,0);
  const eye=positionOn(earth.body,outward,283).applyQuaternion(q).add(earth.p);
  p.take(eye,new Quaternion(),earth);
  const forward=new V(0,0,-1).applyQuaternion(q);
  const normal=outward.applyQuaternion(q);
  const s=p.low.here;
  near(entryApproach(s,forward),0);
  near(entryApproach(s,normal),0);
  near(entryApproach(s,normal.clone().negate()),1);
  const grazing=forward.clone().addScaledVector(normal,-.214).normalize();
  assert(entryApproach(s,grazing)>0&&entryApproach(s,grazing)<1);
}
const entrySites=sites.filter(s=>s.entry);
assert.equal(entrySites.length,4);
function launch(site){
  const start=siteStart(site,earth,epoch,sky,terrain,true);
  traffic.reset(start.ms);p.take(start.at,start.rot,earth);p.gear=2;assert(p.skim(.22));
  assert.equal(p.entry.heat,0);
  near(p.low.here.height,entryHeight,.0001);
  return start.ms;
}
function pass(site,hz,trim=0){
  let ms=launch(site),best=Infinity,peak=0,shake=0,hot=0,peakHeight=0,angle=0,when=0;
  const dt=1/hz;
  let crossed=false,through=false,heatEnded=false;
  p.turn(0,trim);
  for(let i=0;i<hz*(trim?56:32);i++){
    const last=ms;
    ms=p.step(ms,dt,new V(),false,1);
    assert.equal(p.text,'');
    near(ms-last,dt*1000*p.scale,.0003);
    const s=p.low.here,e=p.entry;
    assert(s.clearance>=.03999);
    assert.equal(s.c,earth);
    assert(p.scale>=1&&p.scale<=20);
    if(s.height<122&&!crossed){
      assert(p.speed>7.6&&p.speed<8.1);
      crossed=true;
    }
    if(e.heat>peak){peak=e.heat;peakHeight=s.height;angle=e.angle}
    if(e.heat>.1)hot+=dt;
    if(e.shake>shake){shake=e.shake;when=s.height}
    if(peak>.5&&e.heat===0)heatEnded=true;
    if(s.height<6.85&&s.clearance>1)through=true;
    if(s.clearance<1){near(e.heat,0);near(e.shake,0)}
    const horizontal=Math.hypot(s.lat-site.lat,(s.lon-site.lon)*Math.cos(site.lat*Math.PI/180))*111.23;
    // A shallow route can pass over the target while still high in the sky.
    if(s.clearance<1)best=Math.min(best,horizontal);
  }
  assert(crossed&&peak>.53&&shake>.25&&heatEnded);
  assert(when<peakHeight);
  if(!trim){
    assert(best<.09,site.name+' missed by '+best+' km');
    assert(through||site.name==='에베레스트');
    assert(p.low.hold&&!p.low.descending);
    near(p.scale,1);
    assert(p.speed<.4);
  }
  assert(p.hull.shield<100&&p.hull.shield>0);
  if(!trim)assert.equal(p.hull.integrity,100);
  return {best,peak,shake,hot,peakHeight,angle,shield:p.hull.shield,hull:p.hull.integrity};
}
let routes=0;
for(const site of entrySites)for(const hz of [10,30,60,120]){
  pass(site,hz);routes++;
}
const example=entrySites[1];
const shallow=pass(example,30,.25),normal=pass(example,30),steep=pass(example,30,-.4);
assert(shallow.hot>normal.hot&&normal.hot>steep.hot);
assert(shallow.angle<normal.angle&&normal.angle<steep.angle);
assert(shallow.peak<normal.peak&&normal.peak<steep.peak);
assert(shallow.shake<normal.shake&&normal.shake<steep.shake);
assert(steep.peakHeight<shallow.peakHeight);
assert(steep.hull<normal.hull&&steep.hull>0);
assert(shallow.shield<normal.shield);
assert(Number.isFinite(steep.best+shallow.best)&&steep.best>50&&shallow.best>50);
console.log('Assisted entries',routes,'+ pitch trims',JSON.stringify([shallow,normal,steep]));

// Handle hovers, pauses and switching from the middle of a pass to another body.
let ms=launch(example);
for(let i=0;i<60;i++)ms=p.step(ms,.1,new V(),false,1);
assert(p.entry.heat>.65&&p.entry.shake>.12);
const state={...p.hull},hold={...p.entry},rot=p.rot.clone(),at=p.at.clone();
for(let i=0;i<8;i++){
  assert.equal(p.step(ms,0,new V(),false,1),ms);
  assert.deepEqual({...p.entry},hold);assert.deepEqual({...p.hull},state);
  assert(rot.equals(p.rot)&&at.equals(p.at));
  assert.deepEqual(p.entry.motion(),p.entry.motion());
}
p.brake();
for(let i=0;i<25;i++)ms=p.step(ms,.1,new V(),false,1);
near(p.speed,0);near(p.entry.heat,0);near(p.entry.shake,0);
p.reset(epoch);assert.deepEqual(p.entry,new EarthEntry());

// A commanded decrease still needs a braking interval. The flame and
// heat gauge should decay before the terrain profile takes over.
ms=launch(example);
for(let i=0;i<57;i++)ms=p.step(ms,.1,new V(),false,1);
const oldSpeed=p.speed;
p.gear=0;ms=p.step(ms,.1,new V(),false,1);
assert(p.speed<oldSpeed&&p.speed>1);
for(let i=0;i<18;i++)ms=p.step(ms,.1,new V(),false,1);
assert(p.entry.heat<.005&&p.speed<.010);
p.reset(epoch);
function manual(world,angle,speed){
  traffic.reset(epoch);
  const direction=vertical(-16,-130),up=direction.clone().applyQuaternion(attitude(world.body,epoch));
  const eye=positionOn(world.body,direction,65).applyQuaternion(attitude(world.body,epoch)).add(world.p);
  const forward=new V(0,1,0).projectOnPlane(up).normalize().applyAxisAngle(new V(0,1,0).cross(up).normalize(),-angle);
  const q=new Quaternion().setFromUnitVectors(new V(0,0,-1),forward);
  p.take(eye,q,world);p.setting=speed;p.assist(false);
  let last=epoch;
  for(let i=0;i<60;i++)last=p.step(last,1/30,new V(0,0,-1),false,1);
  return {heat:p.entry.heat,shake:p.entry.shake,angle:p.entry.angle,velocity:p.speed};
}
const slow=manual(earth,.35,.45),fast=manual(earth,.35,12);
assert(slow.velocity<=.45&&slow.heat===0&&slow.shake===0);
assert(fast.heat>.45&&fast.angle>15&&fast.angle<25);
for(const b of [traffic.planets[4],traffic.planets[5]])assert.equal(manual(b,.35,12).heat,0);
assert.equal(manual(earth,-.52,12).heat,0);
console.log('OK · atmosphere, dynamic pressure, speed, clock, pause, stop, direct W, other worlds, grid continuity');
