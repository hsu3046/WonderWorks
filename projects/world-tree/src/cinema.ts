// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The recorder uses the live poses with no HUD. The preview cuts between moments
// on the path instead of speeding the hiker or the animals up to fit thirty seconds.
import {clamp,smooth} from './land.ts';
import {distanceAt,onFoot,pace,routeLength} from './trail.ts';
import {lookout} from './lookout.ts';
import type {Pose} from './flight.ts';

export const fullDuration=140;
export const cuts=[0,4.6,12.85,15.26,17.7,20.02,23.05,30];
export function traverse(seconds:number){
  const t=clamp(seconds-.55,0,routeLength/pace+1.8);
  const ramp=(n:number)=>n<1.8?n*n/3.6:n-.9;
  return clamp((ramp(t)-ramp(Math.max(0,t-routeLength/pace)))*pace,0,routeLength);
}
// Edit points jump along the trail. Only the ground actually covered in
// the shot contributes footsteps. The two binocular views are stationary.
export function filmWalk(t:number){
  const span=(i:number)=>clamp(t-cuts[i],0,cuts[i+1]-cuts[i]);
  const remaining=Math.max(0,28.96-Math.max(t,cuts[6]));
  const tail=remaining<.92?remaining**2/1.84:remaining-.46;
  return pace*(span(0)+span(3)+span(5)+28.96-cuts[6]-.46-tail)+2.07*span(1);
}
export function film(t:number,aspect:number):Pose{
  if(t<cuts[1])return onFoot(t*pace,aspect);
  if(t<cuts[2])return onFoot(distanceAt(204.43)+(t-cuts[1])*2.07,aspect);
  if(t<cuts[3]){
    const pose=lookout(5,aspect);
    pose.wide*=1.18-.18*smooth(cuts[2],cuts[3],t);
    return pose;
  }
  if(t<cuts[4])return onFoot(distanceAt(98.1)+(t-cuts[3])*pace,aspect);
  if(t<cuts[5]){
    const eagle=lookout(6,aspect,t);
    eagle.wide*=1.42;
    return eagle;
  }
  if(t<cuts[6])return onFoot(distanceAt(44)+(t-cuts[5])*pace,aspect);
  const remaining=28.96-t;
  const d=pace*(remaining<=0?0:remaining<.92?remaining**2/1.84:remaining-.46);
  return onFoot(routeLength-d,aspect);
}
