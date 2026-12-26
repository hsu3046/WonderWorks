// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three';
import {creatures,residents} from './habitat.ts';
import {thermal} from './flyway.ts';
import {ground,clamp,deerSites} from './land.ts';
import {distanceAt,onFoot} from './trail.ts';
import type {Pose} from './flight.ts';

// Observations are made from the same walking surface. Only the field of view
// changes, so it is possible to put the binoculars down and keep walking.
const animal=(i:number)=>creatures[i].p.clone().add(new V(0,creatures[i].size*.468,0));
const deer=(i:number,dy:number)=>{
  const [x,z]=deerSites[i];
  return new V(x,ground(x,z)+dy,z);
};
export const sights=[
  {label:'눈올빼미',z:222.35,at:animal(0),height:1.28},
  {label:'붉은여우',z:217.79,at:animal(2),height:1.28},
  {label:'솔방울을 든 청설모',z:210.81,at:animal(9),height:.706},
  {label:'겨울털 산토끼',z:200.17,at:animal(4).lerp(animal(5),.32).add(new V(.105,-.029,.044)),height:1.659},
  {label:'숲 가장자리의 사슴',z:171.44,at:deer(0,1.085),height:3.54},
  {label:'멋쟁이새와 황여새',z:153.5,at:residents[0].p.clone().lerp(residents[1].p,.5).add(new V(0,.175,0)),height:.87},
  {label:'활공하는 검독수리',z:145.2,at:thermal(0),track:thermal,height:3.42},
  {label:'큰까마귀',z:72.6,at:residents[2].p.clone().add(new V(.074,.324,0)),height:1.75},
  {label:'흰 사슴',z:38.92,at:deer(1,1.4),height:4.53},
] as const;

export function lookout(index:number,aspect:number,time=0):Pose{
  const sight=sights[index],{z,height}=sight;
  const track='track' in sight;
  const at=track?sight.track(time):sight.at;
  const {eye}=onFoot(distanceAt(z),aspect,0);
  const focus=eye.distanceTo(at);
  const field=height*Math.max(1,(index===3?1.03:index===5||index===7?1.18:.92)/aspect);
  return {eye,subject:at,wide:clamp(360/Math.PI*Math.atan(.5*field/focus),track?2.5:6,78),focus,aperture:track?.94:.69};
}
