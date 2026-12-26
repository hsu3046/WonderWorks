// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import {Vector3 as V} from 'three';
import {stride,Tracks} from './tracks.ts';
import type {Pose} from './flight.ts';
import {clamp,ground,mix,smooth,trailX,trailY} from './land.ts';

// Nominal standing height includes the winter boots. Sightline is measured
// from the packed snow to the eyes, slightly below the crown of the head.
export const entry=224,foot=13,stature=1.60,eyeHeight=stature-.10;
const cells=(entry-foot)*16;
const lengths=new Float64Array(cells+1);
// Arc length includes the grade so a tight bend needn't become a sprint.
for(let i=1;i<=cells;i++){
  const z=entry-i/16,prev=z+1/16;
  lengths[i]=lengths[i-1]+Math.hypot(1/16,trailX(z)-trailX(prev),trailY(z)-trailY(prev));
}
export const routeLength=lengths[cells],pace=1.71;
export function distanceAt(z:number){
  const f=clamp(16*(entry-z),0,cells),i=Math.min(Math.floor(f),cells-1);
  return mix(lengths[i],lengths[i+1],f-i);
}
export function zAt(metres:number){
  const s=clamp(metres,0,routeLength);
  let lo=0,hi=cells;
  while(hi-lo>1){
    const m=(lo+hi)>>1;
    if(lengths[m]<s)lo=m;else hi=m;
  }
  return entry-(lo+(s-lengths[lo])/(lengths[hi]-lengths[lo]))/16;
}
export const landings=[
  {label:'숲 입구',z:entry},{label:'개울가',z:184},{label:'흰 사슴',z:41},{label:'올려다보기',z:foot},
] as const;
export {stride};
function gaze(z:number){
  const x=trailX(z);
  // Follow the bend with the eyes before the feet get there. Turn towards the tree where
  // the mountain stream opens out, then lower the gaze again for the animals on its bank.
  const ahead=9;
  const path=Math.atan2(trailX(z-ahead)-x,ahead);
  const north=Math.atan2(-x,z);
  const clearing=smooth(0,1,(204-z)/16)*(1-smooth(0,1,(181-z)/12));
  const drift=.23+.69*clearing+.52*smooth(0,1,(159-z)/14)*(1-smooth(0,1,(133-z)/14));
  let heading=mix(path,north,drift);
  let elevation=.008+.014*Math.sin(z*.24)+.24*smooth(0,1,(211-z)/17);
  const visit=(start:number,peak:number,leave:number,end:number)=>
    smooth(end,leave,z)*(1-smooth(peak,start,z));
  elevation+=.045*clearing;
  elevation=mix(elevation,.013,visit(180,172,163,154));
  elevation+=.128*visit(163,150,138,128);
  elevation=mix(elevation,.045,visit(143,127,110,95));
  elevation=mix(elevation,.46,visit(110,95,83,71));
  elevation=mix(elevation,.052,visit(87,73,62,53));
  elevation+=.13*visit(70,57,52,44);
  const hart=visit(52,43,37,29);
  elevation=mix(elevation,.145,hart);
  heading=mix(heading,-.32,hart);
  // Short glances into the verge. They ease away before a nearby subject would
  // require a sharp turn of the head. The path remains in peripheral vision.
  const glance=(v:number,azimuth:number,tilt:number)=>{
    heading=mix(heading,azimuth,v);
    elevation=mix(elevation,tilt,v);
  };
  glance(smooth(220.1,223,z),-.09,-.072);
  glance(visit(222,218.7,217.8,214),-.62,-.243);
  glance(visit(216,212.9,211.2,207.4),-.308,-.098);
  glance(visit(207,202.6,201.6,197.2),-.081,-.126);
  glance(visit(179.5,172.1,169.8,162.6),.235,-.037);
  glance(visit(137.5,132,130.6,126),.52,-.076);
  glance(visit(128,122,121,116.5),.704,-.212);
  glance(visit(98,92,90.7,85),.086,.364);
  glance(visit(83,77.5,76.3,71),-.021,-.17);
  // The eye follows the path at the feet in the enclosed woods. Lift
  // towards the crown only in the clearings and at the roots.
  elevation-=.068*(1.-clearing)*(1.-smooth(.07,.36,elevation))*smooth(37,65,z);
  const under=smooth(0,1,(37-z)/22);
  heading=mix(heading,north+.17,under);
  elevation=mix(elevation,.53,under);
  elevation=mix(elevation,1.408,1-smooth(13,23,z));
  return {heading,elevation};
}
export function onFoot(metres:number,aspect:number,sway=1,side=0):Pose{
  const z=zAt(metres),x=trailX(z);
  const narrow=1-smooth(.45,1,aspect);
  const phase=metres*Math.PI/stride;
  const heel=sway*smooth(0,3,metres)*smooth(0,5,routeLength-metres);
  const dx=side+.021*Math.sin(phase)*heel;
  const eye=new V(x+dx,ground(x+dx,z)+eyeHeight-.014*Math.cos(2*phase)*heel,z);
  // A symmetric distance filter smooths glances without frame-dependent camera lag.
  // Taper the kernel at the foot so the last angle still reaches the star.
  const spacing=.88*smooth(0,4,routeLength-metres);
  let heading=0,elevation=0;
  for(let i=-4;i<=4;i++){
    const aim=gaze(zAt(metres+spacing*i)),k=(5-Math.abs(i))/25;
    heading+=k*aim.heading;elevation+=k*aim.elevation;
  }
  const clearing=(1-smooth(188,204,z))*smooth(169,181,z);
  const under=1-smooth(15,37,z);
  const fov=61+8*clearing+12*under+14*narrow-4*smooth(219,224,z);
  const look=new V(Math.sin(heading)*Math.cos(elevation),Math.sin(elevation),-Math.cos(heading)*Math.cos(elevation));
  return {eye,subject:eye.clone().addScaledVector(look,12),wide:fov,aperture:0,focus:10};
}

