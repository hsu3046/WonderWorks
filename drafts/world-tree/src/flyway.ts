// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three';
import {TAU,centre,clamp,mix,smooth,trailX} from './land.ts';
import {eyries,residents,sideTwig,upperTwig} from './habitat.ts';
import type {Species} from './plumage.ts';

export type Flight={
  p:V;yaw:number;pitch:number;bank:number;wings:number;effort:number;phase:number;grip:number;
  bow?:number;press?:number;
};
export type Bird={
  kind:Species;size:number;seed:number;at:(time:number)=>Flight;
};
const wingbeats={bullfinch:9.2,waxwing:8.3,raven:3.16,eagle:2.45};
function bearing(v:V){return Math.atan2(v.x,v.z)}
function steer(a:number,b:number,t:number){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t}
function angle(v:V){return Math.atan2(v.y,Math.hypot(v.x,v.z))}
function leg(a:V,b:V,u:number,bow:number,rise:number){
  const v=u*.78+.22*smooth(0,1,u);
  const z=mix(a.z,b.z,v),high=Math.sin(Math.PI*u);
  const x=mix(a.x,b.x,v);
  const turn=mix(x,trailX(z)+bow,Math.sqrt(Math.max(0,high))*high);
  return new V(turn,mix(a.y,b.y,v)+high*rise-.116*Math.sin(u*TAU),z);
}
// Time, endpoints and the grasp pose are continuous, including when the flock loops.
// During the rest the body turns by the shortest arc in preparation for departure.
function shuttle(kind:Species,size:number,from:V,to:V,launch:number,period:number,bow:number,rise:number):Bird{
  const start=from.clone(),end=to.clone();
  start.y+=size*.289;end.y+=size*.289;
  const travel=start.distanceTo(end)/(kind==='raven'?8.5:7.85);
  const half=period*.5;
  function at(time:number):Flight{
    const tick=((time-launch)%period+period)%period;
    const r=tick>=half,local=tick%half,progress=clamp(local/travel);
    // Brief acceleration and flare on the last wingbeat, with zero end velocities.
    const ramp=(v:number)=>v<.08?v*v*(.16-v)/.0064:v;
    const u=progress<.5?ramp(progress):1-ramp(1-progress);
    const a=r?end:start,b=r?start:end,l=r?-bow:bow;
    const p=leg(a,b,u,l,rise);
    const d=leg(a,b,Math.min(u+.005,1),l,rise).sub(leg(a,b,Math.max(u-.005,0),l,rise));
    const toGo=half-local,after=local-travel;
    const flying=after<0;
    const wings=flying?1:Math.max(1-smooth(0,.39,after),1-smooth(0,.214,toGo));
    const turn=leg(b,a,.005,-l,rise).sub(b);
    const facing=b.x>trailX(b.z)?-1.08:1.1;
    const yaw=flying?bearing(d):steer(steer(bearing(d),facing,smooth(.23,1.04,after)),
      bearing(turn),1-smooth(.03,.77,toGo));
    const bank=.31*Math.sin(TAU*u)*Math.sign(l);
    const pitch=angle(d)*.64*smooth(0,.12,u)*(1-smooth(.78,1,u))+.2*Math.sin(Math.PI*smooth(.74,1,u));
    const effort=1.-.74*smooth(.18,.48,u)*(1.-smooth(.58,.79,u));
    p.y-=size*.07*(1-smooth(.01,.19,toGo)+1-smooth(0,.13,local));
    // Feet leave after the wings unfold and reach for the twig before touchdown.
    const grip=1-smooth(0,.27,local)*(1-smooth(-.44,-.067,after));
    return {p,yaw,pitch,bank,wings,effort,grip,phase:time*TAU*wingbeats[kind]};
  }
  return {kind,size,at,seed:launch*6.7};
}

