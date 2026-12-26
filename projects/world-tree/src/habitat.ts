// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import {CatmullRomCurve3,Vector3 as V} from 'three';
import {denSites,ground,trailX} from './land.ts';

// The contact point is shared by claw, snow ridge, twig and the endpoints of flights.
function roost(z:number,offset:number,rise:number,length:number,radius:number,reach:number){
  const x=trailX(z)+offset,s=Math.sign(offset);
  const p=new V(x,ground(x,z)+rise,z);
  const trunk=new V(x+s*length,0,z+reach);
  trunk.y=ground(trunk.x,trunk.z);
  return {p,trunk,radius,s};
}
export const eyries={
  sentinel:roost(219.93,2.46,.984,3.26,.137,-1.32),
  pinecone:roost(208.7,2.63,.898,2.84,.102,-1.8),
  alder:roost(200.8,-2.42,2.42,2.41,.084,-.71),
  bend:roost(175.6,3.44,2.94,3.58,.101,-1.11),
  larch:roost(151.3,2.75,2.01,3.36,.092,-.83),
  spruce:roost(127.6,2.29,1.27,3.9,.132,-.64),
  hazel:roost(106.72,3.8,2.28,3.9,.106,.84),
  nest:roost(86.87,3.14,2.73,4.03,.19,-.35),
  rowan:roost(69.91,-3.67,1.91,3.11,.077,-1.53),
  cedar:roost(56.1,2.71,1.66,2.94,.119,-1.46),
};
export type Eyrie=typeof eyries.sentinel;

const at=(index:number)=>{
  const [z,dx]=denSites[index];
  const x=trailX(z)+dx;
  return new V(x,ground(x,z),z);
};
export const creatures=[
  {name:'owl',p:eyries.sentinel.p,yaw:-.59,size:.678},
  {name:'owl',p:eyries.nest.p,yaw:-1.53,size:.655},
  {name:'fox',p:at(0),yaw:-.28,size:.708},
  {name:'fox',p:at(1),yaw:-1.38,size:.697},
  {name:'hare',p:at(2),yaw:-.93,size:.508},
  {name:'hare',p:at(3),yaw:-1.71,size:.472},
  {name:'hare',p:at(4),yaw:.66,size:.523},
  {name:'hare',p:at(5),yaw:-.62,size:.537},
  {name:'hare',p:at(6),yaw:-2.37,size:.436},
  {name:'squirrel',p:eyries.pinecone.p,yaw:2.53,size:.407},
  {name:'squirrel',p:eyries.spruce.p,yaw:2.14,size:.412},
  {name:'squirrel',p:eyries.cedar.p,yaw:2.48,size:.392},
] as const;
export const shelters=Object.values(eyries);
// A second fork for smaller visitors, clear of the owl and the squirrel.
export function sideTwig({p,s,radius}:Eyrie){
  const q=p.clone().add(new V(s*1.17,.32+radius,.69));
  return q;
}
// Use the same curve for the branch mesh, the landing and the next foothold.
// At k=4 the twig passes through the original roost. k increases towards its tip.
export const twigRadius=(k:number)=>.065-.0035*k;
export function upperFork({p,s}:Eyrie){
  const c=p.clone().add(new V(s*1.72,.809,-.46));
  return new CatmullRomCurve3([c.clone().add(new V(s*.38,-.074,-.085)),c,
    c.clone().add(new V(-s*.36,.029,-.02)),c.clone().add(new V(-s*.72,-.004,-.13)),
    c.clone().add(new V(-s*.96,.12,-.26))]).getPoints(16);
}
export function upperTwig(site:Eyrie,k=4){
  const p=upperFork(site)[k];
  p.y+=twigRadius(k)*.975;
  return p;
}
const {larch,rowan}=eyries;
export const residents=[
  {kind:'bullfinch',p:upperTwig(larch),next:upperTwig(larch,3),size:.226,yaw:-1.56},
  {kind:'waxwing',p:upperTwig(larch,8),next:upperTwig(larch,10),size:.25,yaw:.28},
  {kind:'raven',p:upperTwig(rowan),next:upperTwig(rowan,7),size:.61,yaw:.11},
] as const;
export const tracks=creatures.filter(a=>a.name==='fox'||a.name==='hare');
// Clearance encloses the full wing stretch, tail or arc of a run. Keep
// planting independent of the visible body size at each roost or den.
const reach=[.813,.75,.87,.815,.56,.51,.58,.604,.445,.48,.49,.46] as const;
export const wildlifeSpace=(x:number,z:number,r:number)=>
  creatures.some((a,i)=>Math.hypot(a.p.x-x,a.p.z-z)<r+reach[i]*1.12+.52);
