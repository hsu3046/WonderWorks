// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {centreAt, circuit, departure, roadAt, bridge, locationName, gallery, wrap} from '../src/live/lake.ts';
import {advance, vehicle, neutral, centreCar, roadMix} from '../src/live/motor.ts';
import {chassis, dashboard, driverCamera} from '../src/live/cockpit.ts';
import {valley} from '../src/live/scenery.ts';
import {forest, vertexFloats} from '../src/live/forest.ts';

const close=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const view={time:0,yaw:0,pitch:0,sun:7.6};

test('Closed shoreline follows metres through varied grades and bends without intersections',()=>{
  assert.ok(circuit>3000);
  const checkpoints=[];
  let changes=0,last=0,top=0;
  for(let s=0;s<circuit;s++){
    const p=roadAt(s);
    const a=centreAt(s),b=centreAt(s+1);
    close(Math.hypot(a[0]-b[0],a[2]-b[2]),1,.002);
    assert.ok(Math.abs(p.slope)<.07&&Math.abs(p.curvature)<1/45);
    top=Math.max(top,p.y);
    if(Math.abs(p.curvature)>.003&&Math.sign(p.curvature)!==last){
      last=Math.sign(p.curvature);changes++;
    }
    if(s%5===0){
      for(const earlier of checkpoints){
        const ds=Math.abs(earlier.s-s);
        if(Math.min(ds,circuit-ds)>30)assert.ok(distance(a,earlier.a)>24);
      }
      checkpoints.push({s,a});
    }
  }
  assert.ok(changes>=10&&top>30);
  for(const s of [-2,-.01,0,.01,2,bridge,departure]){
    const a=roadAt(s),b=roadAt(s+circuit);
    for(const key of Object.keys(a))close(a[key],b[key]);
  }
});

test('Pedals move the car, cut cruise, coast, stop and hold on a grade',()=>{
  const car=vehicle();
  advance(car,neutral(),1);
  assert.equal(car.speed,0);
  assert.equal(roadMix(car).gain,0);
  const start=dashboard(car);
  car.cruise=true;
  advance(car,{...neutral(),throttle:1},4);
  assert.equal(car.cruise,false);
  assert.ok(car.speed>9&&car.s>14);
  assert.ok(dashboard(car)[1]>start[1]&&roadMix(car).gain>.3);
  const speed=car.speed;
  advance(car,neutral(),2);
  assert.ok(car.speed<speed&&car.speed>speed*.6);
  advance(car,{...neutral(),brake:1,throttle:1},4);
  assert.equal(car.speed,0);
  car.s=gallery;
  assert.ok(roadAt(gallery).slope<-.03);
  advance(car,neutral(),4);
  assert.equal(car.s,gallery);
  assert.equal(car.speed,0);
  assert.equal(roadMix(car).gain,0);
});

test('Manual steering stays independent of the lane and remains inside the rails',()=>{
  for(const steer of [-1,1]){
    const car=vehicle(bridge);
    car.speed=12;
    const start=car.lateral;
    advance(car,{...neutral(),steer},.65);
    assert.ok(steer*(car.lateral-start)>.35);
    assert.ok(steer*car.heading>.02);
    assert.equal(view.yaw,0);
    for(let i=0;i<240;i++){
      advance(car,{...neutral(),steer,throttle:1},1/60);
      assert.ok(Math.abs(car.lateral)<=2.97);
    }
    advance(car,neutral(),6);
    close(car.steer,0);
    const s=car.s,v=car.speed;
    centreCar(car);
    assert.equal(car.s,s);
    assert.equal(car.speed,v);
    close(car.lateral,start);
  }
  const free=vehicle(bridge);
  free.speed=8;
  assert.ok(!("assist" in free));
  free.lateral=-.75;
  advance(free,neutral(),.4);
  close(free.lateral,-.75,.002);
});

test('Manual input takes over from cruise with reduced steering gain',()=>{
  const car=vehicle(bridge);
  car.cruise=true;
  advance(car,{...neutral(),steer:1},1/120);
  assert.equal(car.cruise,false);
  assert.equal(car.lateral,1.76);
  close(car.steer,Math.atan(2.78*.85*(.019+.066))*(1-Math.exp(-1/120/.26)));
  const bend=vehicle(1169);
  bend.speed=10;
  advance(bend,neutral(),.5);
  assert.equal(bend.steer,0);
  assert.ok(bend.lateral<1.6);
});