const {sentinel,pinecone,alder,bend,larch,spruce,hazel,nest,rowan,cedar}=eyries;
const low=[
  shuttle('bullfinch',.226,sideTwig(sentinel),sideTwig(alder),1.14,29.4,-.84,2.21),
  shuttle('waxwing',.231,sideTwig(pinecone),upperTwig(bend),9.45,42.25,-.82,2.35),
  shuttle('raven',.56,alder.p,bend.p,14.74,53.7,-1.47,3.26),
  shuttle('bullfinch',.22,sideTwig(bend),sideTwig(larch),29.51,37.9,-1.25,1.94),
  shuttle('waxwing',.259,larch.p,upperTwig(spruce),44.25,38.9,-.52,1.74),
  shuttle('raven',.628,sideTwig(spruce),hazel.p,55.3,46.2,-2.87,4.12),
  shuttle('bullfinch',.213,sideTwig(hazel),sideTwig(nest),71.42,34.75,-2.16,2.85),
  shuttle('waxwing',.25,rowan.p,sideTwig(cedar),95.01,32.82,1.19,1.33),
  shuttle('bullfinch',.225,sideTwig(rowan),upperTwig(cedar),95.56,31.92,1.58,1.96),
];
// Airborne groups take separate lines through the sky. An eagle spends most of each
// thermal on outstretched primaries. The smaller silhouettes bound along the river.
function soar(kind:Species,size:number,i:number,curve:(t:number)=>V):Bird{
  const seed=i*2.391;
  const at=(time:number)=>{
    const p=curve(time),before=curve(time-.055),after=curve(time+.055);
    const incoming=p.clone().sub(before),outgoing=after.clone().sub(p);
    const bend=Math.atan2(incoming.z*outgoing.x-incoming.x*outgoing.z,incoming.dot(outgoing));
    const d=after.sub(before);
    const effort=kind==='eagle'?smooth(.69,.94,Math.sin(.75*time+seed)):.18+.82*smooth(-.67,.34,Math.sin(time*1.47+seed));
    const phase=seed+time*TAU*wingbeats[kind]*(1+.036*Math.sin(16*i));
    const bank=clamp(9.4*bend+.085*Math.sin(time*1.2+seed),-.65,.65);
    p.y-=Math.sin(phase)*.041*size*effort;
    return {p,yaw:bearing(d),pitch:angle(d)*.86,bank,wings:1,grip:0,effort,phase};
  };
  return {kind,size,seed,at};
}
// One of the four eagles circles lower above the open river. The observation
// lens follows this orbit from the riverbank, independently of the wingbeat.
export function thermal(t:number){
  const u=t*.465+.16;
  return new V(-1.6+14.4*Math.sin(u),33+3.5*Math.cos(u*1.13)+2.3*Math.sin(u*.73),109+18*Math.cos(u));
}
export function flock(){
  const result=[...low];
  for(const [i,{kind,p,next,size,yaw}] of residents.entries()){
    const seed=11+i*7.41,corvid=kind==='raven',finch=kind==='bullfinch';
    // A short gravity-driven hop along a twig. The return is an assisted
    // flutter, with an upstroke before launch and braking just above the bark.
    const period=[8.91,11.41,13.63][i],pause=[3.88,5.57,6.18][i];
    const hop=[.209,.242,.304][i],returning=[.378,.552,.425][i];
    const pulse=(t:number,start:number,d:number)=>Math.sin(Math.PI*clamp((t-start)/d))**2;
    result.push({kind,size,seed,at(t){
      const tick=t+[.33,-1.03,-.58][i];
      const u=tick-period*Math.floor(tick/period);
      const f=clamp(u/hop),r=clamp((u-pause)/returning);
      const launch=pulse(u,period-.172,.172)+pulse(u,pause-.22,.22);
      const settle=pulse(u,hop,.19)+pulse(u,pause+returning,.23);
      const bow=pulse(u,1.05,.68)+.77*pulse(u,1.79,.42)+pulse(u,period-2.23,.91);
      const progress=f-r;
      const pose=p.clone().lerp(next,progress);
      const lift=Math.sin(Math.PI*r);
      pose.y+=size*.289+4.905*hop*hop*f*(1-f)+size*(corvid?.43:.61)*lift;
      pose.z+=lift*size*.216;
      const mantle=pulse(u,pause-.16,returning+.41);
      const wings=.23*Math.sin(Math.PI*f)+.96*mantle+.117*pulse(u,period-3.29,.61);
      const grip=1-.42*Math.sin(Math.PI*f)-.86*lift;
      return {p:pose,yaw:yaw+progress*(finch?.81:corvid?-.66:-.87),
        pitch:.116*Math.sin(TAU*r),bank:lift*(finch?-.19:.14),
        wings,grip,effort:.92,phase:TAU*t*wingbeats[kind],
        bow,press:.064*launch+.04*settle};
    }});
  }
  for(let i=0;i<7;i++)result.push(soar('raven',.56+.056*Math.cos(i*9),i,t=>{
    const u=t*.218+i*.29+1.96;
    return new V(36*Math.sin(u)+i*.89-9,20+4.5*Math.sin(u*2+i*.62)+i*.85,97+14*Math.cos(u)-i*1.33);
  }));
  for(let i=0;i<8;i++)result.push(soar(i%3?'waxwing':'bullfinch',.224+.025*Math.sin(i),i+9,t=>{
    const u=t*.225+i*.097-1.7;
    const z=135+31*Math.sin(u)-.61*i;
    return new V(centre(z)+3*Math.cos(u)+1.03*Math.sin(i*5+u*4),2.27+.33*i+1.34*Math.cos(u*4+i),z);
  }));
  result.push(soar('eagle',.823,25,thermal));
  for(let i=1;i<4;i++)result.push(soar('eagle',.78+.033*i,i+25,t=>{
    const u=.178*t+1.7*i+.15;
    const high=i%2===0;
    const radius=(high?38:58)+6*Math.sin(u+i);
    return new V(radius*Math.sin(u),(high?130:62)+13*Math.cos(u*.85+i)+3*i,radius*Math.cos(u));
  }));
  return result;
}
