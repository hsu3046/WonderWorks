// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {duration} from '../time.ts';
const {sin, cos, abs, min, max} = Math;
export const aspect = 1920 / 804;
export const speed = 15.6;
export const elevation = 6.4;
export const wheelbase=2.78;
export const lap=speed*duration;
const cycle=2*Math.PI/duration;
export const clamp = (x: number, a: number, b: number) => max(a, min(b, x));
export function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t*t*(3-2*t);
}

// Same coordinates (metres, positive Z forward) as renderer/world.hpp.
export const nativeCenter = (z: number) => 5.55*sin(.025*z+1.01)+2.38*sin(.037*z+3.05)+1.65*cos(.013*z);
const nativeGrade=(z:number)=>.64*sin(.024*z-.4)+.32*sin(.045*z+.7);
const joinEnd=lap-6,joinLength=120,joinStart=joinEnd-joinLength;
// Fit one bend with matching position, tangent and curvature at both ends.
// Interpolating the two original paths directly adds an extra S-bend.
function closeBend(){
  const slope=(s:number)=>(nativeCenter(s+.01)-nativeCenter(s-.01))/.02;
  const curve=(s:number)=>(nativeCenter(s+.01)-2*nativeCenter(s)+nativeCenter(s-.01))/.0001;
  const a=nativeCenter(joinStart),b=slope(joinStart)*joinLength,c=curve(joinStart)*joinLength**2/2;
  const end=joinEnd-lap;
  const dx=nativeCenter(end)-a-b-c,dv=slope(end)*joinLength-b-2*c,dc=curve(end)*joinLength**2-2*c;
  const d=10*dx-4*dv+dc/2,e=-15*dx+7*dv-dc,f=6*dx-3*dv+dc/2;
  return (z:number)=>{
    const s=z-lap*Math.floor(z/lap);
    if(s<=joinStart)return nativeCenter(s);
    if(s>=joinEnd)return nativeCenter(s-lap);
    const t=(s-joinStart)/joinLength;
    return a+t*(b+t*(c+t*(d+t*(e+t*f))));
  };
}
export const center=closeBend();
// Blend the heightfields without introducing a step in the grade.
function periodic(z:number,profile:(z:number)=>number){
  const s=z-lap*Math.floor(z/lap);
  const t=clamp((s-joinStart)/joinLength,0,1);
  if(!t)return profile(s);
  const weight=t*t*t*(10+t*(6*t-15));
  return profile(s)*(1-weight)+profile(s-lap)*weight;
}
const grade=(z:number)=>periodic(z,nativeGrade);
// Signed curvature of the lane just ahead of the front axle. Evaluate in
// route space so seeking, reversing a frame and changing speed agree.
export function steering(time:number) {
  const z=time*speed+4;
  const a=center(z-5), b=center(z), c=center(z+5);
  const slope=(c-a)/10;
  const curvature=(a-2*b+c)/(25*(1+slope*slope)**1.5);
  return 16.4*Math.atan(wheelbase*curvature);
}

// Use the route clock for both dials. The tachometer responds first to
// engine load on a climb, while indicated speed eases into and out of bends.
export function instruments(time:number,ride=suspension(time)) {
  const z=time*speed;
  const climb=(grade(z+6)-grade(z-6))/12;
  const bend=steering(time+.65);
  const phase=cycle*time;
  const cruise=.027*sin(phase*4)+.009*sin(phase*11+.4);
  const pace=cruise-.66*bend*bend-.58*climb;
  const revs=.83*pace+2.24*climb+.008*sin(phase*17)+.003*sin(phase*43);
  // Slightly different resonances at each needle, with a shared response to
  // axle movement. Whole cycles per lap keep the tremor continuous at wrap.
  const tachFlutter=.0062*sin(124*phase+sin(11*phase))+.15*ride.heave;
  const speedFlutter=.0052*cos(153*phase+.75*sin(13*phase))+.13*ride.heave;
  return [-.89+revs+tachFlutter,-.32+pace+speedFlutter] as const;
}

