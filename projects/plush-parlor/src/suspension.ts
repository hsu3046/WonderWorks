// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { RigidBody,Vector } from '@dimforge/rapier3d-compat';
import { extension } from './bay.ts';

const clamp=(v:number,cap:number)=>Math.min(cap,Math.max(-cap,v));
export const pulleyY=.681+extension.height;
export const caseMass=(s:number)=>.13+.42*s*s;

// Small-angle telescoping pendulum, in the two vertical planes of the track.
// The slide bears most of the force. The remaining play is excited by changes
// in rail speed, angled cable tension and reactions at the two separate arms.
class Lean {
  angle=0;
  rate=0;
  lastRail=0;
  advance(dt:number,length:number,oldLength:number,rail:number,jerk:number,
    contact:number,mass:number,frequencySq:number) {
    // Conserve angular momentum as the unsupported length changes.
    this.rate*=(oldLength/length)**2;
    this.rate+=(-.158*(rail-this.lastRail)+jerk+.057*clamp(contact,4)*dt/mass)/length;
    this.lastRail=rail;
    this.rate-=frequencySq*this.angle*dt;
    this.rate*=Math.exp(-2.91*dt);
    const next=this.angle+this.rate*dt;
    // A rubber bushing limits travel, particularly at full extension.
    this.angle=clamp(next,Math.min(.041,.012/length));
    if(this.angle!==next)this.rate*=.27;
  }
}

export class Suspension {
  across=new Lean();
  depth=new Lean();
  private previousVertical=0;
  private span=0;

  advance(head:RigidBody,dt:number,s:number,x:number,y:number,z:number,vx:number,vy:number,vz:number,reaction:Vector){
    const p=head.translation(),v=head.linvel(),q=head.rotation(),omega=head.angvel();
    const mass=caseMass(s)+.20*s*s;
    const length=pulleyY-y+.044*s;
    const old=this.span||length;
    const dv=vy-this.previousVertical;
    // Gravity, plus the centring stiffness of the guide sleeve. The coiled lead
    // feeds into the right of the head, slightly forward of the rod centre line.
    const frequencySq=9.81/length+.51*s*s/(mass*length*length);
    this.across.advance(dt,length,old,vx,.148*dv,reaction.x,mass,frequencySq);
    this.depth.advance(dt,length,old,vz,-.071*dv,reaction.z,mass,frequencySq);
    this.span=length;this.previousVertical=vy;
    const a=this.across,b=this.depth;
    const horizontal=(error:number,speed:number,plane:Lean)=>{
      const offset=error+plane.angle*length;
      const targetSpeed=speed+plane.rate*length-vy*plane.angle;
      return clamp(mass*(1024*offset+46.72*targetSpeed),11*s);
    };
    // The actual head has mass, travel and a finite drive force, so contact can
    // stall the motor before it crushes a pile. The cable supports its own dead weight.
    const h=y-p.y+.5*length*(a.angle*a.angle+b.angle*b.angle);
    const vertical=mass*(1681*h+67.24*(vy-v.y));
    const forceY=Math.min(14*s,Math.max(-6.5*s*s,vertical));
    head.applyImpulse({x:dt*horizontal(x-p.x,vx-v.x,a),y:dt*forceY,z:dt*horizontal(z-p.z,vz-v.z,b)},true);
    // A torsion spring at the collar keeps the head aligned with the stem. Impact
    // on a single paddle and the moment of a dangling prize can tilt it independently.
    const tilt=(angle:number,speed:number)=>{
      const stop=angle-clamp(angle,.047);
      return dt*((11.5*angle+47*stop)*s**3.5+.285*speed*s**3.8);
    };
    head.applyTorqueImpulse({
      x:tilt(-b.angle-2*Math.atan2(q.x,q.w),-b.rate-omega.x),y:0,
      z:tilt(a.angle-2*Math.atan2(q.z,q.w),a.rate-omega.z),
    },true);
  }
}
