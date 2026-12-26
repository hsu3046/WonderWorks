// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

async function coat(name){
  const b=await readFile(new URL('../public/animals/'+name+'.bin',import.meta.url));
  const n=b.readUInt32LE(4),count=b.readUInt32LE(8);
  const first=12+n*10;
  assert.equal(b.readUInt32LE(0),0x31574146);
  assert.equal(b.length,12+17*n+2*count);
  const points=Array.from({length:n},(_,i)=>[0,1,2].map(j=>b.readInt16LE(12+6*i+2*j)/65534));
  const normals=Array.from({length:n},(_,i)=>[0,1,2].map(j=>b.readInt8(first+2*count+3*i+j)/127));
  const index=new Uint16Array(b.buffer,b.byteOffset+first,count);
  return {points,normals,index};
}

test('squirrel corneas stay within the shallow sockets on both sides',async()=>{
  const {points}=await coat('squirrel');
  for(const sign of [-1,1]){
    const heights=[];
    for(const [px,py,pz] of points){
      const x=sign*px-.100,y=py-.197,z=pz+.371;
      if(Math.abs(x)>.048||Math.abs(z)>.044)continue;
      const u=.54*x+.841665*z,h=.841665*x-.54*z;
      if(Math.hypot(u,y)<.0155&&h<.044)heights.push(h+.195*u+.093*y+6.1*u*u+3.7*y*y);
    }
    assert.ok(heights.length>=5);
    assert.ok(Math.max(...heights)<.003);
    assert.ok(Math.max(...heights)-Math.min(...heights)>.001);
  }
});

test('the short edges of a winter coat share soft normals, including folds in the chest',async()=>{
  const {points,normals,index}=await coat('stag');
  const checked=new Set(),angles=[];
  let severe=0,chest=0;
  for(let i=0;i<index.length;i++){
    const a=index[i],b=index[i+(i%3===2?-2:1)];
    const key=Math.min(a,b)*points.length+Math.max(a,b);
    if(checked.has(key))continue;
    checked.add(key);
    const [x,y,z]=points[a],p=points[b];
    // The runtime offsets the packed Y coordinates by 0.5. Limit the
    // measurement to the body and leave the articulated legs untouched.
    if(y<-.21||y>.02||Math.hypot(p[0]-x,p[1]-y,p[2]-z)>.018)continue;
    const n=normals[a],m=normals[b];
    const dot=(n[0]*m[0]+n[1]*m[1]+n[2]*m[2])/Math.hypot(...n)/Math.hypot(...m);
    const angle=Math.acos(Math.min(1,Math.max(-1,dot)))*180/Math.PI;
    angles.push(angle);
    if(angle>40){severe++;if(x>.12)chest++}
  }
  angles.sort((a,b)=>a-b);
  assert.ok(angles.length>20000);
  assert.ok(angles[Math.floor(angles.length*.95)]<18);
  assert.ok(severe/angles.length<.001);
  assert.equal(chest,0);
});
