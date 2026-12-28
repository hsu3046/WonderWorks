// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Quaternion,Vector3 as V} from 'three';
import type {Contact} from './objects.ts';
import {mixIn} from './terrain.ts';

// Numerically stable first intersection of two moving spheres over one step.
export function intercept(start:V,delta:V,r:number){
  const a=delta.lengthSq(),b=start.dot(delta);
  if(!a||b>=0)return 1;
  const c=start.lengthSq()-r*r;
  if(c<=0)return 0;
  const disc=b*b-a*c;
  if(disc<0)return 1;
  return Math.min(1,c/(-b+Math.sqrt(disc)));
}
export type Forecast={
  c:Contact,time:number,gap:number,speed:number,away:V,axis:V,critical:boolean
};
export type Impact={c:Contact,speed:number,fraction:number,local:boolean};
type Burn={forecast:Forecast,offset:V,age:number,duration:number};
export const envelope=(c:Contact)=>c.r+.0016; // 1.6 m reference vehicle radius

// Linear short-horizon CPA. start and delta are ship minus object in the same
// frame. 'dt' is display time. 'seconds' is time in the contact's own model.
export function forecast(c:Contact,start:V,delta:V,dt:number,seconds:number){
  const a=delta.lengthSq(),b=start.dot(delta);
  if(a<1e-18||b>=0||dt<=0||seconds<=0)return;
  const fraction=-b/a,time=dt*fraction;
  if(time>5.5)return;
  const gate=envelope(c)+.003+Math.min(.018,.48*c.r);
  if(start.lengthSq()-b*b/a>gate*gate)return;
  const away=start.clone().addScaledVector(delta,fraction);
  const gap=away.length()-envelope(c);
  return {c,time,gap,speed:Math.sqrt(a)/seconds,away,axis:delta.clone().normalize(),
    critical:gap<.0015+Math.min(.006,c.r*.22)};
}

export class Avoidance {
  enabled=true;
  impact?:Impact;
  alert?:Forecast;
  burn?:Burn;
  cleared?:Contact;
  shift=new V();
  bank=0;
  drillGap=Infinity;
  passed=false;
  private linger=0;
  private clearTime=0;
  private best?:Forecast;
  reset(){
    this.impact=this.burn=this.cleared=this.alert=this.best=undefined;
    this.linger=this.clearTime=this.bank=0;
    this.drillGap=Infinity;this.passed=false;
    this.shift.setScalar(0);
  }
  begin(dt:number){
    this.best=undefined;
    this.shift.setScalar(0);
    this.clearTime-=dt;
    if(this.clearTime<=0)this.cleared=undefined;
    if(!this.enabled)this.burn=undefined;
    this.bank=0;
  }
  consider(c:Contact,start:V,delta:V,dt:number,seconds:number){
    const hit=forecast(c,start,delta,dt,seconds);
    if(!hit)return;
    const other=this.best;
    if(!other||hit.critical&&!other.critical||hit.critical===other.critical&&hit.time<other.time)this.best=hit;
  }
  steer(rot:Quaternion,dt:number){
    const f=this.best;
    if(f){
      this.alert=f;this.linger=.28;
    }else if(this.alert){
      this.linger-=dt;
      if(this.linger<=0&&!this.burn)this.alert=undefined;
    }
    const right=new V(1,0,0).applyQuaternion(rot);
    if(this.enabled&&f?.critical&&!this.burn&&f.time<=2.45&&f.time>dt){
      const away=f.away.clone();
      if(away.length()<.0004)away.copy(right).projectOnPlane(f.axis);
      if(away.lengthSq()<1e-9)away.set(0,1,0).applyQuaternion(rot).projectOnPlane(f.axis);
      // Spend a finite amount of time on a lateral manoeuvre and then cancel
      // the side velocity. Never displace an obstacle to manufacture a miss.
      const duration=Math.max(.12,Math.min(1.38,f.time*.69));
      const offset=Math.min(.085*duration,Math.max(0,-f.gap)+.008+Math.min(.022,f.c.r*.42));
      this.burn={forecast:f,offset:away.setLength(offset),age:0,duration};
    }
    const burn=this.burn;
    if(burn){
      const t=burn.age/burn.duration;
      burn.age+=dt;
      const u=Math.min(1,burn.age/burn.duration);
      this.shift.copy(burn.offset).multiplyScalar(mixIn(u)-mixIn(t));
      this.bank=-Math.sin(Math.PI*u)*.085*right.dot(burn.offset)/Math.max(.00001,burn.offset.length());
      this.alert=burn.forecast;
      if(u>=1){
        this.cleared=burn.forecast.c;this.clearTime=1.65;
        this.burn=this.alert=undefined;
      }
    }
    return this.shift;
  }
  measurePass(c:Contact,start:V,delta:V){
    // Record the closest point of the travelled segment, including pilot input
    // and any autopilot correction. A projected miss is not a measured gap.
    const length=delta.lengthSq();
    if(!length)return;
    const t=-start.dot(delta)/length;
    const gap=start.clone().addScaledVector(delta,Math.max(0,Math.min(1,t))).length()-envelope(c);
    this.drillGap=Math.min(this.drillGap,gap);
    this.passed=t<=0;
  }
  strike(c:Contact,speed:number,fraction:number){
    this.impact={c,speed,fraction,local:!!c.flyby};
    this.alert=this.burn=this.cleared=undefined;this.bank=0;
  }
}
