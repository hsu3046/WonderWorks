// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Vector3 as V} from 'three';
import {nearEarth} from '../src/sgp4.ts';
import {toJ2000} from '../src/teme.ts';
const reference=JSON.parse(readFileSync(new URL('sgp4.vectors.json',import.meta.url)));
let max=0,cases=0;
for(const [id,{gp,points}] of Object.entries(reference)){
  const orbit=nearEarth(gp),p=new V();
  for(const [t,x,y,z] of points){
    assert(orbit?.(t,p));
    const error=p.distanceTo(new V(x,y,z))*1000;
    assert(error<.001,'NORAD '+id+' at '+t+' min');
    max=Math.max(max,error);cases++;
  }
}
assert.equal(cases,158);
assert.equal(nearEarth({...reference['5'].gp,motion:1}),undefined);
// Appendix C, geometric TEME of date convention (not TEME of epoch).
const date=Date.UTC(2000,0,1)+181.78495062*86400000;
const p=new V(-9060.47373569,4658.70952502,813.68673153).applyMatrix3(toJ2000(date));
const error=p.distanceTo(new V(-9059.9415541,4659.6971990,813.9569402))*1000;
assert(error<1,'TEME of date rotation');
console.log(cases,'SGP4 comparisons · max',max.toFixed(7),'m · frame test',error.toFixed(3),'m');
