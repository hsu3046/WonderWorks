// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A close-up reel for the private recorder. The same clock still drives
// every breeze, wingbeat, light, bound and blink within an individual shot.
import {Vector3 as V} from 'three';
import {clamp,mix,smooth} from './land.ts';
import {frame,type Pose} from './flight.ts';
import {bound} from './instinct.ts';
import {lookout} from './lookout.ts';
import {onFoot} from './trail.ts';
import {traverse} from './cinema.ts';

export const detailCuts=[0,4.5,8.5,13.8,19.3,24.5,30.6,36.8,42.2,50] as const;
export const detailDuration=detailCuts[detailCuts.length-1];
export const detailWalk=(t:number)=>traverse(Math.min(detailCuts[2],t));
function zoom(pose:Pose,magnification:number,dy=0,dx=0){
  pose.wide=Math.atan(Math.tan(pose.wide*Math.PI/360)/magnification)*360/Math.PI;
  // A fixed wildlife lookout may share its target with the registry.
  pose.subject=pose.subject.clone();
  pose.subject.y+=dy;pose.subject.x+=dx;
  pose.focus=pose.eye.distanceTo(pose.subject);
  return pose;
}
export function solstice(seconds:number,feature:V,aspect:number){
  const t=clamp(seconds,0,detailDuration),cuts=detailCuts;
  const at=(index:number)=>smooth(cuts[index],cuts[index+1],t);
  if(t<cuts[1])return {time:t,pose:onFoot(detailWalk(t),aspect)};
  if(t<cuts[2]){
    // A travelling glance. Average the path instead of bouncing between
    // the heels as each new step is planted.
    const s=at(1),m=detailWalk(t);
    const {eye}=onFoot(m,aspect,.51);
    const subject=onFoot(m-1.38-.79*s,aspect,0).eye;
    subject.y-=1.54;
    return {time:t,pose:{eye,subject,wide:53+s*4,focus:2.4,aperture:.23}};
  }
  if(t<cuts[3]){
    const time=t-cuts[2]+10.94,s=at(2);
    return {time,pose:zoom(lookout(2,aspect,time),1.79+.51*s,.036+.012*s)};
  }
  if(t<cuts[4]){
    const time=t-cuts[3]+.07,s=at(3);
    const hare=bound(0,time);
    const centre=bound(0,0).p;
    centre.set(centre.x+.027,hare.groundY+.35,centre.z+.26);
    const subject=centre.clone().lerp(hare.p.clone().add(new V(0,.243,0)),.31);
    const eye=centre.clone().add(new V(.113+.197*s,.16-.082*s,1.56));
    const pose={eye,subject,wide:37.8,focus:eye.distanceTo(subject),aperture:.53};
    return {time,pose};
  }
  if(t<cuts[5]){
    const time=t-cuts[4]+29.9,s=at(4);
    return {time,pose:zoom(lookout(4,aspect,time),2.38-.89*s,-.194+.184*s,.165-.15*s)};
  }
  if(t<cuts[6]){
    const time=t-cuts[5]+23.3;
    const pose=frame(0,feature,time,aspect);
    pose.eye.x+=1.64-3.45*at(5);pose.eye.z+=1.-2.4*at(5);
    return {time,pose};
  }
  if(t<cuts[7]){
    const time=t-cuts[6]+.61,s=at(6);
    return {time,pose:zoom(frame(2,feature,time,aspect),1.08+.94*s,.086+.42*s)};
  }
  // Pull back from the ice, then tilt towards the arc of the lights. The
  // azimuth of the moon stays continuous across the last two movements.
  const time=t-cuts[7]+7.19;
  const pose=zoom(frame(3,feature,time,aspect),2.31-.87*at(7)-.46*at(8),1.32-.76*at(7));
  const arc=smooth(cuts[8]-.56,cuts[9]-1.97,t);
  const eye=pose.eye,axis=pose.subject.clone().sub(eye).normalize();
  const yaw=mix(Math.atan2(axis.x,-axis.z),.231,arc);
  const elevation=mix(Math.asin(axis.y),.485,arc);
  pose.subject.set(Math.sin(yaw),Math.tan(elevation),-Math.cos(yaw)).multiplyScalar(31.).add(eye);
  pose.aperture*=1.-arc;
  return {time,pose};
}
