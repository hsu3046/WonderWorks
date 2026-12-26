// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {faceWeights} from '../src/face.ts';
import {behaviour} from '../src/instinct.ts';
import {creatures} from '../src/habitat.ts';

async function mesh(name){
  const data=await readFile(new URL('../public/animals/'+name+'.bin',import.meta.url));
  const n=data.readUInt32LE(4),count=data.readUInt32LE(8);
  const points=new Int16Array(data.buffer,data.byteOffset+12,n*3);
  const index=new Uint16Array(data.buffer,data.byteOffset+12+10*n,count);
  const weights=faceWeights(name,points,index);
  assert.equal(weights.length,n*2);
  return Array.from({length:n},(_,i)=>({
    x:points[3*i]/65534,y:points[3*i+1]/65534,z:points[3*i+2]/65534,
    head:weights[2*i],grip:weights[2*i+1],
  }));
}

test('the hare muzzle follows the eyes while all four paws stay out of the head rotation',async()=>{
  const points=await mesh('hare');
  const nose=points.filter(p=>.352274*p.x+.935897*p.z>.398&&p.y>-.047);
  const eyes=points.filter(p=>.352274*p.x+.935897*p.z>.228&&p.y>.132);
  const paws=points.filter(p=>p.y<-.37);
  assert.ok(nose.length>200&&eyes.length>500&&paws.length>2000);
  assert.ok([...nose,...eyes].every(p=>p.head===255));
  assert.ok(paws.every(p=>p.head===0));
  assert.ok(points.every(p=>p.grip===0));
});

test('the cone and the chin have different attachments even where they overlap in height',async()=>{
  const points=await mesh('squirrel');
  const face=points.filter(p=>p.z<-.354&&p.y>.10);
  const cone=points.filter(p=>p.z<-.373&&p.y<-.001);
  const shared=points.filter(p=>p.z<-.368&&p.y>.05&&p.y<.069);
  const chin=p=>p.head===255&&p.grip===0;
  const scale=p=>p.head===0&&p.grip===255;
  assert.ok(face.length>400&&face.every(chin));
  assert.ok(cone.length>900&&cone.every(scale));
  assert.ok(shared.filter(chin).length>10&&shared.filter(scale).length>20);
  assert.ok(shared.every(p=>chin(p)||scale(p)));
});

test('coincident vertices across UV seams keep the same binding through a head turn',async()=>{
  for(const name of ['hare','squirrel']){
    const locations=new Map();
    let seams=0;
    for(const {x,y,z,head,grip} of await mesh(name)){
      const key=[x,y,z].join(','),value=256*head+grip;
      if(locations.has(key)){
        assert.equal(locations.get(key),value);
        seams++;
      }
      locations.set(key,value);
    }
    assert.ok(seams>1000);
  }
});

test('each squirrel settles its head before two groups of three bites, then lowers the cone',()=>{
  for(const [i,animal] of creatures.entries()){
    if(animal.name!=='squirrel')continue;
    const peaks=[];
    let seated=false,wasBiting=false,released=false,finished=false;
    // Start at the first full lift after time zero. Measure one cycle
    // without duplicating the phase offsets in the animation code.
    for(let j=0;j<1200;j++){
      const t=j/120;
      const k=behaviour(i,t,Math.PI+1.7*Math.sin(3*t),1,j%7?0:1);
      assert.ok(Object.values(k).every(Number.isFinite));
      if(!seated){
        if(k.action===0)released=true;
        if(!released||k.action!==1)continue;
        seated=true;
      }
      // The tail of a clamped sin² pulse is sin²(π), about 1.5e-32.
      if(k.bite>Number.EPSILON){
        assert.equal(k.action,1);
        assert.ok(Math.abs(k.yaw)<.06&&Math.abs(k.tilt)<.04);
      }
      if(k.bite>.9&&!wasBiting)peaks.push(t);
      wasBiting=k.bite>.9;
      if(k.action===0){finished=true;break}
    }
    assert.ok(finished);
    assert.equal(peaks.length,6);
    assert.ok(peaks[3]-peaks[2]>.42);
  }
});
