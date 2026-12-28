// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {begin,end,sun,earth,moon,type Body,type Sky} from './solar.ts';
import {satellitePosition,type Contact,type Traffic} from './objects.ts';

// Build an instantaneous Kepler ellipse from a relative SPK position and velocity.
// Points are measured from the central body. The ship still navigates on DE440s.
export function orbitalPath(sky:Sky,b:Body,ms:number,count=160){
  const center=b===moon?earth:sun;
  const rel=(t:number)=>sky.pos(b,t).sub(sky.pos(center,t));
  const a=Math.max(begin,ms-60000),z=Math.min(end,ms+60000);
  const r=rel(ms),v=rel(z).sub(rel(a)).multiplyScalar(1000/(z-a));
  const h=r.clone().cross(v);
  const mu=b.gm+center.gm,semilatus=h.lengthSq()/mu;
  const x=r.clone().normalize();
  const eccentricity=v.cross(h).multiplyScalar(1/mu).sub(x);
  const y=h.normalize().cross(x);
  return Array.from({length:count},(_,i)=>{
    const angle=i*Math.PI*2/count;
    const unit=x.clone().multiplyScalar(Math.cos(angle)).addScaledVector(y,Math.sin(angle));
    return unit.multiplyScalar(semilatus/(1+eccentricity.dot(unit)));
  });
}
export function contactPath(c:Contact,traffic:Traffic,count=128){
  if(!c.orbit)return [];
  const {A,B,e,n}=c.orbit;
  if(c.kind!=='rock')return Array.from({length:count},(_,i)=>{
    const position=c.p.clone();
    satellitePosition(c,traffic.last+2*Math.PI/n*i/count,traffic.satelliteFrame,position);
    return position;
  });
  return Array.from({length:count},(_,i)=>{
    const angle=i*Math.PI*2/count;
    return A.clone().multiplyScalar(Math.cos(angle)-e).addScaledVector(B,Math.sin(angle));
  });
}
