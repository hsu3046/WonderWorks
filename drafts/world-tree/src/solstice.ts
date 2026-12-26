// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A close-up reel for the private recorder. The same clock still drives
// every breeze, wingbeat, light, bound and blink within an individual shot.
import {Vector3 as V} from 'three';
import {clamp,ground,mix,smooth,trailX} from './land.ts';
import {frame,type Pose} from './flight.ts';
import {bound} from './instinct.ts';
import {lookout} from './lookout.ts';
import {onFoot} from './trail.ts';
import {traverse} from './cinema.ts';

export const detailCuts=[0,4.5,8.5,13.4,18.7,22.5,28,33.2,39.3,44.6,50.8,56.2,64] as const;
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
    const subject=onFoot(m-1.062-.36*s,aspect,0).eye;
    subject.y-=1.54;
    return {time:t,pose:{eye,subject,wide:29+s*9,focus:eye.distanceTo(subject),aperture:.11}};
  }
  if(t<cuts[3]){
    const time=t-cuts[2]+4.16,s=at(2);
    return {time,pose:zoom(lookout(1,aspect,time),1.46+1.16*s,.024+.133*s,.058+.063*s)};
  }
  if(t<cuts[4]){
    const time=t-cuts[3]+10.94,s=at(3);
    return {time,pose:zoom(lookout(2,aspect,time),1.79+.51*s,.036+.012*s)};
  }
  if(t<cuts[5]){
    // A low dolly past the tips of the bent sedge. The moon and the top
    // of the world tree stay visible between the branches at the left.
    const time=t-cuts[4]+21.1,s=at(4),z=88.5,x=trailX(z)+3.4;
    const eye=new V(x-1.65+.26*s,ground(x-1.48,z+1.35)+.49-.078*s,z+1.28+.12*s);
    const subject=new V(x-.33,ground(x-.23,z)+.251+.135*s,z);
    return {time,pose:{eye,subject,wide:43-4*s,focus:eye.distanceTo(subject),aperture:.41}};
  }
  if(t<cuts[6]){
    const time=t-cuts[5]+.07,s=at(5);
    const hare=bound(0,time);
    const centre=bound(0,0).p;
    centre.set(centre.x+.027,hare.groundY+.35,centre.z+.26);
    const subject=centre.clone().lerp(hare.p.clone().add(new V(0,.243,0)),.31);
    const eye=centre.clone().add(new V(.113+.197*s,.16-.082*s,1.56));
    const pose={eye,subject,wide:37.8,focus:eye.distanceTo(subject),aperture:.53};
    return {time,pose};
  }
  if(t<cuts[7]){
    const time=t-cuts[6]+16.13,s=at(6);
    return {time,pose:zoom(lookout(4,aspect,time),1.73-.54*s,.329-.386*s,-.86+.79*s)};
  }
  if(t<cuts[8]){
    const time=t-cuts[7]+23.3;
    const pose=frame(0,feature,time,aspect);
    pose.eye.x+=1.64-3.45*at(7);pose.eye.z+=1.-2.4*at(7);
    return {time,pose};
  }
  if(t<cuts[9]){
    const time=t-cuts[8]+7.32,s=at(8);
    return {time,pose:zoom(lookout(8,aspect,time),1.15+.45*s,.132+.17*s,.20+.82*s)};
  }
  if(t<cuts[10]){
    const time=t-cuts[9]+.61,s=at(9);
    return {time,pose:zoom(frame(2,feature,time,aspect),1.08+.94*s,.086+.42*s)};
  }
  // Pull back from the ice, then tilt towards the arc of the lights. The
  // azimuth of the moon stays continuous across the last two movements.
  const time=t-cuts[10]+7.19;
  const pose=zoom(frame(3,feature,time,aspect),2.18-.74*at(10)-.46*at(11),1.32-.76*at(10));
  const arc=smooth(cuts[11]-.56,cuts[12]-1.97,t);
  const eye=pose.eye,axis=pose.subject.clone().sub(eye).normalize();
  const yaw=mix(Math.atan2(axis.x,-axis.z),.231,arc);
  const elevation=mix(Math.asin(axis.y),.485,arc);
  pose.subject.set(Math.sin(yaw),Math.tan(elevation),-Math.cos(yaw)).multiplyScalar(31.).add(eye);
  pose.aperture*=1.-arc;
  return {time,pose};
}