// A guided walk and direct input share a distance. Manual movement is constrained to the
// packed snow, not aimed down the gaze vector. Looking straight up cannot lift the eye.
export class Walk {
  distance=0;
  auto=true;
  target=0;
  side=0;
  readonly tracks=new Tracks();
  get footfalls(){return this.tracks.count}
  private sway=0;
  private readonly held=new Set<string>();
  get moving(){return this.auto||this.held.size>0||Math.abs(this.target-this.distance)>.001}
  get end(){return this.distance>=routeLength-.001}
  get fraction(){return this.distance/routeLength}
  release(){this.held.clear()}
  // Taking the reins from the guide must not lift a finger still on WASD.
  takeOver(){if(this.auto){this.auto=false;this.target=this.distance}}
  halt(){this.auto=false;this.target=this.distance;this.release()}
  seek(m:number){
    this.halt();
    this.target=this.distance=clamp(m,0,routeLength);
    this.sway=this.side=0;this.tracks.lift();
  }
  resume(){
    if(this.end)this.seek(0);
    this.release();this.auto=true;
  }
  wheel(m:number,jump=false){
    this.auto=false;
    this.target=clamp(this.target+m,0,routeLength);
    if(jump){this.distance=this.target;this.tracks.lift()}
  }
  key(k:string,down:boolean){
    if(!down){this.held.delete(k);return}
    if(k!=='Shift'&&!this.held.has(k)){
      this.auto=false;
      // Even a tap shorter than one render interval produces a small deliberate step.
      const nudge=k==='KeyW'&&!this.held.has('KeyS')?.23:k==='KeyS'&&!this.held.has('KeyW')?-.23:0;
      this.target=clamp(this.distance+nudge,0,routeLength);
    }
    this.held.add(k);
  }
  advance(dt:number,reduced:boolean,aspect:number) {
    const key=(code:string)=>Number(this.held.has(code));
    const speed=pace*(this.held.has('Shift')?2.35:1);
    const prev=this.distance,side=this.side;
    if(this.auto){
      this.target=this.distance=Math.min(routeLength,this.distance+pace*dt);
      this.side*=Math.exp(-dt*2.4);
      if(this.end){this.distance=this.target=routeLength;this.auto=false}
    }else{
      const direction=key('KeyW')-key('KeyS');
      if(direction){
        this.distance=this.target=clamp(this.distance+speed*dt*direction,0,routeLength);
      }else{
        this.distance=mix(this.distance,this.target,1-Math.exp(-dt*12));
        if(Math.abs(this.distance-this.target)<.002)this.distance=this.target;
      }
      this.side=clamp(this.side+dt*(key('KeyD')-key('KeyA'))*1.25,-.84,.84);
    }
    // A scrub or landmark selection teleports the odometer, never the sound clock.
    if(dt)this.tracks.move(prev,this.distance,side,this.side,zAt);
    const speedFactor=dt ? Math.min(1,Math.abs(this.distance-prev)/(pace*dt)):0;
    this.sway=mix(this.sway,speedFactor,1-Math.exp(-dt*9));
    return onFoot(this.distance,aspect,reduced?0:this.sway,this.side);
  }
}