// The shadow map resolves individual branches. For the broader light through
// the canopy, project nearby crowns onto the route along the sun's azimuth.
export function canopyLight(trees:Float32Array) {
  const crowns:{x:number; z:number; weight:number}[]=[];
  for(let i=0;i<trees.length;i+=4){
    const z=trees[i+2], offset=nativeCenter(z)-trees[i];
    if(z>=0&&z<lap&&offset>0&&offset<24)crowns.push({x:center(z)-offset,z,weight:min(1,abs(trees[i+3])/16)});
  }
  return (time:number)=>{
    const z=time*speed+4, x=center(z);
    let cover=0;
    for(const tree of crowns){
      const distance=tree.z-z-(x-tree.x)*.911/.4116;
      const gap=distance-lap*Math.round(distance/lap);
      if(abs(gap)<60)cover+=tree.weight*Math.exp(-gap*gap/260);
    }
    const opening=1-smooth(.3,11.5,cover);
    return .64+.53*opening+.052*sin(5*cycle*time+.35*sin(3*cycle*time));
  };
}
export function nativeGround(x: number, z: number) {
  const k = max(0, abs(x)-4.1);
  const low = sin(x*.52+z*.23)*cos(z*.41)+.32*sin(x*1.87-z*.79)+.12*sin(x*4+z*2);
  const hill = .31+.153*sin(z*.053)+.1*sin(z*.117+1.7);
  const bank = x>0 ? k*hill+.75*low : -k*(.39+.18*cos(z*.05))+.38*low;
  return nativeGrade(z)-.017*min(abs(x),4)+smooth(0,2.6,k)*bank;
}
export const ground=(x:number,z:number)=>periodic(z,s=>nativeGround(x,s));
// Distance, strength and side of each interruption in the road. The sound
// mix and suspension sample the very same front and rear wheel contacts.
export const joints=[
  [38.7,.42,-1],[93.6,.64,1],[100.2,.31,1],[174.5,.49,-1],
  [248.6,.62,1],[294.2,.86,-1],[361.4,.38,-1],[402.1,.57,1],
  [462.3,.28,-1],[515.8,.76,1],[523.7,.38,-1],[586.2,.45,1],
] as const;
export function suspension(time:number){
  const z=time*speed,phase=cycle*time;
  const rough=.62+.24*sin(19*phase)+.14*sin(53*phase);
  let heave=rough*(.005*sin(76*phase)+.004*sin(152*phase)+.0018*sin(356*phase));
  let pitch=rough*(.00086*sin(126*phase)+.00056*cos(247*phase)+.00038*sin(457*phase));
  let bank=rough*(.00123*sin(83*phase)+.00067*cos(213*phase));
  for(const [at,strength,side] of joints){
    const dt=(z-at)/speed;
    if(dt<0||dt>1.15)continue;
    const hit=(t:number)=>t<=0?0:strength*Math.exp(-8*t)*sin(27*t);
    const front=hit(dt),rear=hit(dt-wheelbase/speed);
    heave+=.024*(front+rear);
    pitch+=.0067*(front-rear);
    bank+=.0039*side*(front+.56*rear);
  }
  return {heave,pitch,bank};
}

// Limit both the longest side and the total pixel count on tall displays.
export function renderSize(w:number,h:number,dpr:number,scale:number,compact:boolean){
  const limit=compact?1280:1920;
  const factor=scale*min(clamp(max(w,h)*dpr,640,limit)/max(w,h),limit*.75/Math.sqrt(w*h));
  const fit=(n:number)=>max(2,2*Math.round(n*factor/2));
  return [fit(w),fit(h)] as const;
}
// The sun climbs through every lap, but redrawing every tree into the shadow
// atlas for each tiny step would cost more than the visible scene. One step
// moves a shadow cast from 100 m by less than one atlas texel. Rounding, unlike
// a running threshold, gives the same shadows after a seek.
export const shadowStep=.04;
export const shadowAngle=(sun:number)=>Math.round(sun/shadowStep)*shadowStep;

export interface View { time: number; yaw: number; pitch: number; sun: number }
export function camera(view: View, rear = false, ratio=aspect, ride=suspension(view.time)) {
  const t = view.time, z = t*speed;
  const turn = Math.atan((center(z+9)-center(z-3))/12+.0024*sin(15*cycle*t));
  const slope = (grade(z+9)-grade(z-4))/13-.018+.0017*sin(26*cycle*t)+ride.pitch;
  const yaw = turn + (rear ? Math.PI+.188 : view.yaw);
  const pitch = rear ? -slope-.047 : slope+view.pitch;
  const roll = .004*sin(4*cycle*t)+.001*sin(32*cycle*t)+ride.bank;
  const x = center(z)+1.22+(rear ? -.56 : 0);
  const y = ground(1.22,z)+1.38+.006*sin(38*cycle*t)+ride.heave;
  return basis(x,y,z+(rear?.61:0),t,yaw,pitch,roll,rear,ratio);
}
export function basis(x:number,y:number,z:number,t:number,yaw:number,pitch:number,roll:number,rear:boolean,ratio:number){
  const lensY=clamp(.843/ratio,.843/aspect,.61);
  const flip = rear ? -1 : 1;
  return [
    x,y-(rear?.22:0),z,t,
    flip*(cos(yaw)*cos(roll)+sin(yaw)*sin(pitch)*sin(roll)), -flip*cos(pitch)*sin(roll),
    flip*(-sin(yaw)*cos(roll)+cos(yaw)*sin(pitch)*sin(roll)),0,
    cos(yaw)*sin(roll)-sin(yaw)*sin(pitch)*cos(roll),cos(pitch)*cos(roll),
    -sin(yaw)*sin(roll)-cos(yaw)*sin(pitch)*cos(roll),0,
    sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch),0,
    rear?.55:lensY*ratio,rear?.275:lensY,0,0,
  ];
}

export function halton(n: number, base: number) {
  let value = 0, f = 1;
  for (; n > 0; n = Math.floor(n/base)) {
    f /= base;
    value += f*(n%base);
  }
  return value;
}
