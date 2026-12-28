// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three';
import {C,limit,bodies,north,sun,end,type Body,type Sky} from './solar.ts';

export const clamp=(x:number,min=0,max=1)=>Math.max(min,Math.min(max,x));
export const smooth=(x:number)=>clamp(x)**2*(3-2*clamp(x));
export const g=.00980665; // km/s²
// Constant proper acceleration, coast at the speed limit, symmetric braking.
// Evaluate from distance so time compression never changes the speed law.
export function profile(length:number, gentle:boolean){
  const gammaMax=1/Math.sqrt(1-(limit/C)**2);
  const a=gentle?g:(gammaMax-1)*C*C/(.23*length);
  const ramp=Math.min(length/2,(gammaMax-1)*C*C/a);
  function accel(s:number){
    const x=s*a/(C*C), u=Math.sqrt(x*(2+x));
    return {t:C/a*u,tau:C/a*Math.asinh(u),v:C*u/(1+x)};
  }
  const peak=accel(ramp), cruise=(length-2*ramp)/peak.v;
  const duration=2*peak.t+cruise, proper=2*peak.tau+cruise/gammaMax;
  function state(s:number){
    s=clamp(s,0,length);
    if(s<=ramp)return accel(s);
    if(s>=length-ramp){
      const f=accel(length-s);
      return {t:duration-f.t,tau:proper-f.tau,v:f.v};
    }
    const dt=(s-ramp)/peak.v;
    return {t:peak.t+dt,tau:peak.tau+dt/gammaMax,v:peak.v};
  }
  return {a,duration,proper,state,peak:peak.v};
}

export function arrival(sky:Sky,b:Body,ms:number){
  const at=sky.pos(b,ms), up=north(b,ms);
  const light=b===sun?new V(1,0,0):sky.pos(sun,ms).sub(at).normalize();
  const east=up.clone().cross(light).normalize();
  const latitude=b.key==='saturn'?.36:.13;
  const radial=light.multiplyScalar(.56).addScaledVector(east,.84).normalize();
  radial.addScaledVector(up,latitude-up.dot(radial)).normalize();
  return radial.multiplyScalar(b.r*(b.key==='saturn'?5.9:2.96));
}

// Round the corners of short clearance doglegs, then measure actual arc length.
function track(nodes:V[]){
  const p=[nodes[0]];
  for(let i=1;i<nodes.length-1;i++){
    const v=nodes[i], a=nodes[i-1], b=nodes[i+1];
    const d=.24*Math.min(v.distanceTo(a),v.distanceTo(b));
    const l=v.clone().lerp(a,d/v.distanceTo(a)), r=v.clone().lerp(b,d/v.distanceTo(b));
    for(let j=0;j<=24;j++){
      const t=j/24;
      p.push(l.clone().lerp(v,t).lerp(v.clone().lerp(r,t),t));
    }
  }
  p.push(nodes[nodes.length-1]);
  const distances=[0];
  for(let i=1;i<p.length;i++)distances.push(distances[i-1]+p[i].distanceTo(p[i-1]));
  const length=distances[distances.length-1];
  function point(s:number){
    const i=Math.max(1,distances.findIndex(v=>v>=clamp(s,0,length)));
    return p[i-1].clone().lerp(p[i],clamp((s-distances[i-1])/(distances[i]-distances[i-1])));
  }
  return {length,point,p,distances};
}

function route(sky:Sky,from:V,b:Body,ms:number,eta:number,gentle:boolean){
  const offset=arrival(sky,b,eta), dest=sky.pos(b,eta).add(offset);
  const nodes=[from,dest];
  for(let pass=0;pass<12;pass++){
    const path=track(nodes), plan=profile(path.length,gentle);
    if(ms+plan.duration*1000>end)throw Error('도착 시점이 2050년을 넘습니다. 출발 날짜를 앞당겨 주세요.');
    let changed=false;
    // Refine encounter time against moving bodies. Avoid the outer edge of Saturn's rings.
    for(const other of bodies){
      const r=other.r*(other.key==='saturn'?2.36:1.015);
      let s=other===b?path.length:0;
      for(let k=0;k<8;k++){
        const center=sky.pos(other,ms+plan.state(s).t*1000);
        let best=Infinity;
        for(let i=1;i<path.p.length;i++){
          const a=path.p[i-1], line=path.p[i].clone().sub(a);
          const f=clamp(center.clone().sub(a).dot(line)/line.lengthSq());
          const d=a.clone().addScaledVector(line,f).distanceTo(center);
          if(d<best){best=d;s=path.distances[i-1]+line.length()*f}
        }
      }
      const center=sky.pos(other,ms+plan.state(s).t*1000);
      const delta=path.point(s).sub(center);
      if(delta.length()>=r || s<=.001 || s>=path.length-.001)continue;
      if(delta.length()<1)delta.copy(north(other,ms));
      const bend=center.add(delta.setLength(r*1.65));
      let i=1;
      while(i<nodes.length-1 && nodes[i].distanceTo(from)<s)i++;
      nodes.splice(i,0,bend);
      changed=true;break;
    }
    if(!changed)return {...path,...plan,offset};
  }
  throw Error('경로에 천체가 있습니다. 관측 위치를 바꿔 주세요.');
}

export function transfer(sky:Sky,from:V,b:Body,ms:number,gentle:boolean){
  let eta=ms;
  // Solve for the future target position, including time spent braking.
  for(let i=0;i<64;i++){
    const trip=route(sky,from,b,ms,eta,gentle);
    const next=ms+trip.duration*1000;
    if(Math.abs(eta-next)<.01)return {...trip,ms,b,gentle};
    eta=next;
  }
  throw Error('이 경로의 도착 시각을 계산할 수 없습니다. 다른 날짜를 선택해 주세요.');
}
export type Transfer=ReturnType<typeof transfer>;

// More screen time near either end, when the change in angular size is fastest.
export function progress(t:number,length:number,r1:number,r2:number){
  const l=Math.log1p(.5*length/r1), r=Math.log1p(.5*length/r2);
  const k=(l+r)*smooth(t);
  return clamp(k<l?r1*Math.expm1(k):length-r2*Math.expm1(l+r-k),0,length);
}

// Invert the cinematic clock for wall-time playback without jumping positions.
export function advance(trip:Transfer,phase:number,dt:number,rate:number,seconds:number,radius:number){
  if(!dt)return phase;
  if(!rate || phase<.14)return Math.min(rate ? .14 : 1,phase+dt/seconds);
  const timeAt=(u:number)=>trip.state(progress((u-.14)/.86,trip.length,radius,trip.b.r)).t;
  const target=timeAt(phase)+dt*rate;
  if(target>=trip.duration)return 1;
  let lo=phase,hi=1;
  for(let i=0;i<45;i++){
    const mid=(lo+hi)/2;
    if(timeAt(mid)<target)lo=mid;
    else hi=mid;
  }
  return (lo+hi)/2;
}
