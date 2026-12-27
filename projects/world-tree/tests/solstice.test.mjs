// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {solstice,detailCuts,detailDuration,detailWalk} from '../src/solstice.ts';
import {sights} from '../src/lookout.ts';
import {ground} from '../src/land.ts';
import {stride} from '../src/trail.ts';

test('cutting between nature studies is seekable and never drifts a shared observation target',()=>{
  const hero=new Vector3(-2.99,28.98,59.86);
  const aims=sights.map(s=>s.at.clone());
  let previous;
  const samples=new Map();
  let k=1;
  for(let i=0;i<detailDuration*30;i++){
    const t=i/30,shot=solstice(t,hero,16/9),{pose,time}=shot;
    const {eye,subject,wide,aperture,focus}=pose;
    assert.ok([...eye,...subject,time,wide,aperture,focus].every(Number.isFinite));
    assert.ok(eye.y-ground(eye.x,eye.z)>.3);
    assert.ok(wide>2&&wide<82&&focus>.4);
    if(t>=detailCuts[k]){k++;previous=undefined}
    if(previous){
      assert.ok(eye.distanceTo(previous.eye)<.105);
      const a=subject.clone().sub(eye),b=previous.subject.clone().sub(previous.eye);
      assert.ok(a.angleTo(b)<.033);
      assert.ok(Math.abs(wide-previous.wide)<.6);
    }
    if(i%31===0)samples.set(t,shot);
    previous=pose;
  }
  for(const [t,shot] of Array.from(samples.entries()).reverse())assert.deepEqual(solstice(t,hero,16/9),shot);
  assert.deepEqual(sights.map(s=>s.at),aims);
  assert.deepEqual(hero,new Vector3(-2.99,28.98,59.86));
  assert.equal(detailWalk(detailDuration),detailWalk(detailCuts[2]));
  assert.equal(Math.floor(detailWalk(detailDuration)/stride),16);
});
