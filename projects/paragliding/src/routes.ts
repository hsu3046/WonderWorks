// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {Vector3 as V} from 'three';
import {BRIENZ,THUN} from './relief.ts';

// Curves are closed, with an inset from the measured shoreline. These
// are scenic routes, not a timetable or a navigational chart.
const east=[
  [35,-5470],[1130,-6340],[2790,-7430],[4180,-8230],[5590,-8620],
  [3510,-8700],[1720,-7830],[420,-6600],[-1080,-5450],[-2110,-4410],
  [-3470,-3450],[-4380,-2680],[-3270,-2610],[-2180,-3590],[-960,-4660],
];
const west=[
  [-10950,510],[-13080,432],[-15300,766],[-17400,-310],[-19000,-950],
  [-20700,-3050],[-22050,-4130],[-23700,-5920],[-21800,-4910],[-20120,-3600],
  [-18600,-2860],[-16800,-710],[-15100,-150],[-12700,-560],
];
// One manifest drives the moving hulls, foam and collision envelopes.
// Distance along a route and speed are in metres and metres per second.
export const traffic=[
  [0,true,-440,5.42],[0,true,-3850,6.43],[0,false,4130,11],
  [0,false,-9295,9.26],[0,false,7880,8.86],[1,true,3130,5.85],
] as const;
export const loops=[east,west].map((rows,i)=>{
  const path=new T.CatmullRomCurve3(rows.map(([x,z])=>new V(x,(i?THUN:BRIENZ)+.39,z)),true);
  path.arcLengthDivisions=1100;
  const length=path.getLength();
  const points=path.getSpacedPoints(2800);
  return (metres:number,target:T.Vector3)=>{
    const s=T.MathUtils.euclideanModulo(metres/length,1)*2800,lo=Math.floor(s);
    return target.lerpVectors(points[lo],points[lo+1],s-lo);
  };
});

const centre=new V(),forward=new V();

// Listen from the actual camera. Its first world-space basis vector
// points at the right ear, even when looking back across the risers.
export function ferrySound(eye:V,right:ArrayLike<number>,time:number){
  let range=550,pan=0;
  if(eye.y<BRIENZ+555)for(const [basin,liner,offset,speed] of traffic){
    if(!liner)continue;
    const delta=loops[basin](offset+time*speed,centre).sub(eye);
    delta.y+=2.8;
    const distance=delta.length();
    if(distance>=range)continue;
    range=distance;
    pan=(delta.x*right[0]+delta.y*right[1]+delta.z*right[2])/Math.max(1,range);
  }
  return {range,pan};
}

export function vesselContact(x:number,y:number,z:number,t:number) {
  if(y>BRIENZ+12.5)return false;
  for(const [basin,liner,offset,speed] of traffic){
    const d=offset+t*speed;
    loops[basin](d,centre);
    const dx=x-centre.x,dz=z-centre.z;
    if(dx*dx+dz*dz>26*26)continue;
    loops[basin](d+1,forward).sub(centre).normalize();
    const along=dx*forward.x+dz*forward.z;
    const across=Math.abs(dz*forward.x-dx*forward.z);
    const seat=y-centre.y;
    if(!liner){
      if(seat<2.94&&Math.abs(along)<5.1&&across<1.96)return true;
      continue;
    }
    if(Math.abs(along)>24.5||across>4.63)continue;
    const beam=4.63-Math.max(0,along-12)*.31-Math.max(0,-along-15)*.215;
    const height=Math.abs(along)<16?Math.abs(along)<12?7.98:5.8:3.79;
    if(across<beam&&seat<height)return true;
    // The outer wing can catch the mast when the seat is alongside.
    if(Math.abs(along-10)<.72&&across<5.42&&seat<4.58)return true;
    if(Math.abs(along-10)<.69&&across<.76&&seat<11.93)return true;
  }
  return false;
}