test('Full throttle reaches 99 km/h, shifts four times and keeps both dials in sync',()=>{
  const car=vehicle(departure);
  const gears=new Set([car.gear]);
  let peak=0;
  assert.deepEqual(dashboard(car).slice(2),[820,0]);
  for(let i=0;i<1800;i++){
    advance(car,{...neutral(),throttle:1},1/60);
    gears.add(car.gear);
    peak=Math.max(peak,car.speed*3.6);
    const [tach,speed,rpm,kmh]=dashboard(car);
    assert.equal(kmh,Math.round(car.speed*3.6));
    assert.equal(rpm,Math.round(car.rpm/10)*10);
    assert.ok(rpm>=820&&rpm<5000&&car.speed*3.6<=99);
    close((speed/2.18+1)*50,car.speed*3.6);
    close((tach/2.18+1)*4000,car.rpm);
  }
  assert.equal(gears.size,5);
  assert.equal(peak,99);
  advance(car,{...neutral(),brake:1},7);
  assert.deepEqual(dashboard(car).slice(2),[820,0]);
});

test('Automatic touring rounds every bend and crosses the start twice without a reset',()=>{
  const car=vehicle(departure);
  car.cruise=true;
  const stops=new Set();
  let travelled=0,wraps=0,slowest=Infinity,fastest=0;
  const idle=neutral();
  for(let i=0;i<16000&&travelled<circuit*2;i++){
    const old=car.s;
    advance(car,idle,1/30);
    const ds=wrap(car.s-old);
    assert.ok(ds>0&&ds<.6);
    travelled+=ds;
    if(car.s<old)wraps++;
    if(i>300)slowest=Math.min(slowest,car.speed);
    fastest=Math.max(fastest,car.speed);
    assert.ok(Math.abs(car.lateral-1.76)<.11);
    stops.add(locationName(car.s));
  }
  assert.equal(stops.size,8);
  assert.equal(wraps,2);
  assert.ok(travelled>=circuit*2&&car.clock>460&&car.clock<510);
  assert.ok(slowest>7&&slowest<10&&fastest<15);
});

test('Both cameras and suspension cross the seam and give the same drive at different frame rates',()=>{
  for(const rear of [true,false]){
    const shot=s=>{
      const car=vehicle(s);car.speed=12;
      return driverCamera(car,view,rear,1.78,chassis(car));
    };
    const a=shot(-.001),b=shot(.001);
    close(distance(a,b),.002,.0001);
    for(let i=4;i<a.length;i++)close(a[i],b[i],.0001);
  }
  const run=fps=>{
    const car=vehicle(departure);
    for(let i=0;i<fps*9;i++)advance(car,{throttle:1,brake:0,steer:i>=fps*2&&i<fps*2.5?-.8:0},1/fps);
    return car;
  };
  for(const fps of [24,30,60])assert.deepEqual(run(fps),run(120));
});

test('Road strips, landmark normals and every level of vegetation are valid GPU inputs',()=>{
  const parts=valley();
  const strips=parts.filter(batch=>batch.section);
  assert.equal(strips[0].section[0],0);
  assert.equal(strips.at(-1).section[1],circuit);
  strips.slice(1).forEach((b,i)=>assert.equal(strips[i].section[1],b.section[0]));
  const plants=forest(new Float32Array(),false,true);
  for(const b of plants){
    assert.equal(b.stations.length*8,b.instances.length);
    assert.ok(b.stations.every((s,i)=>s>=0&&s<circuit&&(!i||s>=b.stations[i-1])));
    if(b.fine)assert.ok(plants.some(c=>!c.fine&&c.tree&&c.stations.every((s,i)=>b.stations[i]===s)));
  }
  let bytes=0;
  for(const {vertices,indices,instances} of [...parts,...plants]){
    assert.ok(vertices.every(Number.isFinite)&&instances.every(Number.isFinite));
    assert.equal(vertices.length%vertexFloats,0);
    assert.ok(indices.every(i=>i<vertices.length/vertexFloats));
    for(let i=0;i<vertices.length;i+=vertexFloats){
      assert.ok(Math.hypot(vertices[i+4],vertices[i+5],vertices[i+6])>.9,'degenerate surface normal');
    }
    bytes+=vertices.byteLength+instances.byteLength+indices.byteLength;
  }
  assert.ok(bytes<36*1024*1024);
});
